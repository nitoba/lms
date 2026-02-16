import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgSchema,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'

export const notificationsSchema = pgSchema('notifications')

// Tabela de notificações
export const notifications = notificationsSchema.table(
  'notifications',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => Bun.randomUUIDv7()),
    userId: uuid('user_id').notNull(),

    type: varchar('type', { length: 50 }).notNull(),
    // course_published, enrollment_confirmation, lesson_completed,
    // certificate_issued, assignment_graded, new_message, etc.

    channel: varchar('channel', { length: 20 }).notNull(),
    // email, push, in_app, sms

    title: varchar('title', { length: 255 }),
    message: text('message'),

    // Dados adicionais
    data: jsonb('data').default({}),

    // Status
    status: varchar('status', { length: 20 }).default('pending'),
    // pending, sent, failed, read

    sentAt: timestamp('sent_at'),
    readAt: timestamp('read_at'),
    clickedAt: timestamp('clicked_at'),

    // Retry
    attempts: integer('attempts').default(0),
    lastError: text('last_error'),

    createdAt: timestamp('created_at').defaultNow(),
  },
  (table) => [
    index('idx_notifications_user').on(table.userId, table.createdAt),
    index('idx_notifications_status').on(table.status),
    index('idx_notifications_type').on(table.type),
    check(
      'channel_check',
      sql`${table.channel} IN ('email', 'push', 'in_app', 'sms')`,
    ),
    check(
      'status_check',
      sql`${table.status} IN ('pending', 'sent', 'failed', 'read')`,
    ),
  ],
)

// Tabela de templates de notificação
export const templates = notificationsSchema.table(
  'templates',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => Bun.randomUUIDv7()),
    name: varchar('name', { length: 100 }).notNull().unique(),
    description: text('description'),

    channel: varchar('channel', { length: 20 }),

    // Email específico
    subject: varchar('subject', { length: 255 }),
    bodyHtml: text('body_html'),
    bodyText: text('body_text'),

    // Push específico
    pushTitle: varchar('push_title', { length: 100 }),
    pushBody: varchar('push_body', { length: 255 }),

    // Variáveis disponíveis
    variables: jsonb('variables').default([]),
    // Exemplo: ["user_name", "course_title", "certificate_url"]

    isActive: boolean('is_active').default(true),

    createdAt: timestamp('created_at').defaultNow(),
    updatedAt: timestamp('updated_at').defaultNow(),
  },
  (table) => [
    index('idx_templates_name').on(table.name),
    index('idx_templates_active').on(table.isActive),
    check(
      'channel_check',
      sql`${table.channel} IN ('email', 'push', 'in_app', 'sms')`,
    ),
  ],
)

// Tabela de preferências de notificação
export const preferences = notificationsSchema.table('preferences', {
  userId: uuid('user_id').primaryKey(),

  emailEnabled: boolean('email_enabled').default(true),
  pushEnabled: boolean('push_enabled').default(true),
  smsEnabled: boolean('sms_enabled').default(false),

  // Preferências por tipo
  preferences: jsonb('preferences').default({}),
  // Exemplo:
  // {
  //   "course_updates": { "email": true, "push": false },
  //   "new_assignments": { "email": true, "push": true }
  // }

  updatedAt: timestamp('updated_at').defaultNow(),
})

// Tabela de notificações agendadas
export const scheduled = notificationsSchema.table(
  'scheduled',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => Bun.randomUUIDv7()),
    userId: uuid('user_id').notNull(),

    notificationType: varchar('notification_type', { length: 50 }),
    scheduledFor: timestamp('scheduled_for').notNull(),

    templateId: uuid('template_id').references(() => templates.id),
    data: jsonb('data').default({}),

    status: varchar('status', { length: 20 }).default('pending'),
    // pending, sent, cancelled

    createdAt: timestamp('created_at').defaultNow(),
  },
  (table) => [
    index('idx_scheduled_time')
      .on(table.scheduledFor)
      .where(sql`${table.status} = 'pending'`),
    index('idx_scheduled_user').on(table.userId),
    check(
      'status_check',
      sql`${table.status} IN ('pending', 'sent', 'cancelled')`,
    ),
  ],
)

// Tabela de filas de notificação (para processamento em lote)
export const notificationQueue = notificationsSchema.table(
  'notification_queue',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => Bun.randomUUIDv7()),

    batchId: uuid('batch_id'),
    priority: integer('priority').default(0), // 0 = normal, 1 = high, 2 = urgent

    userId: uuid('user_id').notNull(),
    channel: varchar('channel', { length: 20 }).notNull(),

    templateId: uuid('template_id').references(() => templates.id),
    data: jsonb('data').default({}),

    status: varchar('status', { length: 20 }).default('queued'),
    // queued, processing, completed, failed

    attempts: integer('attempts').default(0),
    maxAttempts: integer('max_attempts').default(3),

    nextRetryAt: timestamp('next_retry_at'),
    processedAt: timestamp('processed_at'),

    error: text('error'),

    createdAt: timestamp('created_at').defaultNow(),
  },
  (table) => [
    index('idx_queue_status').on(table.status),
    index('idx_queue_priority').on(table.priority, table.createdAt),
    index('idx_queue_retry')
      .on(table.nextRetryAt)
      .where(
        sql`${table.status} = 'queued' AND ${table.nextRetryAt} IS NOT NULL`,
      ),
  ],
)

// Tipos TypeScript inferidos
export type Notification = typeof notifications.$inferSelect
export type NewNotification = typeof notifications.$inferInsert
export type Template = typeof templates.$inferSelect
export type NewTemplate = typeof templates.$inferInsert
export type Preference = typeof preferences.$inferSelect
export type ScheduledNotification = typeof scheduled.$inferSelect
export type NotificationQueue = typeof notificationQueue.$inferSelect
export type NewNotificationQueue = typeof notificationQueue.$inferInsert
