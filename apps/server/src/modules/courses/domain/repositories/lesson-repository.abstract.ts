import {
  CourseModuleDto,
  LessonDto,
} from '@/modules/courses/contracts/dto/course.dto'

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

export abstract class ILessonRepository {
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

  abstract findModuleById(moduleId: string): Promise<CourseModuleDto | null>
  abstract findLessonById(lessonId: string): Promise<LessonDto | null>
}
