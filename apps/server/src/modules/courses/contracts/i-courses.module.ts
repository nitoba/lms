import { Result } from 'better-result'
import type { CourseDto } from './dto/course.dto'

export abstract class ICoursesModule {
  abstract getCourseById(courseId: string): Promise<Result<CourseDto, string>>
  abstract checkPrerequisites(
    userId: string,
    courseId: string,
  ): Promise<boolean>
  abstract incrementEnrollmentCount(courseId: string): Promise<void>
}
