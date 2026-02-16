import { Inject, Injectable } from '@nestjs/common'
import { and, asc, desc, eq, getTableColumns, sql } from 'drizzle-orm'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import {
  CategoryDto,
  CourseDto,
} from '@/modules/courses/contracts/dto/course.dto'
import {
  CreateCourseInput,
  ICourseRepository,
  ListCoursesInput,
  SearchCoursesInput,
  UpdateCourseInput,
} from '@/modules/courses/domain/repositories/course-repository.interface'
import { categories, courses } from '@/shared/infra/persistence/drizzle/schema'
import { DBSchema } from '@/shared/infra/persistence/drizzle/types'
import { DB_CONNECTION } from '@/shared/infra/persistence/persistence.module'

@Injectable()
export class DrizzleCourseRepository implements ICourseRepository {
  constructor(
    @Inject(DB_CONNECTION)
    private readonly db: PostgresJsDatabase<DBSchema>,
  ) {}

  async listPublished(input: ListCoursesInput): Promise<CourseDto[]> {
    const { page, limit } = this.normalizePagination(input)

    let whereClause = eq(courses.isPublished, true)

    if (input.categoryId) {
      whereClause = and(whereClause, eq(courses.categoryId, input.categoryId))!
    }

    if (input.level) {
      whereClause = and(whereClause, eq(courses.level, input.level))!
    }

    if (typeof input.minRating === 'number') {
      whereClause = and(
        whereClause,
        sql`${courses.rating} >= ${input.minRating}`,
      )!
    }

    const rows = await this.db
      .select()
      .from(courses)
      .where(whereClause)
      .orderBy(desc(courses.rating), desc(courses.createdAt))
      .limit(limit)
      .offset((page - 1) * limit)

    return rows.map((row) => this.toCourseDto(row))
  }

  async searchPublished(input: SearchCoursesInput): Promise<CourseDto[]> {
    const { page, limit } = this.normalizePagination(input)

    const searchVector = sql`
      to_tsvector(
        'portuguese',
        coalesce(${courses.title}, '') || ' ' ||
        coalesce(${courses.shortDescription}, '') || ' ' ||
        coalesce(${courses.description}, '')
      )
    `

    const tsQuery = sql`websearch_to_tsquery('portuguese', ${input.searchTerm})`

    let whereClause = and(
      eq(courses.isPublished, true),
      sql`${searchVector} @@ ${tsQuery}`,
    )!

    if (input.categoryId) {
      whereClause = and(whereClause, eq(courses.categoryId, input.categoryId))!
    }

    if (input.level) {
      whereClause = and(whereClause, eq(courses.level, input.level))!
    }

    if (typeof input.minRating === 'number') {
      whereClause = and(
        whereClause,
        sql`${courses.rating} >= ${input.minRating}`,
      )!
    }

    const relevance = sql<number>`ts_rank(${searchVector}, ${tsQuery})`

    const rows = await this.db
      .select({
        ...getTableColumns(courses),
        relevance: relevance.as('relevance'),
      })
      .from(courses)
      .where(whereClause)
      .orderBy(
        desc(sql`relevance`),
        desc(courses.rating),
        desc(courses.createdAt),
      )
      .limit(limit)
      .offset((page - 1) * limit)

    return rows.map(({ relevance: _, ...course }) => this.toCourseDto(course))
  }

  async findById(courseId: string): Promise<CourseDto | null> {
    const [course] = await this.db
      .select()
      .from(courses)
      .where(eq(courses.id, courseId))
      .limit(1)

    if (!course) {
      return null
    }

    return this.toCourseDto(course)
  }

  async createCourse(input: CreateCourseInput): Promise<CourseDto> {
    const slug = await this.buildUniqueSlug(
      input.slug ?? this.slugify(input.title),
    )

    const [created] = await this.db
      .insert(courses)
      .values({
        instructorId: input.instructorId,
        categoryId: input.categoryId,
        title: input.title,
        slug,
        shortDescription: input.shortDescription,
        description: input.description,
        thumbnailUrl: input.thumbnailUrl,
        previewVideoUrl: input.previewVideoUrl,
        level: input.level,
        language: input.language,
        price: this.toDecimalString(input.price),
        currency: input.currency,
        discountPrice: this.toDecimalString(input.discountPrice),
        durationMinutes: input.durationMinutes,
        maxStudents: input.maxStudents,
        metadata: input.metadata ?? {},
      })
      .returning()

    return this.toCourseDto(created)
  }

