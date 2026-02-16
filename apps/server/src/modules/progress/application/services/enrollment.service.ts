import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { ICoursesModule } from '@/modules/courses/contracts/i-courses.module'
import { EnrollmentDto } from '@/modules/progress/contracts/dto/progress.dto'
import {
  CreateEnrollmentInput,
  IEnrollmentRepository,
} from '@/modules/progress/domain/repositories/enrollment-repository.abstract'

@Injectable()
export class EnrollmentService {
  constructor(
    private readonly enrollmentRepository: IEnrollmentRepository,
    private readonly coursesModule: ICoursesModule,
  ) {}

  async enroll(
    userId: string,
    input: Omit<CreateEnrollmentInput, 'userId'>,
  ): Promise<EnrollmentDto> {
    const existing = await this.enrollmentRepository.findByUserAndCourse(
      userId,
      input.courseId,
    )

    if (existing && !['dropped', 'expired'].includes(existing.status)) {
      throw new ConflictException('User is already enrolled in this course')
    }

    const courseResult = await this.coursesModule.getCourseById(input.courseId)

    if (courseResult.isErr()) {
      throw new NotFoundException('Course not found')
    }

    const course = courseResult.value

    if (!course.isPublished) {
      throw new BadRequestException('Course is not published')
    }

    const hasPrerequisites = await this.coursesModule.checkPrerequisites(
      userId,
      input.courseId,
    )

    if (!hasPrerequisites) {
      throw new BadRequestException('Prerequisites not met')
    }

    if (course.maxStudents && course.totalEnrollments >= course.maxStudents) {
      throw new BadRequestException('Course is full')
    }

    await this.coursesModule.incrementEnrollmentCount(input.courseId)

    if (existing) {
      return this.enrollmentRepository.updateById(existing.id, {
        status: 'enrolled',
        progressPercentage: 0,
        timeSpentSeconds: 0,
        startedAt: null,
        completedAt: null,
        lastAccessedAt: null,
        certificateIssued: false,
        certificateIssuedAt: null,
        certificateUrl: null,
        metadata: input.metadata ?? existing.metadata,
      })
    }

    return this.enrollmentRepository.create({
      ...input,
      userId,
    })
  }

  async listMyCourses(userId: string): Promise<EnrollmentDto[]> {
    return this.enrollmentRepository.listByUser(userId)
  }

  async getEnrollmentById(
    userId: string,
    enrollmentId: string,
  ): Promise<EnrollmentDto> {
    const enrollment = await this.enrollmentRepository.findById(enrollmentId)

    if (!enrollment) {
      throw new NotFoundException('Enrollment not found')
    }

    if (enrollment.userId !== userId) {
      throw new ForbiddenException('You cannot access this enrollment')
    }

    return enrollment
  }

  async cancelEnrollment(
    userId: string,
    enrollmentId: string,
  ): Promise<EnrollmentDto> {
    const enrollment = await this.getEnrollmentById(userId, enrollmentId)

    if (enrollment.status === 'completed') {
      throw new BadRequestException('Completed enrollment cannot be canceled')
    }

    return this.enrollmentRepository.updateById(enrollmentId, {
      status: 'dropped',
      lastAccessedAt: new Date(),
    })
  }
}
