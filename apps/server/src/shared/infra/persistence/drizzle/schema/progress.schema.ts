import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  decimal,
  index,
  integer,
  jsonb,
  pgSchema,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'

export const progressSchema = pgSchema('progress')

// Tabela de matrículas
export const enrollments = progressSchema.table(
  'enrollments',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => Bun.randomUUIDv7()),
    userId: uuid('user_id').notNull(),
    courseId: uuid('course_id').notNull(),
    enrolledAt: timestamp('enrolled_at').defaultNow(),
    startedAt: timestamp('started_at'),
    completedAt: timestamp('completed_at'),
    lastAccessedAt: timestamp('last_accessed_at'),
    status: varchar('status', { length: 20 }).default('enrolled'),
    progressPercentage: decimal('progress_percentage', {
      precision: 5,
      scale: 2,
    }).default('0'),
    timeSpentSeconds: integer('time_spent_seconds').default(0),
    certificateIssued: boolean('certificate_issued').default(false),
    certificateUrl: varchar('certificate_url', { length: 500 }),
    certificateIssuedAt: timestamp('certificate_issued_at'),
    paymentStatus: varchar('payment_status', { length: 20 }),
    paymentId: uuid('payment_id'),
    amountPaid: decimal('amount_paid', { precision: 10, scale: 2 }),
    metadata: jsonb('metadata').default({}),
    createdAt: timestamp('created_at').defaultNow(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date()),
  },
  (table) => [
    index('idx_enrollments_user').on(table.userId),
    index('idx_enrollments_course').on(table.courseId),
    index('idx_enrollments_status').on(table.status),
    uniqueIndex('idx_enrollments_unique').on(table.userId, table.courseId),
    check(
      'enrollments_status_check',
      sql`${table.status} IS NULL OR ${table.status} IN ('enrolled', 'in_progress', 'completed', 'dropped', 'expired')`,
    ),
    check(
      'enrollments_progress_percentage_check',
      sql`${table.progressPercentage} >= 0 AND ${table.progressPercentage} <= 100`,
    ),
  ],
)

// Tabela de progresso por lição
export const lessonProgress = progressSchema.table(
  'lesson_progress',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => Bun.randomUUIDv7()),
    enrollmentId: uuid('enrollment_id').references(() => enrollments.id, {
      onDelete: 'cascade',
    }),
    userId: uuid('user_id').notNull(),
    lessonId: uuid('lesson_id').notNull(),
    status: varchar('status', { length: 20 }).default('not_started'),
    progressPercentage: decimal('progress_percentage', {
      precision: 5,
      scale: 2,
    }).default('0'),
    lastPositionSeconds: integer('last_position_seconds').default(0),
    timeSpentSeconds: integer('time_spent_seconds').default(0),
    attempts: integer('attempts').default(0),
    startedAt: timestamp('started_at'),
    completedAt: timestamp('completed_at'),
    metadata: jsonb('metadata').default({}),
    createdAt: timestamp('created_at').defaultNow(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date()),
  },
  (table) => [
    index('idx_lesson_progress_user').on(table.userId),
    index('idx_lesson_progress_enrollment').on(table.enrollmentId),
    uniqueIndex('idx_lesson_progress_unique').on(table.userId, table.lessonId),
    check(
      'lesson_progress_status_check',
      sql`${table.status} IS NULL OR ${table.status} IN ('not_started', 'in_progress', 'completed')`,
    ),
    check(
      'lesson_progress_progress_percentage_check',
      sql`${table.progressPercentage} >= 0 AND ${table.progressPercentage} <= 100`,
    ),
  ],
)

// Tabela de eventos de progresso
export const progressEvents = progressSchema.table(
  'progress_events',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => Bun.randomUUIDv7()),
    userId: uuid('user_id').notNull(),
    lessonId: uuid('lesson_id').notNull(),
    enrollmentId: uuid('enrollment_id').references(() => enrollments.id, {
      onDelete: 'cascade',
    }),
    eventType: varchar('event_type', { length: 50 }),
    positionSeconds: integer('position_seconds'),
    sessionId: uuid('session_id'),
    metadata: jsonb('metadata').default({}),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (table) => [
    index('idx_progress_events_user').on(table.userId, table.createdAt),
    index('idx_progress_events_lesson').on(table.lessonId, table.createdAt),
    check(
      'progress_events_event_type_check',
      sql`${table.eventType} IS NULL OR ${table.eventType} IN ('started', 'heartbeat', 'paused', 'resumed', 'completed', 'bookmarked')`,
    ),
  ],
)

// Tabela de certificados
export const certificates = progressSchema.table(
  'certificates',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => Bun.randomUUIDv7()),
    enrollmentId: uuid('enrollment_id').references(() => enrollments.id, {
      onDelete: 'cascade',
    }),
    userId: uuid('user_id').notNull(),
    courseId: uuid('course_id').notNull(),
    certificateNumber: varchar('certificate_number', { length: 50 }).notNull(),
    issuedAt: timestamp('issued_at').defaultNow(),
    pdfUrl: varchar('pdf_url', { length: 500 }),
    verificationCode: varchar('verification_code', { length: 100 }),
    metadata: jsonb('metadata').default({}),
  },
  (table) => [
    uniqueIndex('idx_certificates_user_course').on(
      table.userId,
      table.courseId,
    ),
    uniqueIndex('idx_certificates_number').on(table.certificateNumber),
    uniqueIndex('idx_certificates_verification').on(table.verificationCode),
  ],
)

export type Enrollment = typeof enrollments.$inferSelect
export type LessonProgress = typeof lessonProgress.$inferSelect
export type ProgressEvent = typeof progressEvents.$inferSelect
export type Certificate = typeof certificates.$inferSelect
