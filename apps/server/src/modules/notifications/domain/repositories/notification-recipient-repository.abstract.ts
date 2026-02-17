export type NotificationRecipient = {
  userId: string
  email: string
  name: string | null
}

export abstract class INotificationRecipientRepository {
  abstract getByUserId(userId: string): Promise<NotificationRecipient | null>
}
