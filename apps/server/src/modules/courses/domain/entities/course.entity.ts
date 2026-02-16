import {
  CourseLevel,
  CourseStatus,
} from '@/modules/courses/contracts/dto/course.dto'

export interface CourseEntity {
  id: string
  instructorId: string
  categoryId: string | null
  title: string
  slug: string
  shortDescription: string | null
  description: string | null
  thumbnailUrl: string | null
  previewVideoUrl: string | null
  level: CourseLevel | null
  language: string | null
  price: number
  currency: string | null
  discountPrice: number | null
  status: CourseStatus | null
  isPublished: boolean
  publishedAt: Date | null
  durationMinutes: number | null
  totalLessons: number
  rating: number
  totalReviews: number
  totalEnrollments: number
  maxStudents: number | null
  metadata: Record<string, unknown>
  createdAt: Date | null
  updatedAt: Date | null
}
