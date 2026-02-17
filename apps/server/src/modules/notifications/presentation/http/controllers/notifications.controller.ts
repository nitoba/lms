import {
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common'
import { Session, type UserSession } from '@thallesp/nestjs-better-auth'
import { RequirePermission } from '@/modules/auth/presentation/http/decorators/require-permission.decorator'
import { PermissionsGuard } from '@/modules/auth/presentation/http/guards/permissions.guard'
import { NotificationsService } from '@/modules/notifications/application/services/notifications.service'
import {
  type ListNotificationsQueryDto,
  listNotificationsQuerySchema,
} from '@/modules/notifications/presentation/http/dto/notification.schemas'
import { ZodValidationPipe } from '@/shared/http/pipes/zod-validation.pipe'

@Controller('api/notifications')
@UseGuards(PermissionsGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @RequirePermission('notification', 'read')
  async list(
    @Query(new ZodValidationPipe(listNotificationsQuerySchema))
    query: ListNotificationsQueryDto,
    @Session() session: UserSession,
  ) {
    return this.notificationsService.listForUser(session.user.id, query)
  }

  @Put('mark-all-read')
  @RequirePermission('notification', 'mark_read')
  async markAllRead(@Session() session: UserSession) {
    return this.notificationsService.markAllAsRead(session.user.id)
  }

  @Get(':id')
  @RequirePermission('notification', 'read', 'params.id')
  async findById(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() session: UserSession,
  ) {
    return this.notificationsService.findForUser(session.user.id, id)
  }

  @Put(':id/read')
  @RequirePermission('notification', 'mark_read', 'params.id')
  async markRead(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() session: UserSession,
  ) {
    return this.notificationsService.markAsRead(session.user.id, id)
  }

  @Delete(':id')
  @RequirePermission('notification', 'delete', 'params.id')
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() session: UserSession,
  ) {
    await this.notificationsService.deleteForUser(session.user.id, id)
    return { success: true }
  }
}
