import { NotificationPreferenceDto } from '@/modules/notifications/contracts/dto/notification.dto'

export type UpdateNotificationPreferenceInput = {
  emailEnabled?: boolean
  pushEnabled?: boolean
  smsEnabled?: boolean
  preferences?: Record<string, unknown>
}

export abstract class INotificationPreferenceRepository {
  abstract getByUserId(userId: string): Promise<NotificationPreferenceDto>
  abstract updateByUserId(
    userId: string,
    input: UpdateNotificationPreferenceInput,
  ): Promise<NotificationPreferenceDto>
}