  async updateCourse(
    courseId: string,
    input: UpdateCourseInput,
  ): Promise<CourseDto> {
    let slug = input.slug

    if (!slug && input.title) {
      slug = this.slugify(input.title)
    }

    if (slug) {
      slug = await this.buildUniqueSlug(slug, courseId)
    }

    const [updated] = await this.db
      .update(courses)
      .set({
        categoryId: input.categoryId,
        title: input.title,
        slug,
        shortDescription: input.shortDescription,
        description: input.description,
        thumbnailUrl: input.thumbnailUrl,
        previewVideoUrl: input.previewVideoUrl,
        level: input.level,
        language: input.language,
        price: this.toDecimalString(input.price),
        currency: input.currency,
        discountPrice: this.toDecimalString(input.discountPrice),
        durationMinutes: input.durationMinutes,
        maxStudents: input.maxStudents,
        metadata: input.metadata,
        updatedAt: new Date(),
      })
      .where(eq(courses.id, courseId))
      .returning()

    return this.toCourseDto(updated)
  }

  async deleteCourse(courseId: string): Promise<void> {
    await this.db.delete(courses).where(eq(courses.id, courseId))
  }

  async setPublishedState(
    courseId: string,
    published: boolean,
  ): Promise<CourseDto> {
    const [updated] = await this.db
      .update(courses)
      .set({
        isPublished: published,
        status: published ? 'published' : 'draft',
        publishedAt: published ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(courses.id, courseId))
      .returning()

    return this.toCourseDto(updated)
  }

  async listCategories(): Promise<CategoryDto[]> {
    const rows = await this.db
      .select()
      .from(categories)
      .orderBy(asc(categories.orderIndex), asc(categories.name))

    return rows.map((row) => this.toCategoryDto(row))
  }

  private async buildUniqueSlug(
    rawSlug: string,
    currentCourseId?: string,
  ): Promise<string> {
    const baseSlug = this.slugify(rawSlug)

    let slug = baseSlug
    let suffix = 1

    while (await this.slugExists(slug, currentCourseId)) {
      slug = `${baseSlug}-${suffix}`
      suffix += 1
    }

    return slug
  }

  private async slugExists(
    slug: string,
    currentCourseId?: string,
  ): Promise<boolean> {
    let whereClause = eq(courses.slug, slug)

    if (currentCourseId) {
      whereClause = and(whereClause, sql`${courses.id} != ${currentCourseId}`)!
    }

    const [existing] = await this.db
      .select({ id: courses.id })
      .from(courses)
      .where(whereClause)
      .limit(1)

    return Boolean(existing)
  }

  private normalizePagination(input: { page?: number; limit?: number }): {
    page: number
    limit: number
  } {
    const page = Math.max(1, input.page ?? 1)
    const limit = Math.min(100, Math.max(1, input.limit ?? 20))

    return { page, limit }
  }

  private slugify(value: string): string {
    const normalized = value
      .normalize('NFKD')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .toLowerCase()
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '')

    if (!normalized) {
      return `curso-${Date.now()}`
    }

    return normalized
  }

  private toCourseDto(row: typeof courses.$inferSelect): CourseDto {
    return {
      id: row.id,
      instructorId: row.instructorId,
      categoryId: row.categoryId ?? null,
      title: row.title,
      slug: row.slug,
      shortDescription: row.shortDescription ?? null,
      description: row.description ?? null,
      thumbnailUrl: row.thumbnailUrl ?? null,
      previewVideoUrl: row.previewVideoUrl ?? null,
      level: (row.level as CourseDto['level']) ?? null,
      language: row.language ?? null,
      price: this.toNumber(row.price),
      currency: row.currency ?? null,
      discountPrice:
        row.discountPrice === null ? null : this.toNumber(row.discountPrice),
      status: (row.status as CourseDto['status']) ?? null,
      isPublished: row.isPublished ?? false,
      publishedAt: row.publishedAt ?? null,
      durationMinutes: row.durationMinutes ?? null,
      totalLessons: row.totalLessons ?? 0,
      rating: this.toNumber(row.rating),
      totalReviews: row.totalReviews ?? 0,
      totalEnrollments: row.totalEnrollments ?? 0,
      maxStudents: row.maxStudents ?? null,
      metadata: this.toRecord(row.metadata),
      createdAt: row.createdAt ?? null,
      updatedAt: row.updatedAt ?? null,
    }
  }

  private toCategoryDto(row: typeof categories.$inferSelect): CategoryDto {
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      parentId: row.parentId ?? null,
      description: row.description ?? null,
      icon: row.icon ?? null,
      orderIndex: row.orderIndex ?? 0,
      createdAt: row.createdAt ?? null,
    }
  }

  private toRecord(value: unknown): Record<string, unknown> {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return {}
    }

    return value as Record<string, unknown>
  }

  private toDecimalString(value?: number): string | undefined {
    if (typeof value !== 'number' || Number.isNaN(value)) {
      return undefined
    }

    return value.toFixed(2)
  }

  private toNumber(value: unknown): number {
    const normalized = Number(value ?? 0)

    if (Number.isNaN(normalized)) {
      return 0
    }

    return normalized
  }
}
