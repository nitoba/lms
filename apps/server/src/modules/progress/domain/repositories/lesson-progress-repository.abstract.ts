import {
  CourseProgressLessonDto,
  LessonProgressDto,
  ProgressEventType,
} from '@/modules/progress/contracts/dto/progress.dto'

export type LessonContext = {
  lessonId: string
  moduleId: string
  courseId: string
}

export type UpsertLessonProgressInput = {
  enrollmentId: string
  userId: string
  lessonId: string
  status: LessonProgressDto['status']
  progressPercentage: number
  lastPositionSeconds: number
  timeSpentSeconds: number
  attempts: number
  startedAt?: Date | null
  completedAt?: Date | null
  metadata?: Record<string, unknown>
}

export type CreateProgressEventInput = {
  userId: string
  lessonId: string
  enrollmentId: string
  eventType: ProgressEventType
  positionSeconds?: number
  sessionId?: string
  metadata?: Record<string, unknown>
}

export abstract class ILessonProgressRepository {
  abstract findLessonContext(lessonId: string): Promise<LessonContext | null>
  abstract findByUserAndLesson(
    userId: string,
    lessonId: string,
  ): Promise<LessonProgressDto | null>
  abstract upsert(input: UpsertLessonProgressInput): Promise<LessonProgressDto>
  abstract createEvent(input: CreateProgressEventInput): Promise<void>
  abstract countCourseLessons(courseId: string): Promise<number>
  abstract countCompletedLessons(
    userId: string,
    courseId: string,
  ): Promise<number>
  abstract sumTimeSpentInCourse(
    userId: string,
    courseId: string,
  ): Promise<number>
  abstract listCourseLessonsWithProgress(
    userId: string,
    courseId: string,
  ): Promise<CourseProgressLessonDto[]>
}
