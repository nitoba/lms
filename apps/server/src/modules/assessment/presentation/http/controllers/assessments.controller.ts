import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common'
import { Session, type UserSession } from '@thallesp/nestjs-better-auth'
import type { Request } from 'express'
import { AssessmentsService } from '@/modules/assessment/application/services/assessments.service'
import { AttemptsService } from '@/modules/assessment/application/services/attempts.service'
import {
  type CreateAssessmentDto,
  type CreateQuestionDto,
  createAssessmentSchema,
  createQuestionSchema,
  type GradeAttemptDto,
  gradeAttemptSchema,
  type StartAttemptDto,
  type SubmitAttemptDto,
  startAttemptSchema,
  submitAttemptSchema,
  type UpdateAssessmentDto,
  type UpdateQuestionDto,
  updateAssessmentSchema,
  updateQuestionSchema,
} from '@/modules/assessment/presentation/http/dto/assessment.schemas'
import { RequirePermission } from '@/modules/auth/presentation/http/decorators/require-permission.decorator'
import { PermissionsGuard } from '@/modules/auth/presentation/http/guards/permissions.guard'
import { ZodValidationPipe } from '@/shared/http/pipes/zod-validation.pipe'

@Controller('api/assessments')
@UseGuards(PermissionsGuard)
export class AssessmentsController {
  constructor(
    private readonly assessmentsService: AssessmentsService,
    private readonly attemptsService: AttemptsService,
  ) {}

  @Get(':id')
  @RequirePermission('assessment', 'read', 'params.id')
  async findById(@Param('id', ParseUUIDPipe) id: string) {
    return this.assessmentsService.getAssessmentByIdOrThrow(id)
  }

  @Post()
  @RequirePermission('assessment', 'create')
  async create(
    @Body(new ZodValidationPipe(createAssessmentSchema))
    body: CreateAssessmentDto,
    @Session() session: UserSession,
  ) {
    return this.assessmentsService.createAssessment(body, session.user.id)
  }

  @Put(':id')
  @RequirePermission('assessment', 'update', 'params.id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateAssessmentSchema))
    body: UpdateAssessmentDto,
    @Session() session: UserSession,
  ) {
    return this.assessmentsService.updateAssessment(id, body, session.user.id)
  }

  @Delete(':id')
  @RequirePermission('assessment', 'delete', 'params.id')
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() session: UserSession,
  ) {
    await this.assessmentsService.deleteAssessment(id, session.user.id)
    return { success: true }
  }

  @Post(':id/questions')
  @RequirePermission('assessment', 'update', 'params.id')
  async createQuestion(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createQuestionSchema))
    body: CreateQuestionDto,
    @Session() session: UserSession,
  ) {
    return this.assessmentsService.createQuestion(id, body, session.user.id)
  }

  @Put(':assessmentId/questions/:questionId')
  @RequirePermission('assessment', 'update', 'params.assessmentId')
  async updateQuestion(
    @Param('assessmentId', ParseUUIDPipe) assessmentId: string,
    @Param('questionId', ParseUUIDPipe) questionId: string,
    @Body(new ZodValidationPipe(updateQuestionSchema))
    body: UpdateQuestionDto,
    @Session() session: UserSession,
  ) {
    return this.assessmentsService.updateQuestion(
      assessmentId,
      questionId,
      body,
      session.user.id,
    )
  }

  @Delete(':assessmentId/questions/:questionId')
  @RequirePermission('assessment', 'update', 'params.assessmentId')
  async deleteQuestion(
    @Param('assessmentId', ParseUUIDPipe) assessmentId: string,
    @Param('questionId', ParseUUIDPipe) questionId: string,
    @Session() session: UserSession,
  ) {
    await this.assessmentsService.deleteQuestion(
      assessmentId,
      questionId,
      session.user.id,
    )

    return { success: true }
  }

  @Post(':id/start')
  @RequirePermission('assessment', 'read', 'params.id')
  async start(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(startAttemptSchema))
    body: StartAttemptDto,
    @Session() session: UserSession,
    @Req() req: Request,
  ) {
    return this.attemptsService.startAttempt(id, session.user.id, {
      metadata: body.metadata,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    })
  }

  @Post(':id/submit')
  @RequirePermission('assessment', 'read', 'params.id')
  async submit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(submitAttemptSchema))
    body: SubmitAttemptDto,
    @Session() session: UserSession,
  ) {
    return this.attemptsService.submitCurrentAttempt(id, session.user.id, body)
  }

  @Get(':id/attempts')
  @RequirePermission('assessment', 'read', 'params.id')
  async attempts(@Param('id', ParseUUIDPipe) id: string) {
    return this.attemptsService.listAttempts(id)
  }

  @Get(':assessmentId/attempts/:attemptId')
  @RequirePermission('assessment', 'read', 'params.assessmentId')
  async attemptById(
    @Param('assessmentId', ParseUUIDPipe) assessmentId: string,
    @Param('attemptId', ParseUUIDPipe) attemptId: string,
  ) {
    return this.attemptsService.getAttempt(assessmentId, attemptId)
  }

  @Post(':assessmentId/attempts/:attemptId/grade')
  @RequirePermission('assessment', 'grade', 'params.assessmentId')
  async grade(
    @Param('assessmentId', ParseUUIDPipe) assessmentId: string,
    @Param('attemptId', ParseUUIDPipe) attemptId: string,
    @Body(new ZodValidationPipe(gradeAttemptSchema))
    body: GradeAttemptDto,
    @Session() session: UserSession,
  ) {
    return this.attemptsService.gradeAttempt(
      assessmentId,
      attemptId,
      session.user.id,
      body,
    )
  }
}
