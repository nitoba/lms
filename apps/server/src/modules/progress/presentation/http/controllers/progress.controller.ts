import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common'
import { Session, type UserSession } from '@thallesp/nestjs-better-auth'
import { RequirePermission } from '@/modules/auth/presentation/http/decorators/require-permission.decorator'
import { PermissionsGuard } from '@/modules/auth/presentation/http/guards/permissions.guard'
import { CourseProgressService } from '@/modules/progress/application/services/course-progress.service'
import { LessonProgressService } from '@/modules/progress/application/services/lesson-progress.service'
import { ZodValidationPipe } from '@/shared/http/pipes/zod-validation.pipe'
import {
  type CompleteLessonDto,
  completeLessonSchema,
  type HeartbeatDto,
  heartbeatSchema,
  type StartLessonDto,
  startLessonSchema,
  type UpdateLessonPositionDto,
  updateLessonPositionSchema,
} from '../dto/progress.schemas'

@Controller('api/progress')
@UseGuards(PermissionsGuard)
export class ProgressController {
  constructor(
    private readonly lessonProgressService: LessonProgressService,
    private readonly courseProgressService: CourseProgressService,
  ) {}

  @Post('lessons/:lessonId/start')
  @RequirePermission('progress', 'update', 'params.lessonId')
  async startLesson(
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body(new ZodValidationPipe(startLessonSchema)) body: StartLessonDto,
    @Session() session: UserSession,
  ) {
    return this.lessonProgressService.startLesson(
      session.user.id,
      lessonId,
      body,
    )
  }

  @Post('lessons/:lessonId/complete')
  @RequirePermission('progress', 'update', 'params.lessonId')
  async completeLesson(
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body(new ZodValidationPipe(completeLessonSchema)) body: CompleteLessonDto,
    @Session() session: UserSession,
  ) {
    return this.lessonProgressService.completeLesson(
      session.user.id,
      lessonId,
      body,
    )
  }

  @Put('lessons/:lessonId/position')
  @RequirePermission('progress', 'update', 'params.lessonId')
  async updatePosition(
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body(new ZodValidationPipe(updateLessonPositionSchema))
    body: UpdateLessonPositionDto,
    @Session() session: UserSession,
  ) {
    return this.lessonProgressService.updateLessonPosition(
      session.user.id,
      lessonId,
      body,
    )
  }

  @Post('lessons/:lessonId/heartbeat')
  @RequirePermission('progress', 'update', 'params.lessonId')
  async heartbeat(
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body(new ZodValidationPipe(heartbeatSchema)) body: HeartbeatDto,
    @Session() session: UserSession,
  ) {
    return this.lessonProgressService.heartbeat(session.user.id, lessonId, body)
  }

  @Get('courses/:courseId')
  @RequirePermission('progress', 'read', 'params.courseId')
  async courseProgress(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Session() session: UserSession,
  ) {
    return this.courseProgressService.getCourseProgressOrThrow(
      session.user.id,
      courseId,
    )
  }

  @Get('courses/:courseId/detailed')
  @RequirePermission('progress', 'read', 'params.courseId')
  async courseProgressDetailed(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Session() session: UserSession,
  ) {
    return this.courseProgressService.getDetailedCourseProgressOrThrow(
      session.user.id,
      courseId,
    )
  }
}
