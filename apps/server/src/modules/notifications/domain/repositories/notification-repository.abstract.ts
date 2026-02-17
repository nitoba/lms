import { NotificationDto } from '@/modules/notifications/contracts/dto/notification.dto'

export type ListNotificationsInput = {
  userId: string
  status?: NotificationDto['status']
  type?: string
  page?: number
  limit?: number
}

export type CreateNotificationInput = {
  userId: string
  type: string
  channel: NotificationDto['channel']
  title?: string
  message?: string
  data?: Record<string, unknown>
}

export abstract class INotificationRepository {
  abstract create(input: CreateNotificationInput): Promise<NotificationDto>
  abstract listByUser(input: ListNotificationsInput): Promise<NotificationDto[]>
  abstract findByIdForUser(
    notificationId: string,
    userId: string,
  ): Promise<NotificationDto | null>
  abstract markAsSent(notificationId: string): Promise<NotificationDto>
  abstract markAsFailed(
    notificationId: string,
    errorMessage: string,
  ): Promise<NotificationDto>
  abstract markAsRead(
    notificationId: string,
    userId: string,
  ): Promise<NotificationDto | null>
  abstract markAllAsRead(userId: string): Promise<number>
  abstract deleteForUser(notificationId: string, userId: string): Promise<void>
}
