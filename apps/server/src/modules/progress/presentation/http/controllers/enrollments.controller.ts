import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common'
import { Session, type UserSession } from '@thallesp/nestjs-better-auth'
import { RequirePermission } from '@/modules/auth/presentation/http/decorators/require-permission.decorator'
import { PermissionsGuard } from '@/modules/auth/presentation/http/guards/permissions.guard'
import { EnrollmentService } from '@/modules/progress/application/services/enrollment.service'
import { ZodValidationPipe } from '@/shared/http/pipes/zod-validation.pipe'
import {
  type CreateEnrollmentDto,
  createEnrollmentSchema,
} from '../dto/progress.schemas'

@Controller('api/enrollments')
@UseGuards(PermissionsGuard)
export class EnrollmentsController {
  constructor(private readonly enrollmentService: EnrollmentService) {}

  @Post()
  @RequirePermission('enrollment', 'create', 'body.courseId')
  async create(
    @Body(new ZodValidationPipe(createEnrollmentSchema))
    body: CreateEnrollmentDto,
    @Session() session: UserSession,
  ) {
    return this.enrollmentService.enroll(session.user.id, body)
  }

  @Get('my-courses')
  @RequirePermission('enrollment', 'read')
  async myCourses(@Session() session: UserSession) {
    return this.enrollmentService.listMyCourses(session.user.id)
  }

  @Get(':id')
  @RequirePermission('enrollment', 'read', 'params.id')
  async findById(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() session: UserSession,
  ) {
    return this.enrollmentService.getEnrollmentById(session.user.id, id)
  }

  @Delete(':id')
  @RequirePermission('enrollment', 'cancel', 'params.id')
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() session: UserSession,
  ) {
    await this.enrollmentService.cancelEnrollment(session.user.id, id)
    return { success: true }
  }
}
