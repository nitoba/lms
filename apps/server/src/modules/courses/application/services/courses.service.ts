import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common'
import { Result } from 'better-result'
import {
  CategoryDto,
  CourseDetailsDto,
  CourseDto,
  CourseModuleDto,
  LessonDto,
  ReviewDto,
} from '@/modules/courses/contracts/dto/course.dto'
import { ICoursesModule } from '@/modules/courses/contracts/i-courses.module'
import { CourseCreatedEvent } from '@/modules/courses/domain/events/course-created.event'
import { CoursePublishedEvent } from '@/modules/courses/domain/events/course-published.event'
import type {
  CreateCourseInput,
  CreateCourseModuleInput,
  CreateLessonInput,
  ICourseRepository,
  ListCoursesInput,
  SearchCoursesInput,
  UpdateCourseInput,
  UpdateCourseModuleInput,
  UpdateLessonInput,
} from '@/modules/courses/domain/repositories/course-repository.interface'
import { IEventBus } from '@/shared/infra/event-bus/event-bus'

@Injectable()
export class CoursesService implements ICoursesModule {
  constructor(
    private readonly repository: ICourseRepository,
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
    const course = await this.repository.findDetailsById(courseId)

    if (!course || !course.isPublished) {
      throw new NotFoundException('Course not found')
    }

    return course
  }

  async getPublicCourseModules(courseId: string): Promise<CourseModuleDto[]> {
    await this.ensurePublishedCourseExists(courseId)
    return this.repository.listModules(courseId)
  }

  async getPublicModuleLessons(
    courseId: string,
    moduleId: string,
  ): Promise<LessonDto[]> {
    await this.ensurePublishedCourseExists(courseId)
    await this.ensureModuleBelongsToCourse(courseId, moduleId)

    return this.repository.listLessons(moduleId)
  }

  async listReviews(courseId: string): Promise<ReviewDto[]> {
    await this.ensurePublishedCourseExists(courseId)
    return this.repository.listReviews(courseId)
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

  async createModule(
    courseId: string,
    input: CreateCourseModuleInput,
    instructorId: string,
  ): Promise<CourseModuleDto> {
    await this.ensureCourseOwnership(courseId, instructorId)
    return this.repository.createModule(courseId, input)
  }

  async updateModule(
    courseId: string,
    moduleId: string,
    input: UpdateCourseModuleInput,
    instructorId: string,
  ): Promise<CourseModuleDto> {
    await this.ensureCourseOwnership(courseId, instructorId)
    await this.ensureModuleBelongsToCourse(courseId, moduleId)

    return this.repository.updateModule(moduleId, input)
  }

  async deleteModule(
    courseId: string,
    moduleId: string,
    instructorId: string,
  ): Promise<void> {
    await this.ensureCourseOwnership(courseId, instructorId)
    await this.ensureModuleBelongsToCourse(courseId, moduleId)

    await this.repository.deleteModule(moduleId)
  }

  async createLesson(
    courseId: string,
    moduleId: string,
    input: CreateLessonInput,
    instructorId: string,
  ): Promise<LessonDto> {
    await this.ensureCourseOwnership(courseId, instructorId)
    await this.ensureModuleBelongsToCourse(courseId, moduleId)

    return this.repository.createLesson(moduleId, input)
  }

  async updateLesson(
    courseId: string,
    moduleId: string,
    lessonId: string,
    input: UpdateLessonInput,
    instructorId: string,
  ): Promise<LessonDto> {
    await this.ensureCourseOwnership(courseId, instructorId)
    await this.ensureModuleBelongsToCourse(courseId, moduleId)
    await this.ensureLessonBelongsToModule(moduleId, lessonId)

    return this.repository.updateLesson(lessonId, input)
  }

  async deleteLesson(
    courseId: string,
    moduleId: string,
    lessonId: string,
    instructorId: string,
  ): Promise<void> {
    await this.ensureCourseOwnership(courseId, instructorId)
    await this.ensureModuleBelongsToCourse(courseId, moduleId)
    await this.ensureLessonBelongsToModule(moduleId, lessonId)

    await this.repository.deleteLesson(lessonId)
  }

  async upsertReview(
    courseId: string,
    userId: string,
    input: {
      rating: number
      comment?: string
    },
  ): Promise<ReviewDto> {
    await this.ensurePublishedCourseExists(courseId)

    return this.repository.upsertReview({
      courseId,
      userId,
      rating: input.rating,
      comment: input.comment,
    })
  }

  async getCourseById(courseId: string): Promise<Result<CourseDto, string>> {
    const course = await this.repository.findById(courseId)

    if (!course) {
      return Result.err('Course not found')
    }

    return Result.ok(course)
  }

  async checkPrerequisites(userId: string, courseId: string): Promise<boolean> {
    const totalRequired =
      await this.repository.countCoursePrerequisites(courseId)

    if (totalRequired === 0) {
      return true
    }

    const completed = await this.repository.countCompletedPrerequisites(
      userId,
      courseId,
    )

    return completed >= totalRequired
  }

  async incrementEnrollmentCount(courseId: string): Promise<void> {
    await this.repository.incrementEnrollmentCount(courseId)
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

  private async ensurePublishedCourseExists(
    courseId: string,
  ): Promise<CourseDto> {
    const course = await this.repository.findById(courseId)

    if (!course || !course.isPublished) {
      throw new NotFoundException('Course not found')
    }

    return course
  }

  private async ensureModuleBelongsToCourse(
    courseId: string,
    moduleId: string,
  ): Promise<CourseModuleDto> {
    const module = await this.repository.findModuleById(moduleId)

    if (!module || module.courseId !== courseId) {
      throw new NotFoundException('Module not found')
    }

    return module
  }

  private async ensureLessonBelongsToModule(
    moduleId: string,
    lessonId: string,
  ): Promise<LessonDto> {
    const lesson = await this.repository.findLessonById(lessonId)

    if (!lesson || lesson.moduleId !== moduleId) {
      throw new NotFoundException('Lesson not found')
    }

    return lesson
  }

  private async publishEvent(event: CourseCreatedEvent | CoursePublishedEvent) {
    if (!this.eventBus) {
      return
    }

    await this.eventBus.publish(event)
  }
}
