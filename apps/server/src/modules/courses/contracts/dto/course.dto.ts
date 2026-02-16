export type CourseLevel = 'beginner' | 'intermediate' | 'advanced'
export type CourseStatus = 'draft' | 'published' | 'archived'

export interface CategoryDto {
  id: string
  name: string
  slug: string
  parentId: string | null
  description: string | null
  icon: string | null
  orderIndex: number | null
  createdAt: Date | null
}

export interface CourseModuleDto {
  id: string
  courseId: string
  title: string
  description: string | null
  orderIndex: number
  durationMinutes: number | null
  createdAt: Date | null
}

export interface LessonDto {
  id: string
  moduleId: string
  title: string
  description: string | null
  contentType: string | null
  contentUrl: string | null
  durationMinutes: number | null
  orderIndex: number
  isPreview: boolean
  metadata: Record<string, unknown>
  createdAt: Date | null
  updatedAt: Date | null
}

export interface ReviewDto {
  id: string
  courseId: string
  userId: string
  rating: number
  comment: string | null
  createdAt: Date | null
  updatedAt: Date | null
}

export interface CourseDto {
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

export interface CourseDetailsDto extends CourseDto {
  modules: Array<CourseModuleDto & { lessons: LessonDto[] }>
}
