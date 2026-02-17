import { Module } from '@nestjs/common'
import { AuthModule } from '@/modules/auth/auth.module'
import { NotificationPreferencesService } from '@/modules/notifications/application/services/notification-preferences.service'
import { NotificationsService } from '@/modules/notifications/application/services/notifications.service'
import { NotificationsEventHandlersService } from '@/modules/notifications/application/services/notifications-event-handlers.service'
import { INotificationsModule } from '@/modules/notifications/contracts/i-notifications.module'
import { INotificationPreferenceRepository } from '@/modules/notifications/domain/repositories/notification-preference-repository.abstract'
import { INotificationRecipientRepository } from '@/modules/notifications/domain/repositories/notification-recipient-repository.abstract'
import { INotificationRepository } from '@/modules/notifications/domain/repositories/notification-repository.abstract'
import { INotificationTemplateRepository } from '@/modules/notifications/domain/repositories/notification-template-repository.abstract'
import { IEmailSender } from '@/modules/notifications/domain/services/email-sender.abstract'
import { ResendEmailSender } from '@/modules/notifications/infra/email/resend-email.sender'
import { DrizzleNotificationRepository } from '@/modules/notifications/infra/persistence/drizzle/drizzle-notification.repository'
import { DrizzleNotificationPreferenceRepository } from '@/modules/notifications/infra/persistence/drizzle/drizzle-notification-preference.repository'
import { DrizzleNotificationRecipientRepository } from '@/modules/notifications/infra/persistence/drizzle/drizzle-notification-recipient.repository'
import { DrizzleNotificationTemplateRepository } from '@/modules/notifications/infra/persistence/drizzle/drizzle-notification-template.repository'
import { NotificationPreferencesController } from '@/modules/notifications/presentation/http/controllers/notification-preferences.controller'
import { NotificationsController } from '@/modules/notifications/presentation/http/controllers/notifications.controller'

@Module({
  imports: [AuthModule],
  controllers: [NotificationsController, NotificationPreferencesController],
  providers: [
    NotificationsService,
    NotificationPreferencesService,
    NotificationsEventHandlersService,
    ResendEmailSender,
    DrizzleNotificationRepository,
    DrizzleNotificationPreferenceRepository,
    DrizzleNotificationTemplateRepository,
    DrizzleNotificationRecipientRepository,
    {
      provide: IEmailSender,
      useExisting: ResendEmailSender,
    },
    {
      provide: INotificationRepository,
      useExisting: DrizzleNotificationRepository,
    },
    {
      provide: INotificationPreferenceRepository,
      useExisting: DrizzleNotificationPreferenceRepository,
    },
    {
      provide: INotificationTemplateRepository,
      useExisting: DrizzleNotificationTemplateRepository,
    },
    {
      provide: INotificationRecipientRepository,
      useExisting: DrizzleNotificationRecipientRepository,
    },
    {
      provide: INotificationsModule,
      useExisting: NotificationsService,
    },
  ],
  exports: [
    NotificationsService,
    NotificationPreferencesService,
    INotificationRepository,
    INotificationPreferenceRepository,
    INotificationTemplateRepository,
    INotificationRecipientRepository,
    INotificationsModule,
  ],
})
export class NotificationsModule {}
