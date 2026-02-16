import { Module } from '@nestjs/common'
import { AuthModule } from '@/modules/auth/auth.module'
import { CoursesModule } from '@/modules/courses/courses.module'
import { CertificatesService } from '@/modules/progress/application/services/certificates.service'
import { CourseProgressService } from '@/modules/progress/application/services/course-progress.service'
import { EnrollmentService } from '@/modules/progress/application/services/enrollment.service'
import { LessonProgressService } from '@/modules/progress/application/services/lesson-progress.service'
import { IProgressModule } from '@/modules/progress/contracts/i-progress.module'
import { ICertificateRepository } from '@/modules/progress/domain/repositories/certificate-repository.abstract'
import { IEnrollmentRepository } from '@/modules/progress/domain/repositories/enrollment-repository.abstract'
import { ILessonProgressRepository } from '@/modules/progress/domain/repositories/lesson-progress-repository.abstract'
import { DrizzleCertificateRepository } from '@/modules/progress/infra/persistence/drizzle/drizzle-certificate.repository'
import { DrizzleEnrollmentRepository } from '@/modules/progress/infra/persistence/drizzle/drizzle-enrollment.repository'
import { DrizzleLessonProgressRepository } from '@/modules/progress/infra/persistence/drizzle/drizzle-lesson-progress.repository'
import { CertificatesController } from '@/modules/progress/presentation/http/controllers/certificates.controller'
import { EnrollmentsController } from '@/modules/progress/presentation/http/controllers/enrollments.controller'
import { ProgressController } from '@/modules/progress/presentation/http/controllers/progress.controller'

@Module({
  imports: [AuthModule, CoursesModule],
  controllers: [
    EnrollmentsController,
    ProgressController,
    CertificatesController,
  ],
  providers: [
    EnrollmentService,
    LessonProgressService,
    CourseProgressService,
    CertificatesService,
    DrizzleEnrollmentRepository,
    DrizzleLessonProgressRepository,
    DrizzleCertificateRepository,
    {
      provide: IEnrollmentRepository,
      useExisting: DrizzleEnrollmentRepository,
    },
    {
      provide: ILessonProgressRepository,
      useExisting: DrizzleLessonProgressRepository,
    },
    {
      provide: ICertificateRepository,
      useExisting: DrizzleCertificateRepository,
    },
    {
      provide: IProgressModule,
      useExisting: CourseProgressService,
    },
  ],
  exports: [
    EnrollmentService,
    LessonProgressService,
    CourseProgressService,
    CertificatesService,
    IEnrollmentRepository,
    ILessonProgressRepository,
    ICertificateRepository,
    IProgressModule,
  ],
})
export class ProgressModule {}
