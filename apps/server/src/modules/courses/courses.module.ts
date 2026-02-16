import { Module } from '@nestjs/common'
import { AuthModule } from '@/modules/auth/auth.module'
import { CoursesService } from '@/modules/courses/application/services/courses.service'
import { EnrollmentsService } from '@/modules/courses/application/services/enrollments.service'
import { LessonsService } from '@/modules/courses/application/services/lessons.service'
import { ReviewsService } from '@/modules/courses/application/services/reviews.service'
import { ICoursesModule } from '@/modules/courses/contracts/i-courses.module'
import { DrizzleCourseRepository } from '@/modules/courses/infra/persistence/drizzle/drizzle-course.repository'
import { DrizzleCourseEnrollmentRepository } from '@/modules/courses/infra/persistence/drizzle/drizzle-course-enrollment.repository'
import { DrizzleLessonRepository } from '@/modules/courses/infra/persistence/drizzle/drizzle-lesson.repository'
import { DrizzleReviewRepository } from '@/modules/courses/infra/persistence/drizzle/drizzle-review.repository'
import { CoursesController } from '@/modules/courses/presentation/http/controllers/courses.controller'
import { ICourseEnrollmentRepository } from './domain/repositories/course-enrollment-repository.abstract'
import { ICourseRepository } from './domain/repositories/course-repository.interface'
import { ILessonRepository } from './domain/repositories/lesson-repository.abstract'
import { IReviewRepository } from './domain/repositories/review-repository.abstract'

@Module({
  imports: [AuthModule],
  controllers: [CoursesController],
  providers: [
    CoursesService,
    LessonsService,
    ReviewsService,
    EnrollmentsService,
    DrizzleCourseRepository,
    DrizzleLessonRepository,
    DrizzleReviewRepository,
    DrizzleCourseEnrollmentRepository,
    {
      provide: ICourseRepository,
      useExisting: DrizzleCourseRepository,
    },
    {
      provide: ILessonRepository,
      useExisting: DrizzleLessonRepository,
    },
    {
      provide: IReviewRepository,
      useExisting: DrizzleReviewRepository,
    },
    {
      provide: ICourseEnrollmentRepository,
      useExisting: DrizzleCourseEnrollmentRepository,
    },
    {
      provide: ICoursesModule,
      useExisting: CoursesService,
    },
  ],
  exports: [
    CoursesService,
    LessonsService,
    ReviewsService,
    EnrollmentsService,
    ICourseRepository,
    ILessonRepository,
    IReviewRepository,
    ICourseEnrollmentRepository,
    ICoursesModule,
  ],
})
export class CoursesModule {}
