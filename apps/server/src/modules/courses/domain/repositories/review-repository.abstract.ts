import { ReviewDto } from '@/modules/courses/contracts/dto/course.dto'

export type UpsertReviewInput = {
  courseId: string
  userId: string
  rating: number
  comment?: string
}

export abstract class IReviewRepository {
  abstract listReviews(courseId: string): Promise<ReviewDto[]>
  abstract upsertReview(input: UpsertReviewInput): Promise<ReviewDto>
}
