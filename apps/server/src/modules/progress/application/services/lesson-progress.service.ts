import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common'
import { LessonProgressDto } from '@/modules/progress/contracts/dto/progress.dto'
import { LessonCompletedEvent } from '@/modules/progress/domain/events/lesson-completed.event'
import { IEnrollmentRepository } from '@/modules/progress/domain/repositories/enrollment-repository.abstract'
import { ILessonProgressRepository } from '@/modules/progress/domain/repositories/lesson-progress-repository.abstract'
import { IEventBus } from '@/shared/infra/event-bus/event-bus'
import { CourseProgressService } from './course-progress.service'

type StartLessonInput = {
  positionSeconds?: number
  sessionId?: string
  metadata?: Record<string, unknown>
}

type CompleteLessonInput = {
  positionSeconds?: number
  incrementSeconds?: number
  sessionId?: string
  metadata?: Record<string, unknown>
}

type UpdatePositionInput = {
  positionSeconds: number
  progressPercentage?: number
  incrementSeconds?: number
  sessionId?: string
  metadata?: Record<string, unknown>
}

type HeartbeatInput = {
  positionSeconds?: number
  incrementSeconds?: number
  sessionId?: string
  metadata?: Record<string, unknown>
}

@Injectable()
export class LessonProgressService {
  constructor(
    private readonly lessonProgressRepository: ILessonProgressRepository,
    private readonly enrollmentRepository: IEnrollmentRepository,
    private readonly courseProgressService: CourseProgressService,
    @Optional()
    private readonly eventBus?: IEventBus,
  ) {}

  async startLesson(
    userId: string,
    lessonId: string,
    input: StartLessonInput,
  ): Promise<LessonProgressDto> {
    const { context, enrollment } = await this.ensureEnrollmentContext(
      userId,
      lessonId,
    )

    const existing = await this.lessonProgressRepository.findByUserAndLesson(
      userId,
      lessonId,
    )

    const now = new Date()

    const lessonProgress = await this.lessonProgressRepository.upsert({
      enrollmentId: enrollment.id,
      userId,
      lessonId,
      status: existing?.status === 'completed' ? 'completed' : 'in_progress',
      progressPercentage: existing?.progressPercentage ?? 0,
      lastPositionSeconds:
        input.positionSeconds ?? existing?.lastPositionSeconds ?? 0,
      timeSpentSeconds: existing?.timeSpentSeconds ?? 0,
      attempts: existing?.attempts ?? 0,
      startedAt: existing?.startedAt ?? now,
      completedAt: existing?.completedAt,
      metadata: {
        ...(existing?.metadata ?? {}),
        ...(input.metadata ?? {}),
      },
    })

    await this.lessonProgressRepository.createEvent({
      userId,
      lessonId,
      enrollmentId: enrollment.id,
      eventType: 'started',
      positionSeconds: input.positionSeconds,
      sessionId: input.sessionId,
      metadata: input.metadata,
    })

    await this.enrollmentRepository.updateById(enrollment.id, {
      startedAt: enrollment.startedAt ?? now,
      status:
        enrollment.status === 'enrolled' ? 'in_progress' : enrollment.status,
      lastAccessedAt: now,
    })

    await this.courseProgressService.recalculateEnrollment(
      userId,
      context.courseId,
    )

    return lessonProgress
  }

  async completeLesson(
    userId: string,
    lessonId: string,
    input: CompleteLessonInput,
  ): Promise<LessonProgressDto> {
    const { context, enrollment } = await this.ensureEnrollmentContext(
      userId,
      lessonId,
    )

    const existing = await this.lessonProgressRepository.findByUserAndLesson(
      userId,
      lessonId,
    )

    const now = new Date()
    const timeSpentSeconds =
      (existing?.timeSpentSeconds ?? 0) + (input.incrementSeconds ?? 0)

    const lessonProgress = await this.lessonProgressRepository.upsert({
      enrollmentId: enrollment.id,
      userId,
      lessonId,
      status: 'completed',
      progressPercentage: 100,
      lastPositionSeconds:
        input.positionSeconds ?? existing?.lastPositionSeconds ?? 0,
      timeSpentSeconds,
      attempts: existing?.attempts ?? 0,
      startedAt: existing?.startedAt ?? now,
      completedAt: now,
      metadata: {
        ...(existing?.metadata ?? {}),
        ...(input.metadata ?? {}),
      },
    })

    await this.lessonProgressRepository.createEvent({
      userId,
      lessonId,
      enrollmentId: enrollment.id,
      eventType: 'completed',
      positionSeconds: input.positionSeconds,
      sessionId: input.sessionId,
      metadata: input.metadata,
    })

    await this.enrollmentRepository.updateById(enrollment.id, {
      startedAt: enrollment.startedAt ?? now,
      status:
        enrollment.status === 'enrolled' ? 'in_progress' : enrollment.status,
      lastAccessedAt: now,
    })

    await this.publishEvent(
      new LessonCompletedEvent(userId, context.courseId, lessonId),
    )

    await this.courseProgressService.recalculateEnrollment(
      userId,
      context.courseId,
    )

    return lessonProgress
  }

