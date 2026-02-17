import { NotificationTemplateDto } from '@/modules/notifications/contracts/dto/notification.dto'

export abstract class INotificationTemplateRepository {
  abstract findActiveByName(
    templateName: string,
  ): Promise<NotificationTemplateDto | null>
}
