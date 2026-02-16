import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common'
import {
  CategoryDto,
  CourseDetailsDto,
  CourseDto,
} from '@/modules/courses/contracts/dto/course.dto'
import { CourseCreatedEvent } from '@/modules/courses/domain/events/course-created.event'
import { CoursePublishedEvent } from '@/modules/courses/domain/events/course-published.event'
import type {
  CreateCourseInput,
  ListCoursesInput,
  SearchCoursesInput,
  UpdateCourseInput,
} from '@/modules/courses/domain/repositories/course-repository.interface'
import { ICourseRepository } from '@/modules/courses/domain/repositories/course-repository.interface'
import { IEventBus } from '@/shared/infra/event-bus/event-bus'
import { EnrollmentsService } from './enrollments.service'
import { LessonsService } from './lessons.service'

@Injectable()
export class CoursesService {
  constructor(
    private readonly repository: ICourseRepository,
    private readonly lessonsService: LessonsService,
    private readonly enrollmentsService: EnrollmentsService,
    @Optional()
    private readonly eventBus?: IEventBus,
  ) {}

  async listPublishedCourses(input: ListCoursesInput): Promise<CourseDto[]> {
    return this.repository.listPublished(input)
  }

  async searchCourses(input: SearchCoursesInput): Promise<CourseDto[]> {
    return this.repository.searchPublished(input)
  }

  async getPublicCourseDetails(courseId: string): Promise<CourseDetailsDto> {
    const course = await this.repository.findById(courseId)

    if (!course || !course.isPublished) {
      throw new NotFoundException('Course not found')
    }

    const modules = await this.lessonsService.listModulesWithLessons(courseId)

    return {
      ...course,
      modules,
    }
  }

  async listCategories(): Promise<CategoryDto[]> {
    return this.repository.listCategories()
  }

  async createCourse(
    input: Omit<CreateCourseInput, 'instructorId'>,
    instructorId: string,
  ): Promise<CourseDto> {
    const course = await this.repository.createCourse({
      ...input,
      instructorId,
    })

    await this.publishEvent(new CourseCreatedEvent(course.id, instructorId))

    return course
  }

  async updateCourse(
    courseId: string,
    input: UpdateCourseInput,
    instructorId: string,
  ): Promise<CourseDto> {
    await this.ensureCourseOwnership(courseId, instructorId)

    return this.repository.updateCourse(courseId, input)
  }

  async deleteCourse(courseId: string, instructorId: string): Promise<void> {
    await this.ensureCourseOwnership(courseId, instructorId)
    await this.repository.deleteCourse(courseId)
  }

  async publishCourse(
    courseId: string,
    instructorId: string,
  ): Promise<CourseDto> {
    await this.ensureCourseOwnership(courseId, instructorId)

    const course = await this.repository.setPublishedState(courseId, true)

    await this.publishEvent(new CoursePublishedEvent(course.id, instructorId))

    return course
  }

  async unpublishCourse(
    courseId: string,
    instructorId: string,
  ): Promise<CourseDto> {
    await this.ensureCourseOwnership(courseId, instructorId)
    return this.repository.setPublishedState(courseId, false)
  }

  async checkPrerequisites(userId: string, courseId: string): Promise<boolean> {
    return this.enrollmentsService.checkPrerequisites(userId, courseId)
  }

  async incrementEnrollmentCount(courseId: string): Promise<void> {
    await this.enrollmentsService.incrementEnrollmentCount(courseId)
  }

  private async ensureCourseOwnership(
    courseId: string,
    instructorId: string,
  ): Promise<CourseDto> {
    const course = await this.repository.findById(courseId)

    if (!course) {
      throw new NotFoundException('Course not found')
    }

    if (course.instructorId !== instructorId) {
      throw new ForbiddenException('You can only manage your own courses')
    }

    return course
  }

  private async publishEvent(event: CourseCreatedEvent | CoursePublishedEvent) {
    if (!this.eventBus) {
      return
    }

    await this.eventBus.publish(event)
  }
}
