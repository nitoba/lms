import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common'
import {
  AllowAnonymous,
  Session,
  type UserSession,
} from '@thallesp/nestjs-better-auth'
import { RequirePermission } from '@/modules/auth/presentation/http/decorators/require-permission.decorator'
import { PermissionsGuard } from '@/modules/auth/presentation/http/guards/permissions.guard'
import { CoursesService } from '@/modules/courses/application/services/courses.service'
import { LessonsService } from '@/modules/courses/application/services/lessons.service'
import { ReviewsService } from '@/modules/courses/application/services/reviews.service'
import { ZodValidationPipe } from '@/shared/http/pipes/zod-validation.pipe'
import {
  type CreateCourseDto,
  type CreateLessonDto,
  type CreateModuleDto,
  createCourseSchema,
  createLessonSchema,
  createModuleSchema,
  type ListCoursesQueryDto,
  listCoursesQuerySchema,
  type SearchCoursesQueryDto,
  searchCoursesQuerySchema,
  type UpdateCourseDto,
  type UpdateLessonDto,
  type UpdateModuleDto,
  type UpsertReviewDto,
  updateCourseSchema,
  updateLessonSchema,
  updateModuleSchema,
  upsertReviewSchema,
} from '../dto/courses.schemas'

@Controller('api/courses')
@UseGuards(PermissionsGuard)
export class CoursesController {
  constructor(
    private readonly coursesService: CoursesService,
    private readonly lessonsService: LessonsService,
    private readonly reviewsService: ReviewsService,
  ) {}

  @Get()
  @AllowAnonymous()
  async findAll(
    @Query(new ZodValidationPipe(listCoursesQuerySchema))
    query: ListCoursesQueryDto,
  ) {
    return this.coursesService.listPublishedCourses(query)
  }

  @Get('search')
  @AllowAnonymous()
  async search(
    @Query(new ZodValidationPipe(searchCoursesQuerySchema))
    query: SearchCoursesQueryDto,
  ) {
    return this.coursesService.searchCourses(query)
  }

  @Get('categories')
  @AllowAnonymous()
  async categories() {
    return this.coursesService.listCategories()
  }

  @Get(':id')
  @AllowAnonymous()
  async findById(@Param('id', ParseUUIDPipe) id: string) {
    return this.coursesService.getPublicCourseDetails(id)
  }

  @Post()
  @RequirePermission('course', 'create')
  async create(
    @Body(new ZodValidationPipe(createCourseSchema))
    body: CreateCourseDto,
    @Session() session: UserSession,
  ) {
    return this.coursesService.createCourse(body, session.user.id)
  }

  @Put(':id')
  @RequirePermission('course', 'update', 'params.id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateCourseSchema))
    body: UpdateCourseDto,
    @Session() session: UserSession,
  ) {
    return this.coursesService.updateCourse(id, body, session.user.id)
  }

  @Delete(':id')
  @RequirePermission('course', 'delete', 'params.id')
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() session: UserSession,
  ) {
    await this.coursesService.deleteCourse(id, session.user.id)
    return { success: true }
  }

  @Post(':id/publish')
  @RequirePermission('course', 'publish', 'params.id')
  async publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() session: UserSession,
  ) {
    return this.coursesService.publishCourse(id, session.user.id)
  }

  @Post(':id/unpublish')
  @RequirePermission('course', 'unpublish', 'params.id')
  async unpublish(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() session: UserSession,
  ) {
    return this.coursesService.unpublishCourse(id, session.user.id)
  }

  @Get(':id/modules')
  @AllowAnonymous()
  async listModules(@Param('id', ParseUUIDPipe) id: string) {
    return this.lessonsService.getPublicCourseModules(id)
  }

  @Post(':id/modules')
  @RequirePermission('module', 'create', 'params.id')
  async createModule(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createModuleSchema))
    body: CreateModuleDto,
    @Session() session: UserSession,
  ) {
    return this.lessonsService.createModule(id, body, session.user.id)
  }

  @Put(':courseId/modules/:moduleId')
  @RequirePermission('module', 'update', 'params.moduleId')
  async updateModule(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('moduleId', ParseUUIDPipe) moduleId: string,
    @Body(new ZodValidationPipe(updateModuleSchema))
    body: UpdateModuleDto,
    @Session() session: UserSession,
  ) {
    return this.lessonsService.updateModule(
      courseId,
      moduleId,
      body,
      session.user.id,
    )
  }

  @Delete(':courseId/modules/:moduleId')
  @RequirePermission('module', 'delete', 'params.moduleId')
  async deleteModule(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('moduleId', ParseUUIDPipe) moduleId: string,
    @Session() session: UserSession,
  ) {
    await this.lessonsService.deleteModule(courseId, moduleId, session.user.id)
    return { success: true }
  }

  @Get(':courseId/modules/:moduleId/lessons')
  @AllowAnonymous()
  async listLessons(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('moduleId', ParseUUIDPipe) moduleId: string,
  ) {
    return this.lessonsService.getPublicModuleLessons(courseId, moduleId)
  }

  @Post(':courseId/modules/:moduleId/lessons')
  @RequirePermission('lesson', 'create', 'params.moduleId')
  async createLesson(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('moduleId', ParseUUIDPipe) moduleId: string,
    @Body(new ZodValidationPipe(createLessonSchema))
    body: CreateLessonDto,
    @Session() session: UserSession,
  ) {
    return this.lessonsService.createLesson(
      courseId,
      moduleId,
      body,
      session.user.id,
    )
  }

  @Put(':courseId/modules/:moduleId/lessons/:lessonId')
  @RequirePermission('lesson', 'update', 'params.lessonId')
  async updateLesson(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('moduleId', ParseUUIDPipe) moduleId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body(new ZodValidationPipe(updateLessonSchema))
    body: UpdateLessonDto,
    @Session() session: UserSession,
  ) {
    return this.lessonsService.updateLesson(
      courseId,
      moduleId,
      lessonId,
      body,
      session.user.id,
    )
  }

  @Delete(':courseId/modules/:moduleId/lessons/:lessonId')
  @RequirePermission('lesson', 'delete', 'params.lessonId')
  async deleteLesson(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('moduleId', ParseUUIDPipe) moduleId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Session() session: UserSession,
  ) {
    await this.lessonsService.deleteLesson(
      courseId,
      moduleId,
      lessonId,
      session.user.id,
    )

    return { success: true }
  }

  @Get(':id/reviews')
  @AllowAnonymous()
  async listReviews(@Param('id', ParseUUIDPipe) id: string) {
    return this.reviewsService.listReviews(id)
  }

  @Post(':id/reviews')
  @RequirePermission('review', 'create', 'params.id')
  async upsertReview(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(upsertReviewSchema))
    body: UpsertReviewDto,
    @Session() session: UserSession,
  ) {
    return this.reviewsService.upsertReview(id, session.user.id, body)
  }
}
