export abstract class ICourseEnrollmentRepository {
  abstract countCoursePrerequisites(courseId: string): Promise<number>
  abstract countCompletedPrerequisites(
    userId: string,
    courseId: string,
  ): Promise<number>
  abstract incrementEnrollmentCount(courseId: string): Promise<void>
}
