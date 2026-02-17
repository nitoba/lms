import type {
  NotificationDto,
  SendEmailNotificationInput,
} from './dto/notification.dto'

export abstract class INotificationsModule {
  abstract sendEmailNotification(
    input: SendEmailNotificationInput,
  ): Promise<NotificationDto>
}
