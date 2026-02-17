export type NotificationChannel = 'email'

export type NotificationStatus = 'pending' | 'sent' | 'failed' | 'read'

export interface NotificationDto {
  id: string
  userId: string
  type: string
  channel: NotificationChannel
  title: string | null
  message: string | null
  data: Record<string, unknown>
  status: NotificationStatus
  sentAt: Date | null
  readAt: Date | null
  clickedAt: Date | null
  attempts: number
  lastError: string | null
  createdAt: Date | null
}

export interface NotificationPreferenceDto {
  userId: string
  emailEnabled: boolean
  pushEnabled: boolean
  smsEnabled: boolean
  preferences: Record<string, unknown>
  updatedAt: Date | null
}

export interface NotificationTemplateDto {
  id: string
  name: string
  description: string | null
  channel: string | null
  subject: string | null
  bodyHtml: string | null
  bodyText: string | null
  variables: unknown[]
  isActive: boolean
  createdAt: Date | null
  updatedAt: Date | null
}

export interface SendEmailNotificationInput {
  userId: string
  type: string
  title?: string
  message?: string
  templateName?: string
  data?: Record<string, unknown>
}
