import { Inject, Injectable } from '@nestjs/common'
import { eq } from 'drizzle-orm'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import { NotificationPreferenceDto } from '@/modules/notifications/contracts/dto/notification.dto'
import {
  INotificationPreferenceRepository,
  UpdateNotificationPreferenceInput,
} from '@/modules/notifications/domain/repositories/notification-preference-repository.abstract'
import { preferences as notificationPreferences } from '@/shared/infra/persistence/drizzle/schema'
import { DBSchema } from '@/shared/infra/persistence/drizzle/types'
import { DB_CONNECTION } from '@/shared/infra/persistence/persistence.module'
import { toRecord } from '@/shared/utils/value-transformers'

@Injectable()
export class DrizzleNotificationPreferenceRepository
  implements INotificationPreferenceRepository
{
  constructor(
    @Inject(DB_CONNECTION)
    private readonly db: PostgresJsDatabase<DBSchema>,
  ) {}

  async getByUserId(userId: string): Promise<NotificationPreferenceDto> {
    const [preference] = await this.db
      .select()
      .from(notificationPreferences)
      .where(eq(notificationPreferences.userId, userId))
      .limit(1)

    if (!preference) {
      return {
        userId,
        emailEnabled: true,
        pushEnabled: true,
        smsEnabled: false,
        preferences: {},
        updatedAt: null,
      }
    }

    return this.toPreferenceDto(preference)
  }

  async updateByUserId(
    userId: string,
    input: UpdateNotificationPreferenceInput,
  ): Promise<NotificationPreferenceDto> {
    const [updated] = await this.db
      .insert(notificationPreferences)
      .values({
        userId,
        emailEnabled: input.emailEnabled,
        pushEnabled: input.pushEnabled,
        smsEnabled: input.smsEnabled,
        preferences: input.preferences,
      })
      .onConflictDoUpdate({
        target: [notificationPreferences.userId],
        set: {
          emailEnabled: input.emailEnabled,
          pushEnabled: input.pushEnabled,
          smsEnabled: input.smsEnabled,
          preferences: input.preferences,
          updatedAt: new Date(),
        },
      })
      .returning()

    return this.toPreferenceDto(updated)
  }

  private toPreferenceDto(
    row: typeof notificationPreferences.$inferSelect,
  ): NotificationPreferenceDto {
    return {
      userId: row.userId,
      emailEnabled: row.emailEnabled ?? true,
      pushEnabled: row.pushEnabled ?? true,
      smsEnabled: row.smsEnabled ?? false,
      preferences: toRecord(row.preferences),
      updatedAt: row.updatedAt ?? null,
    }
  }
}
