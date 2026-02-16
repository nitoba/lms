import { Module } from '@nestjs/common'
import { CoursesService } from '@/modules/courses/application/services/courses.service'
import { DrizzleCoursesRepository } from '@/modules/courses/infra/persistence/drizzle/drizzle-courses.repository'
import { CoursesController } from '@/modules/courses/presentation/http/controllers/courses.controller'
import { ICoursesModule } from './contracts/i-courses.module'
import { ICourseRepository } from './domain/repositories/course-repository.interface'

@Module({
  controllers: [CoursesController],
  providers: [
    CoursesService,
    DrizzleCoursesRepository,
    {
      provide: ICourseRepository,
      useExisting: DrizzleCoursesRepository,
    },
    {
      provide: ICoursesModule,
      useExisting: CoursesService,
    },
  ],
  exports: [CoursesService, ICourseRepository, ICoursesModule],
})
export class CoursesModule {}
