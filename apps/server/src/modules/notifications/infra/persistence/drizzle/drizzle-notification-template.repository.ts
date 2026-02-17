import { Inject, Injectable } from '@nestjs/common'
import { and, eq } from 'drizzle-orm'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import { NotificationTemplateDto } from '@/modules/notifications/contracts/dto/notification.dto'
import { INotificationTemplateRepository } from '@/modules/notifications/domain/repositories/notification-template-repository.abstract'
import { templates } from '@/shared/infra/persistence/drizzle/schema'
import { DBSchema } from '@/shared/infra/persistence/drizzle/types'
import { DB_CONNECTION } from '@/shared/infra/persistence/persistence.module'

@Injectable()
export class DrizzleNotificationTemplateRepository
  implements INotificationTemplateRepository
{
  constructor(
    @Inject(DB_CONNECTION)
    private readonly db: PostgresJsDatabase<DBSchema>,
  ) {}

  async findActiveByName(
    templateName: string,
  ): Promise<NotificationTemplateDto | null> {
    const [template] = await this.db
      .select()
      .from(templates)
      .where(
        and(eq(templates.name, templateName), eq(templates.isActive, true)),
      )
      .limit(1)

    if (!template) {
      return null
    }

    return {
      id: template.id,
      name: template.name,
      description: template.description ?? null,
      channel: template.channel ?? null,
      subject: template.subject ?? null,
      bodyHtml: template.bodyHtml ?? null,
      bodyText: template.bodyText ?? null,
      variables: Array.isArray(template.variables) ? template.variables : [],
      isActive: template.isActive ?? true,
      createdAt: template.createdAt ?? null,
      updatedAt: template.updatedAt ?? null,
    }
  }
}
