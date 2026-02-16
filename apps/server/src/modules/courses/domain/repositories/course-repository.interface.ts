import {
  CategoryDto,
  CourseDetailsDto,
  CourseDto,
  CourseModuleDto,
  LessonDto,
  ReviewDto,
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

export type CreateCourseModuleInput = {
  title: string
  description?: string
  orderIndex?: number
  durationMinutes?: number
}

export type UpdateCourseModuleInput = Partial<CreateCourseModuleInput>

export type CreateLessonInput = {
  title: string
  description?: string
  contentType?: string
  contentUrl?: string
  durationMinutes?: number
  orderIndex?: number
  isPreview?: boolean
  metadata?: Record<string, unknown>
}

export type UpdateLessonInput = Partial<CreateLessonInput>

export type UpsertReviewInput = {
  courseId: string
  userId: string
  rating: number
  comment?: string
}

export abstract class ICourseRepository {
  abstract listPublished(input: ListCoursesInput): Promise<CourseDto[]>
  abstract searchPublished(input: SearchCoursesInput): Promise<CourseDto[]>
  abstract findById(courseId: string): Promise<CourseDto | null>
  abstract findDetailsById(courseId: string): Promise<CourseDetailsDto | null>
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

  abstract listModules(courseId: string): Promise<CourseModuleDto[]>
  abstract createModule(
    courseId: string,
    input: CreateCourseModuleInput,
  ): Promise<CourseModuleDto>
  abstract updateModule(
    moduleId: string,
    input: UpdateCourseModuleInput,
  ): Promise<CourseModuleDto>
  abstract deleteModule(moduleId: string): Promise<void>

  abstract listLessons(moduleId: string): Promise<LessonDto[]>
  abstract createLesson(
    moduleId: string,
    input: CreateLessonInput,
  ): Promise<LessonDto>
  abstract updateLesson(
    lessonId: string,
    input: UpdateLessonInput,
  ): Promise<LessonDto>
  abstract deleteLesson(lessonId: string): Promise<void>

  abstract listReviews(courseId: string): Promise<ReviewDto[]>
  abstract upsertReview(input: UpsertReviewInput): Promise<ReviewDto>

  abstract findModuleById(moduleId: string): Promise<CourseModuleDto | null>
  abstract findLessonById(lessonId: string): Promise<LessonDto | null>
  abstract countCoursePrerequisites(courseId: string): Promise<number>
  abstract countCompletedPrerequisites(
    userId: string,
    courseId: string,
  ): Promise<number>
  abstract incrementEnrollmentCount(courseId: string): Promise<void>
}
