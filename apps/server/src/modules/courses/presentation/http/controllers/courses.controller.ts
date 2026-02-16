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
} from '@nestjs/common'
import {
  AllowAnonymous,
  Session,
  type UserSession,
} from '@thallesp/nestjs-better-auth'
import { CoursesService } from '@/modules/courses/application/services/courses.service'
import {
  createCourseSchema,
  createLessonSchema,
  createModuleSchema,
  listCoursesQuerySchema,
  searchCoursesQuerySchema,
  updateCourseSchema,
  updateLessonSchema,
  updateModuleSchema,
  upsertReviewSchema,
} from '../dto/courses.schemas'
import { validateSchema } from '../dto/zod-validate'

@Controller('api/courses')
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Get()
  @AllowAnonymous()
  async findAll(@Query() query: unknown) {
    const filters = validateSchema(listCoursesQuerySchema, query)
    return this.coursesService.listPublishedCourses(filters)
  }

  @Get('search')
  @AllowAnonymous()
  async search(@Query() query: unknown) {
    const filters = validateSchema(searchCoursesQuerySchema, query)
    return this.coursesService.searchCourses(filters)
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
  async create(@Body() body: unknown, @Session() session: UserSession) {
    const payload = validateSchema(createCourseSchema, body)

    return this.coursesService.createCourse(payload, session.user.id)
  }

  @Put(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Session() session: UserSession,
  ) {
    const payload = validateSchema(updateCourseSchema, body)

    return this.coursesService.updateCourse(id, payload, session.user.id)
  }

  @Delete(':id')
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() session: UserSession,
  ) {
    await this.coursesService.deleteCourse(id, session.user.id)
    return { success: true }
  }

  @Post(':id/publish')
  async publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() session: UserSession,
  ) {
    return this.coursesService.publishCourse(id, session.user.id)
  }

  @Post(':id/unpublish')
  async unpublish(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() session: UserSession,
  ) {
    return this.coursesService.unpublishCourse(id, session.user.id)
  }

  @Get(':id/modules')
  @AllowAnonymous()
  async listModules(@Param('id', ParseUUIDPipe) id: string) {
    return this.coursesService.getPublicCourseModules(id)
  }

  @Post(':id/modules')
  async createModule(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Session() session: UserSession,
  ) {
    const payload = validateSchema(createModuleSchema, body)

    return this.coursesService.createModule(id, payload, session.user.id)
  }

  @Put(':courseId/modules/:moduleId')
  async updateModule(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('moduleId', ParseUUIDPipe) moduleId: string,
    @Body() body: unknown,
    @Session() session: UserSession,
  ) {
    const payload = validateSchema(updateModuleSchema, body)

    return this.coursesService.updateModule(
      courseId,
      moduleId,
      payload,
      session.user.id,
    )
  }

  @Delete(':courseId/modules/:moduleId')
  async deleteModule(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('moduleId', ParseUUIDPipe) moduleId: string,
    @Session() session: UserSession,
  ) {
    await this.coursesService.deleteModule(courseId, moduleId, session.user.id)
    return { success: true }
  }

  @Get(':courseId/modules/:moduleId/lessons')
  @AllowAnonymous()
  async listLessons(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('moduleId', ParseUUIDPipe) moduleId: string,
  ) {
    return this.coursesService.getPublicModuleLessons(courseId, moduleId)
  }

  @Post(':courseId/modules/:moduleId/lessons')
  async createLesson(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('moduleId', ParseUUIDPipe) moduleId: string,
    @Body() body: unknown,
    @Session() session: UserSession,
  ) {
    const payload = validateSchema(createLessonSchema, body)

    return this.coursesService.createLesson(
      courseId,
      moduleId,
      payload,
      session.user.id,
    )
  }

  @Put(':courseId/modules/:moduleId/lessons/:lessonId')
  async updateLesson(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('moduleId', ParseUUIDPipe) moduleId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body() body: unknown,
    @Session() session: UserSession,
  ) {
    const payload = validateSchema(updateLessonSchema, body)

    return this.coursesService.updateLesson(
      courseId,
      moduleId,
      lessonId,
      payload,
      session.user.id,
    )
  }

  @Delete(':courseId/modules/:moduleId/lessons/:lessonId')
  async deleteLesson(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('moduleId', ParseUUIDPipe) moduleId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Session() session: UserSession,
  ) {
    await this.coursesService.deleteLesson(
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
    return this.coursesService.listReviews(id)
  }

  @Post(':id/reviews')
  async upsertReview(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Session() session: UserSession,
  ) {
    const payload = validateSchema(upsertReviewSchema, body)

    return this.coursesService.upsertReview(id, session.user.id, payload)
  }
}
