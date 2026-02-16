import { Injectable } from '@nestjs/common'
import { ICourseEnrollmentRepository } from '@/modules/courses/domain/repositories/course-enrollment-repository.abstract'

@Injectable()
export class EnrollmentsService {
  constructor(
    private readonly enrollmentRepository: ICourseEnrollmentRepository,
  ) {}

  async checkPrerequisites(userId: string, courseId: string): Promise<boolean> {
    const totalRequired =
      await this.enrollmentRepository.countCoursePrerequisites(courseId)

    if (totalRequired === 0) {
      return true
    }

    const completed =
      await this.enrollmentRepository.countCompletedPrerequisites(
        userId,
        courseId,
      )

    return completed >= totalRequired
  }

  async incrementEnrollmentCount(courseId: string): Promise<void> {
    await this.enrollmentRepository.incrementEnrollmentCount(courseId)
  }
}
