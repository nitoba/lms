import {
  CategoryDto,
  CourseDto,
} from '@/modules/courses/contracts/dto/course.dto'

export type PaginationInput = {
  page?: number
  limit?: number
}

export type ListCoursesInput = PaginationInput & {
  categoryId?: string
  level?: 'beginner' | 'intermediate' | 'advanced'
  minRating?: number
}

export type SearchCoursesInput = ListCoursesInput & {
  searchTerm: string
}

export type CreateCourseInput = {
  instructorId: string
  categoryId?: string
  title: string
  slug?: string
  shortDescription?: string
  description?: string
  thumbnailUrl?: string
  previewVideoUrl?: string
  level?: 'beginner' | 'intermediate' | 'advanced'
  language?: string
  price?: number
  currency?: string
  discountPrice?: number
  durationMinutes?: number
  maxStudents?: number
  metadata?: Record<string, unknown>
}

export type UpdateCourseInput = Partial<Omit<CreateCourseInput, 'instructorId'>>

export abstract class ICourseRepository {
  abstract listPublished(input: ListCoursesInput): Promise<CourseDto[]>
  abstract searchPublished(input: SearchCoursesInput): Promise<CourseDto[]>
  abstract findById(courseId: string): Promise<CourseDto | null>
  abstract createCourse(input: CreateCourseInput): Promise<CourseDto>
  abstract updateCourse(
    courseId: string,
    input: UpdateCourseInput,
  ): Promise<CourseDto>
  abstract deleteCourse(courseId: string): Promise<void>
  abstract setPublishedState(
    courseId: string,
    published: boolean,
  ): Promise<CourseDto>
  abstract listCategories(): Promise<CategoryDto[]>
}
