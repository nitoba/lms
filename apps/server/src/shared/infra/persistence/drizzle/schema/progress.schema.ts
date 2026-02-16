import {
  boolean,
  decimal,
  index,
  integer,
  jsonb,
  pgSchema,
  timestamp,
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
    updatedAt: timestamp('updated_at').defaultNow(),
  },
  (table) => [
    index('idx_enrollments_user').on(table.userId),
    index('idx_enrollments_course').on(table.courseId),
    index('idx_enrollments_status').on(table.status),
    index('idx_enrollments_unique').on(table.userId, table.courseId),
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
    updatedAt: timestamp('updated_at').defaultNow(),
  },
  (table) => [
    index('idx_lesson_progress_user').on(table.userId),
    index('idx_lesson_progress_enrollment').on(table.enrollmentId),
    index('idx_lesson_progress_unique').on(table.userId, table.lessonId),
  ],
)

export type Enrollment = typeof enrollments.$inferSelect
export type LessonProgress = typeof lessonProgress.$inferSelect
