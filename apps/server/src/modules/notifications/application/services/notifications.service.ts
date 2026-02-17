import { Injectable, NotFoundException } from '@nestjs/common'
import {
  NotificationDto,
  SendEmailNotificationInput,
} from '@/modules/notifications/contracts/dto/notification.dto'
import { INotificationsModule } from '@/modules/notifications/contracts/i-notifications.module'
import { INotificationPreferenceRepository } from '@/modules/notifications/domain/repositories/notification-preference-repository.abstract'
import { INotificationRecipientRepository } from '@/modules/notifications/domain/repositories/notification-recipient-repository.abstract'
import {
  INotificationRepository,
  ListNotificationsInput,
} from '@/modules/notifications/domain/repositories/notification-repository.abstract'
import { INotificationTemplateRepository } from '@/modules/notifications/domain/repositories/notification-template-repository.abstract'
import { IEmailSender } from '@/modules/notifications/domain/services/email-sender.abstract'
import { toRecord } from '@/shared/utils/value-transformers'

@Injectable()
export class NotificationsService implements INotificationsModule {
  constructor(
    private readonly notificationRepository: INotificationRepository,
    private readonly preferenceRepository: INotificationPreferenceRepository,
    private readonly templateRepository: INotificationTemplateRepository,
    private readonly recipientRepository: INotificationRecipientRepository,
    private readonly emailSender: IEmailSender,
  ) {}

  async sendEmailNotification(
    input: SendEmailNotificationInput,
  ): Promise<NotificationDto> {
    const rendered = await this.renderNotificationContent(input)

    const notification = await this.notificationRepository.create({
      userId: input.userId,
      type: input.type,
      channel: 'email',
      title: rendered.subject,
      message: rendered.text,
      data: input.data,
    })

    const preferences = await this.preferenceRepository.getByUserId(
      input.userId,
    )
    const enabled = this.isEmailEnabled(preferences, input.type)

    if (!enabled) {
      return this.notificationRepository.markAsFailed(
        notification.id,
        'Email notifications disabled by user preference',
      )
    }

    const recipient = await this.recipientRepository.getByUserId(input.userId)

    if (!recipient) {
      return this.notificationRepository.markAsFailed(
        notification.id,
        'Recipient email not found',
      )
    }

    try {
      await this.emailSender.send({
        to: recipient.email,
        subject: rendered.subject,
        text: rendered.text,
        html: rendered.html,
      })

      return this.notificationRepository.markAsSent(notification.id)
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to send email'

      return this.notificationRepository.markAsFailed(notification.id, message)
    }
  }

  async listForUser(
    userId: string,
    input: Omit<ListNotificationsInput, 'userId'>,
  ): Promise<NotificationDto[]> {
    return this.notificationRepository.listByUser({
      ...input,
      userId,
    })
  }

  async findForUser(
    userId: string,
    notificationId: string,
  ): Promise<NotificationDto> {
    const notification = await this.notificationRepository.findByIdForUser(
      notificationId,
      userId,
    )

    if (!notification) {
      throw new NotFoundException('Notification not found')
    }

    return notification
  }

  async markAsRead(
    userId: string,
    notificationId: string,
  ): Promise<NotificationDto> {
    const notification = await this.notificationRepository.markAsRead(
      notificationId,
      userId,
    )

    if (!notification) {
      throw new NotFoundException('Notification not found')
    }

    return notification
  }

  async markAllAsRead(userId: string): Promise<{ updatedCount: number }> {
    const updatedCount = await this.notificationRepository.markAllAsRead(userId)

    return { updatedCount }
  }

  async deleteForUser(userId: string, notificationId: string): Promise<void> {
    await this.findForUser(userId, notificationId)
    await this.notificationRepository.deleteForUser(notificationId, userId)
  }

  private async renderNotificationContent(
    input: SendEmailNotificationInput,
  ): Promise<{
    subject: string
    text: string
    html: string
  }> {
    const data = input.data ?? {}
    const template = input.templateName
      ? await this.templateRepository.findActiveByName(input.templateName)
      : null

    const subjectSource = template?.subject ?? input.title ?? 'Notificacao LMS'
    const textSource = template?.bodyText ?? input.message ?? input.title ?? ''
    const htmlSource =
      template?.bodyHtml ?? `<p>${this.escapeHtml(textSource)}</p>`

    return {
      subject: this.renderTemplate(subjectSource, data),
      text: this.renderTemplate(textSource, data),
      html: this.renderTemplate(htmlSource, data),
    }
  }

  private renderTemplate(
    template: string,
    data: Record<string, unknown>,
  ): string {
    return template.replace(/{{\s*([\w.]+)\s*}}/g, (_, path: string) => {
      const value = this.resolvePath(data, path)

      if (value === null || value === undefined) {
        return ''
      }

      return String(value)
    })
  }

  private resolvePath(data: Record<string, unknown>, path: string): unknown {
    const parts = path.split('.')
    let current: unknown = data

    for (const part of parts) {
      const record = toRecord(current)

      if (!(part in record)) {
        return undefined
      }

      current = record[part]
    }

    return current
  }

  private isEmailEnabled(
    preferences: {
      emailEnabled: boolean
      preferences: Record<string, unknown>
    },
    type: string,
  ): boolean {
    if (!preferences.emailEnabled) {
      return false
    }

    const perType = toRecord(preferences.preferences[type])

    if (typeof perType.email === 'boolean') {
      return perType.email
    }

    return true
  }

  private escapeHtml(value: string): string {
    return value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;')
  }
}
