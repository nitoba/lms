import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common'
import { Session, type UserSession } from '@thallesp/nestjs-better-auth'
import { RequirePermission } from '@/modules/auth/presentation/http/decorators/require-permission.decorator'
import { PermissionsGuard } from '@/modules/auth/presentation/http/guards/permissions.guard'
import { NotificationPreferencesService } from '@/modules/notifications/application/services/notification-preferences.service'
import {
  type UpdateNotificationPreferencesDto,
  updateNotificationPreferencesSchema,
} from '@/modules/notifications/presentation/http/dto/notification.schemas'
import { ZodValidationPipe } from '@/shared/http/pipes/zod-validation.pipe'

@Controller('api/notifications/preferences')
@UseGuards(PermissionsGuard)
export class NotificationPreferencesController {
  constructor(
    private readonly preferencesService: NotificationPreferencesService,
  ) {}

  @Get()
  @RequirePermission('notification', 'read')
  async get(@Session() session: UserSession) {
    return this.preferencesService.getForUser(session.user.id)
  }

  @Put()
  @RequirePermission('notification', 'update_preferences')
  async update(
    @Body(new ZodValidationPipe(updateNotificationPreferencesSchema))
    body: UpdateNotificationPreferencesDto,
    @Session() session: UserSession,
  ) {
    return this.preferencesService.updateForUser(session.user.id, body)
  }
}
