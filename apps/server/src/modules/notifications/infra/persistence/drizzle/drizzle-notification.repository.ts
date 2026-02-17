import { Inject, Injectable } from '@nestjs/common'
import { and, desc, eq, sql } from 'drizzle-orm'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import { NotificationDto } from '@/modules/notifications/contracts/dto/notification.dto'
import {
  CreateNotificationInput,
  INotificationRepository,
  ListNotificationsInput,
} from '@/modules/notifications/domain/repositories/notification-repository.abstract'
import { notifications as notificationsTable } from '@/shared/infra/persistence/drizzle/schema'
import { DBSchema } from '@/shared/infra/persistence/drizzle/types'
import { DB_CONNECTION } from '@/shared/infra/persistence/persistence.module'
import { toRecord } from '@/shared/utils/value-transformers'

@Injectable()
export class DrizzleNotificationRepository implements INotificationRepository {
  constructor(
    @Inject(DB_CONNECTION)
    private readonly db: PostgresJsDatabase<DBSchema>,
  ) {}

  async create(input: CreateNotificationInput): Promise<NotificationDto> {
    const [created] = await this.db
      .insert(notificationsTable)
      .values({
        userId: input.userId,
        type: input.type,
        channel: input.channel,
        title: input.title,
        message: input.message,
        data: input.data ?? {},
        status: 'pending',
      })
      .returning()

    return this.toNotificationDto(created)
  }

  async listByUser(input: ListNotificationsInput): Promise<NotificationDto[]> {
    const page = Math.max(1, input.page ?? 1)
    const limit = Math.min(100, Math.max(1, input.limit ?? 20))

    let whereClause = eq(notificationsTable.userId, input.userId)

    if (input.status) {
      whereClause = and(
        whereClause,
        eq(notificationsTable.status, input.status),
      )!
    }

    if (input.type) {
      whereClause = and(whereClause, eq(notificationsTable.type, input.type))!
    }

    const rows = await this.db
      .select()
      .from(notificationsTable)
      .where(whereClause)
      .orderBy(desc(notificationsTable.createdAt))
      .limit(limit)
      .offset((page - 1) * limit)

    return rows.map((row) => this.toNotificationDto(row))
  }

  async findByIdForUser(
    notificationId: string,
    userId: string,
  ): Promise<NotificationDto | null> {
    const [notification] = await this.db
      .select()
      .from(notificationsTable)
      .where(
        and(
          eq(notificationsTable.id, notificationId),
          eq(notificationsTable.userId, userId),
        ),
      )
      .limit(1)

    if (!notification) {
      return null
    }

    return this.toNotificationDto(notification)
  }

  async markAsSent(notificationId: string): Promise<NotificationDto> {
    const [updated] = await this.db
      .update(notificationsTable)
      .set({
        status: 'sent',
        sentAt: new Date(),
        attempts: sql`COALESCE(${notificationsTable.attempts}, 0) + 1`,
        lastError: null,
      })
      .where(eq(notificationsTable.id, notificationId))
      .returning()

    return this.toNotificationDto(updated)
  }

  async markAsFailed(
    notificationId: string,
    errorMessage: string,
  ): Promise<NotificationDto> {
    const [updated] = await this.db
      .update(notificationsTable)
      .set({
        status: 'failed',
        attempts: sql`COALESCE(${notificationsTable.attempts}, 0) + 1`,
        lastError: errorMessage,
      })
      .where(eq(notificationsTable.id, notificationId))
      .returning()

    return this.toNotificationDto(updated)
  }

  async markAsRead(
    notificationId: string,
    userId: string,
  ): Promise<NotificationDto | null> {
    const [updated] = await this.db
      .update(notificationsTable)
      .set({
        status: 'read',
        readAt: new Date(),
      })
      .where(
        and(
          eq(notificationsTable.id, notificationId),
          eq(notificationsTable.userId, userId),
        ),
      )
      .returning()

    if (!updated) {
      return null
    }

    return this.toNotificationDto(updated)
  }

  async markAllAsRead(userId: string): Promise<number> {
    const rows = await this.db
      .update(notificationsTable)
      .set({
        status: 'read',
        readAt: new Date(),
      })
      .where(
        and(
          eq(notificationsTable.userId, userId),
          eq(notificationsTable.status, 'sent'),
        ),
      )
      .returning({
        id: notificationsTable.id,
      })

    return rows.length
  }

  async deleteForUser(notificationId: string, userId: string): Promise<void> {
    await this.db
      .delete(notificationsTable)
      .where(
        and(
          eq(notificationsTable.id, notificationId),
          eq(notificationsTable.userId, userId),
        ),
      )
  }

  private toNotificationDto(
    row: typeof notificationsTable.$inferSelect,
  ): NotificationDto {
    return {
      id: row.id,
      userId: row.userId,
      type: row.type,
      channel: row.channel as NotificationDto['channel'],
      title: row.title ?? null,
      message: row.message ?? null,
      data: toRecord(row.data),
      status: row.status as NotificationDto['status'],
      sentAt: row.sentAt ?? null,
      readAt: row.readAt ?? null,
      clickedAt: row.clickedAt ?? null,
      attempts: row.attempts ?? 0,
      lastError: row.lastError ?? null,
      createdAt: row.createdAt ?? null,
    }
  }
}
