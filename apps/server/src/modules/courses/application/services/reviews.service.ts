import { Injectable, NotFoundException } from '@nestjs/common'
import { ReviewDto } from '@/modules/courses/contracts/dto/course.dto'
import { ICourseRepository } from '@/modules/courses/domain/repositories/course-repository.interface'
import { IReviewRepository } from '@/modules/courses/domain/repositories/review-repository.abstract'

@Injectable()
export class ReviewsService {
  constructor(
    private readonly courseRepository: ICourseRepository,
    private readonly reviewRepository: IReviewRepository,
  ) {}

  async listReviews(courseId: string): Promise<ReviewDto[]> {
    await this.ensurePublishedCourseExists(courseId)
    return this.reviewRepository.listReviews(courseId)
  }

  async upsertReview(
    courseId: string,
    userId: string,
    input: {
      rating: number
      comment?: string
    },
  ): Promise<ReviewDto> {
    await this.ensurePublishedCourseExists(courseId)

    return this.reviewRepository.upsertReview({
      courseId,
      userId,
      rating: input.rating,
      comment: input.comment,
    })
  }

  private async ensurePublishedCourseExists(courseId: string): Promise<void> {
    const course = await this.courseRepository.findById(courseId)

    if (!course || !course.isPublished) {
      throw new NotFoundException('Course not found')
    }
  }
}