  async updateLessonPosition(
    userId: string,
    lessonId: string,
    input: UpdatePositionInput,
  ): Promise<LessonProgressDto> {
    const { context, enrollment } = await this.ensureEnrollmentContext(
      userId,
      lessonId,
    )

    const existing = await this.lessonProgressRepository.findByUserAndLesson(
      userId,
      lessonId,
    )

    const now = new Date()
    const progressPercentage = Math.min(
      100,
      Math.max(
        existing?.progressPercentage ?? 0,
        input.progressPercentage ?? existing?.progressPercentage ?? 0,
      ),
    )
    const timeSpentSeconds =
      (existing?.timeSpentSeconds ?? 0) + (input.incrementSeconds ?? 0)

    const lessonProgress = await this.lessonProgressRepository.upsert({
      enrollmentId: enrollment.id,
      userId,
      lessonId,
      status:
        existing?.status === 'completed'
          ? 'completed'
          : progressPercentage >= 100
            ? 'completed'
            : progressPercentage > 0
              ? 'in_progress'
              : 'not_started',
      progressPercentage,
      lastPositionSeconds: input.positionSeconds,
      timeSpentSeconds,
      attempts: existing?.attempts ?? 0,
      startedAt: existing?.startedAt ?? now,
      completedAt:
        existing?.status === 'completed' || progressPercentage >= 100
          ? (existing?.completedAt ?? now)
          : null,
      metadata: {
        ...(existing?.metadata ?? {}),
        ...(input.metadata ?? {}),
      },
    })

    await this.lessonProgressRepository.createEvent({
      userId,
      lessonId,
      enrollmentId: enrollment.id,
      eventType: 'heartbeat',
      positionSeconds: input.positionSeconds,
      sessionId: input.sessionId,
      metadata: input.metadata,
    })

    await this.enrollmentRepository.updateById(enrollment.id, {
      startedAt: enrollment.startedAt ?? now,
      status:
        enrollment.status === 'enrolled' ? 'in_progress' : enrollment.status,
      lastAccessedAt: now,
    })

    await this.courseProgressService.recalculateEnrollment(
      userId,
      context.courseId,
    )

    return lessonProgress
  }

  async heartbeat(
    userId: string,
    lessonId: string,
    input: HeartbeatInput,
  ): Promise<LessonProgressDto> {
    const { context, enrollment } = await this.ensureEnrollmentContext(
      userId,
      lessonId,
    )

    const existing = await this.lessonProgressRepository.findByUserAndLesson(
      userId,
      lessonId,
    )

    const now = new Date()
    const timeSpentSeconds =
      (existing?.timeSpentSeconds ?? 0) + (input.incrementSeconds ?? 0)

    const lessonProgress = await this.lessonProgressRepository.upsert({
      enrollmentId: enrollment.id,
      userId,
      lessonId,
      status: existing?.status ?? 'in_progress',
      progressPercentage: existing?.progressPercentage ?? 0,
      lastPositionSeconds:
        input.positionSeconds ?? existing?.lastPositionSeconds ?? 0,
      timeSpentSeconds,
      attempts: existing?.attempts ?? 0,
      startedAt: existing?.startedAt ?? now,
      completedAt: existing?.completedAt,
      metadata: {
        ...(existing?.metadata ?? {}),
        ...(input.metadata ?? {}),
      },
    })

    await this.lessonProgressRepository.createEvent({
      userId,
      lessonId,
      enrollmentId: enrollment.id,
      eventType: 'heartbeat',
      positionSeconds: input.positionSeconds,
      sessionId: input.sessionId,
      metadata: input.metadata,
    })

    await this.enrollmentRepository.updateById(enrollment.id, {
      startedAt: enrollment.startedAt ?? now,
      status:
        enrollment.status === 'enrolled' ? 'in_progress' : enrollment.status,
      lastAccessedAt: now,
    })

    await this.courseProgressService.recalculateEnrollment(
      userId,
      context.courseId,
    )

    return lessonProgress
  }

  private async ensureEnrollmentContext(userId: string, lessonId: string) {
    const context =
      await this.lessonProgressRepository.findLessonContext(lessonId)

    if (!context) {
      throw new NotFoundException('Lesson not found')
    }

    const enrollment = await this.enrollmentRepository.findByUserAndCourse(
      userId,
      context.courseId,
    )

    if (!enrollment) {
      throw new NotFoundException('Enrollment not found for this lesson')
    }

    if (['dropped', 'expired'].includes(enrollment.status)) {
      throw new BadRequestException('Enrollment is not active')
    }

    return {
      context,
      enrollment,
    }
  }

  private async publishEvent(event: LessonCompletedEvent) {
    if (!this.eventBus) {
      return
    }

    await this.eventBus.publish(event)
  }
}
