import { Injectable, NotFoundException, Optional } from '@nestjs/common'
import { Result } from 'better-result'
import {
  CertificateDto,
  CourseProgressDetailedDto,
  CourseProgressDto,
  EnrollmentDto,
} from '@/modules/progress/contracts/dto/progress.dto'
import { IProgressModule } from '@/modules/progress/contracts/i-progress.module'
import { CourseCompletedEvent } from '@/modules/progress/domain/events/course-completed.event'
import { IEnrollmentRepository } from '@/modules/progress/domain/repositories/enrollment-repository.abstract'
import { ILessonProgressRepository } from '@/modules/progress/domain/repositories/lesson-progress-repository.abstract'
import { IEventBus } from '@/shared/infra/event-bus/event-bus'
import { CertificatesService } from './certificates.service'

@Injectable()
export class CourseProgressService implements IProgressModule {
  constructor(
    private readonly enrollmentRepository: IEnrollmentRepository,
    private readonly lessonProgressRepository: ILessonProgressRepository,
    private readonly certificatesService: CertificatesService,
    @Optional()
    private readonly eventBus?: IEventBus,
  ) {}

  async getCourseProgress(
    userId: string,
    courseId: string,
  ): Promise<Result<CourseProgressDto, string>> {
    const progress = await this.buildCourseProgress(userId, courseId)

    if (!progress) {
      return Result.err('Enrollment not found')
    }

    return Result.ok(progress)
  }

  async getCourseProgressOrThrow(
    userId: string,
    courseId: string,
  ): Promise<CourseProgressDto> {
    const result = await this.getCourseProgress(userId, courseId)

    if (result.isErr()) {
      throw new NotFoundException(result.error)
    }

    return result.value
  }

  async getDetailedCourseProgressOrThrow(
    userId: string,
    courseId: string,
  ): Promise<CourseProgressDetailedDto> {
    const progress = await this.buildCourseProgress(userId, courseId)

    if (!progress) {
      throw new NotFoundException('Enrollment not found')
    }

    const lessons =
      await this.lessonProgressRepository.listCourseLessonsWithProgress(
        userId,
        courseId,
      )

    return {
      ...progress,
      lessons,
    }
  }

  async updateCourseProgress(userId: string, courseId: string): Promise<void> {
    await this.recalculateEnrollment(userId, courseId)
  }

  async issueCertificate(
    userId: string,
    courseId: string,
  ): Promise<Result<CertificateDto, string>> {
    try {
      const certificate = await this.certificatesService.issueForUserCourse(
        userId,
        courseId,
      )
      return Result.ok(certificate)
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to issue certificate'
      return Result.err(message)
    }
  }

  async recalculateEnrollment(
    userId: string,
    courseId: string,
  ): Promise<EnrollmentDto | null> {
    const enrollment = await this.enrollmentRepository.findByUserAndCourse(
      userId,
      courseId,
    )

    if (!enrollment) {
      return null
    }

    const totalLessons =
      await this.lessonProgressRepository.countCourseLessons(courseId)
    const completedLessons =
      await this.lessonProgressRepository.countCompletedLessons(
        userId,
        courseId,
      )
    const timeSpentSeconds =
      await this.lessonProgressRepository.sumTimeSpentInCourse(userId, courseId)

    const progressPercentage =
      totalLessons === 0
        ? 0
        : Number(((completedLessons / totalLessons) * 100).toFixed(2))

    const now = new Date()
    const nextStatus = this.resolveEnrollmentStatus(
      enrollment.status,
      progressPercentage,
    )

    const updated = await this.enrollmentRepository.updateById(enrollment.id, {
      status: nextStatus,
      progressPercentage,
      timeSpentSeconds,
      startedAt: enrollment.startedAt ?? (progressPercentage > 0 ? now : null),
      completedAt:
        nextStatus === 'completed'
          ? (enrollment.completedAt ?? now)
          : enrollment.completedAt,
      lastAccessedAt: now,
    })

    if (nextStatus === 'completed' && enrollment.status !== 'completed') {
      await this.certificatesService.issueForEnrollment(updated)
      await this.publishEvent(
        new CourseCompletedEvent(updated.userId, updated.courseId, updated.id),
      )
    }

    return updated
  }

  private async buildCourseProgress(
    userId: string,
    courseId: string,
  ): Promise<CourseProgressDto | null> {
    const enrollment = await this.enrollmentRepository.findByUserAndCourse(
      userId,
      courseId,
    )

    if (!enrollment) {
      return null
    }

    const totalLessons =
      await this.lessonProgressRepository.countCourseLessons(courseId)
    const completedLessons =
      await this.lessonProgressRepository.countCompletedLessons(
        userId,
        courseId,
      )

    return {
      courseId,
      enrollmentId: enrollment.id,
      status: enrollment.status,
      progressPercentage: enrollment.progressPercentage,
      totalLessons,
      completedLessons,
      timeSpentSeconds: enrollment.timeSpentSeconds,
      enrolledAt: enrollment.enrolledAt,
      startedAt: enrollment.startedAt,
      completedAt: enrollment.completedAt,
      lastAccessedAt: enrollment.lastAccessedAt,
    }
  }

  private resolveEnrollmentStatus(
    currentStatus: EnrollmentDto['status'],
    progressPercentage: number,
  ): EnrollmentDto['status'] {
    if (progressPercentage >= 100) {
      return 'completed'
    }

    if (progressPercentage > 0 && currentStatus === 'enrolled') {
      return 'in_progress'
    }

    if (currentStatus === 'completed') {
      return 'completed'
    }

    return currentStatus
  }

  private async publishEvent(event: CourseCompletedEvent) {
    if (!this.eventBus) {
      return
    }

    await this.eventBus.publish(event)
  }
}
