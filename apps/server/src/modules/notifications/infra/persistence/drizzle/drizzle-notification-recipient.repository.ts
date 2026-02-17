import { Inject, Injectable } from '@nestjs/common'
import { eq } from 'drizzle-orm'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import {
  INotificationRecipientRepository,
  NotificationRecipient,
} from '@/modules/notifications/domain/repositories/notification-recipient-repository.abstract'
import { users } from '@/shared/infra/persistence/drizzle/schema'
import { DBSchema } from '@/shared/infra/persistence/drizzle/types'
import { DB_CONNECTION } from '@/shared/infra/persistence/persistence.module'

@Injectable()
export class DrizzleNotificationRecipientRepository
  implements INotificationRecipientRepository
{
  constructor(
    @Inject(DB_CONNECTION)
    private readonly db: PostgresJsDatabase<DBSchema>,
  ) {}

  async getByUserId(userId: string): Promise<NotificationRecipient | null> {
    const [user] = await this.db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1)

    if (!user) {
      return null
    }

    return {
      userId: user.id,
      email: user.email,
      name: user.name,
    }
  }
}
