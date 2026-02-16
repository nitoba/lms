import { Result } from 'better-result'
import { CertificateDto, CourseProgressDto } from './dto/progress.dto'

export abstract class IProgressModule {
  abstract getCourseProgress(
    userId: string,
    courseId: string,
  ): Promise<Result<CourseProgressDto, string>>

  abstract updateCourseProgress(userId: string, courseId: string): Promise<void>

  abstract issueCertificate(
    userId: string,
    courseId: string,
  ): Promise<Result<CertificateDto, string>>
}
