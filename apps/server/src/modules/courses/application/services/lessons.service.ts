import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import {
  CourseModuleDto,
  LessonDto,
} from '@/modules/courses/contracts/dto/course.dto'
import { ICourseRepository } from '@/modules/courses/domain/repositories/course-repository.interface'
import {
  CreateCourseModuleInput,
  CreateLessonInput,
  ILessonRepository,
  UpdateCourseModuleInput,
  UpdateLessonInput,
} from '@/modules/courses/domain/repositories/lesson-repository.abstract'

@Injectable()
export class LessonsService {
  constructor(
    private readonly courseRepository: ICourseRepository,
    private readonly lessonRepository: ILessonRepository,
  ) {}

  async getPublicCourseModules(courseId: string): Promise<CourseModuleDto[]> {
    await this.ensurePublishedCourseExists(courseId)
    return this.lessonRepository.listModules(courseId)
  }

  async getPublicModuleLessons(
    courseId: string,
    moduleId: string,
  ): Promise<LessonDto[]> {
    await this.ensurePublishedCourseExists(courseId)
    await this.ensureModuleBelongsToCourse(courseId, moduleId)

    return this.lessonRepository.listLessons(moduleId)
  }

  async createModule(
    courseId: string,
    input: CreateCourseModuleInput,
    instructorId: string,
  ): Promise<CourseModuleDto> {
    await this.ensureCourseOwnership(courseId, instructorId)
    return this.lessonRepository.createModule(courseId, input)
  }

  async updateModule(
    courseId: string,
    moduleId: string,
    input: UpdateCourseModuleInput,
    instructorId: string,
  ): Promise<CourseModuleDto> {
    await this.ensureCourseOwnership(courseId, instructorId)
    await this.ensureModuleBelongsToCourse(courseId, moduleId)

    return this.lessonRepository.updateModule(moduleId, input)
  }

  async deleteModule(
    courseId: string,
    moduleId: string,
    instructorId: string,
  ): Promise<void> {
    await this.ensureCourseOwnership(courseId, instructorId)
    await this.ensureModuleBelongsToCourse(courseId, moduleId)

    await this.lessonRepository.deleteModule(moduleId)
  }

  async createLesson(
    courseId: string,
    moduleId: string,
    input: CreateLessonInput,
    instructorId: string,
  ): Promise<LessonDto> {
    await this.ensureCourseOwnership(courseId, instructorId)
    await this.ensureModuleBelongsToCourse(courseId, moduleId)

    return this.lessonRepository.createLesson(moduleId, input)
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

    return this.lessonRepository.updateLesson(lessonId, input)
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

    await this.lessonRepository.deleteLesson(lessonId)
  }

  async listModulesWithLessons(
    courseId: string,
  ): Promise<Array<CourseModuleDto & { lessons: LessonDto[] }>> {
    const modules = await this.lessonRepository.listModules(courseId)

    const modulesWithLessons = await Promise.all(
      modules.map(async (module) => {
        const lessons = await this.lessonRepository.listLessons(module.id)
        return {
          ...module,
          lessons,
        }
      }),
    )

    return modulesWithLessons
  }

  private async ensureCourseOwnership(
    courseId: string,
    instructorId: string,
  ): Promise<void> {
    const course = await this.courseRepository.findById(courseId)

    if (!course) {
      throw new NotFoundException('Course not found')
    }

    if (course.instructorId !== instructorId) {
      throw new ForbiddenException('You can only manage your own courses')
    }
  }

  private async ensurePublishedCourseExists(courseId: string): Promise<void> {
    const course = await this.courseRepository.findById(courseId)

    if (!course || !course.isPublished) {
      throw new NotFoundException('Course not found')
    }
  }

  private async ensureModuleBelongsToCourse(
    courseId: string,
    moduleId: string,
  ): Promise<void> {
    const module = await this.lessonRepository.findModuleById(moduleId)

    if (!module || module.courseId !== courseId) {
      throw new NotFoundException('Module not found')
    }
  }

  private async ensureLessonBelongsToModule(
    moduleId: string,
    lessonId: string,
  ): Promise<void> {
    const lesson = await this.lessonRepository.findLessonById(lessonId)

    if (!lesson || lesson.moduleId !== moduleId) {
      throw new NotFoundException('Lesson not found')
    }
  }
}
