import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  decimal,
  index,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'

export const coursesSchema = pgSchema('courses')

// Tabela de categorias
export const categories = coursesSchema.table('categories', {
  id: uuid('id')
    .primaryKey()
    .$defaultFn(() => Bun.randomUUIDv7()),
  name: varchar('name', { length: 100 }).notNull(),
  slug: varchar('slug', { length: 100 }).notNull().unique(),
  parentId: uuid('parent_id'),
  description: text('description'),
  icon: varchar('icon', { length: 50 }),
  orderIndex: integer('order_index').default(0),
  createdAt: timestamp('created_at').defaultNow(),
})

// Tabela de cursos
export const courses = coursesSchema.table(
  'courses',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => Bun.randomUUIDv7()),
    instructorId: uuid('instructor_id').notNull(),
    categoryId: uuid('category_id').references(() => categories.id),
    title: varchar('title', { length: 255 }).notNull(),
    slug: varchar('slug', { length: 255 }).notNull().unique(),
    shortDescription: text('short_description'),
    description: text('description'),
    thumbnailUrl: varchar('thumbnail_url', { length: 500 }),
    previewVideoUrl: varchar('preview_video_url', { length: 500 }),
    level: varchar('level', { length: 20 }),
    language: varchar('language', { length: 10 }).default('pt-BR'),
    price: decimal('price', { precision: 10, scale: 2 }).default('0'),
    currency: varchar('currency', { length: 3 }).default('BRL'),
    discountPrice: decimal('discount_price', { precision: 10, scale: 2 }),
    status: varchar('status', { length: 20 }).default('draft'),
    isPublished: boolean('is_published').default(false),
    publishedAt: timestamp('published_at'),
    durationMinutes: integer('duration_minutes'),
    totalLessons: integer('total_lessons').default(0),
    rating: decimal('rating', { precision: 3, scale: 2 }).default('0'),
    totalReviews: integer('total_reviews').default(0),
    totalEnrollments: integer('total_enrollments').default(0),
    maxStudents: integer('max_students'),
    metadata: jsonb('metadata').default({}),
    createdAt: timestamp('created_at').defaultNow(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date()),
  },
  (table) => [
    index('idx_courses_instructor').on(table.instructorId),
    index('idx_courses_category').on(table.categoryId),
    index('idx_courses_published').on(table.isPublished, table.publishedAt),
    index('idx_courses_slug').on(table.slug),
    check(
      'courses_level_check',
      sql`${table.level} IS NULL OR ${table.level} IN ('beginner', 'intermediate', 'advanced')`,
    ),
    check(
      'courses_status_check',
      sql`${table.status} IS NULL OR ${table.status} IN ('draft', 'published', 'archived')`,
    ),
  ],
)

// Tabela de módulos
export const modules = coursesSchema.table(
  'modules',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => Bun.randomUUIDv7()),
    courseId: uuid('course_id')
      .references(() => courses.id, {
        onDelete: 'cascade',
      })
      .notNull(),
    title: varchar('title', { length: 255 }).notNull(),
    description: text('description'),
    orderIndex: integer('order_index').notNull(),
    durationMinutes: integer('duration_minutes'),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (table) => [index('idx_modules_course').on(table.courseId, table.orderIndex)],
)

// Tabela de lições
export const lessons = coursesSchema.table(
  'lessons',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => Bun.randomUUIDv7()),
    moduleId: uuid('module_id')
      .references(() => modules.id, {
        onDelete: 'cascade',
      })
      .notNull(),
    title: varchar('title', { length: 255 }).notNull(),
    description: text('description'),
    contentType: varchar('content_type', { length: 50 }),
    contentUrl: varchar('content_url', { length: 500 }),
    durationMinutes: integer('duration_minutes'),
    orderIndex: integer('order_index').notNull(),
    isPreview: boolean('is_preview').default(false),
    metadata: jsonb('metadata').default({}),
    createdAt: timestamp('created_at').defaultNow(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date()),
  },
  (table) => [index('idx_lessons_module').on(table.moduleId, table.orderIndex)],
)

// Tabela de tags
export const tags = coursesSchema.table(
  'tags',
  {
    courseId: uuid('course_id')
      .references(() => courses.id, { onDelete: 'cascade' })
      .notNull(),
    tag: varchar('tag', { length: 50 }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.courseId, table.tag] })],
)

// Tabela de pré-requisitos
export const prerequisites = coursesSchema.table(
  'prerequisites',
  {
    courseId: uuid('course_id')
      .references(() => courses.id, { onDelete: 'cascade' })
      .notNull(),
    prerequisiteCourseId: uuid('prerequisite_course_id')
      .references(() => courses.id, { onDelete: 'cascade' })
      .notNull(),
    isRequired: boolean('is_required').default(true),
  },
  (table) => [
    primaryKey({ columns: [table.courseId, table.prerequisiteCourseId] }),
    check(
      'prerequisites_different_course_check',
      sql`${table.courseId} != ${table.prerequisiteCourseId}`,
    ),
  ],
)

// Tabela de reviews
export const reviews = coursesSchema.table(
  'reviews',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => Bun.randomUUIDv7()),
    courseId: uuid('course_id')
      .references(() => courses.id, { onDelete: 'cascade' })
      .notNull(),
    userId: uuid('user_id').notNull(),
    rating: integer('rating').notNull(),
    comment: text('comment'),
    createdAt: timestamp('created_at').defaultNow(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date()),
  },
  (table) => [
    index('idx_reviews_course').on(table.courseId),
    uniqueIndex('idx_reviews_course_user').on(table.courseId, table.userId),
    check(
      'reviews_rating_check',
      sql`${table.rating} >= 1 AND ${table.rating} <= 5`,
    ),
  ],
)

export type Category = typeof categories.$inferSelect
export type Course = typeof courses.$inferSelect
export type CourseModule = typeof modules.$inferSelect
export type Module = CourseModule
export type Lesson = typeof lessons.$inferSelect
export type Tag = typeof tags.$inferSelect
export type Prerequisite = typeof prerequisites.$inferSelect
export type Review = typeof reviews.$inferSelect
