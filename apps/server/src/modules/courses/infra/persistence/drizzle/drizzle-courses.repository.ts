import { Inject, Injectable } from '@nestjs/common'
import { and, asc, count, desc, eq, getTableColumns, sql } from 'drizzle-orm'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import {
  CategoryDto,
  CourseDetailsDto,
  CourseDto,
  CourseModuleDto,
  LessonDto,
  ReviewDto,
} from '@/modules/courses/contracts/dto/course.dto'
import {
  CreateCourseInput,
  CreateCourseModuleInput,
  CreateLessonInput,
  ICourseRepository,
  ListCoursesInput,
  SearchCoursesInput,
  UpdateCourseInput,
  UpdateCourseModuleInput,
  UpdateLessonInput,
  UpsertReviewInput,
} from '@/modules/courses/domain/repositories/course-repository.interface'
import {
  categories,
  modules as courseModules,
  courses,
  enrollments,
  lessons,
  prerequisites,
  reviews,
} from '@/shared/infra/persistence/drizzle/schema'
import { DBSchema } from '@/shared/infra/persistence/drizzle/types'
import { DB_CONNECTION } from '@/shared/infra/persistence/persistence.module'

@Injectable()
export class DrizzleCoursesRepository implements ICourseRepository {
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

  async findDetailsById(courseId: string): Promise<CourseDetailsDto | null> {
    const [course] = await this.db
      .select()
      .from(courses)
      .where(eq(courses.id, courseId))
      .limit(1)

    if (!course) {
      return null
    }

    const modules = await this.listModules(courseId)

    const modulesWithLessons = await Promise.all(
      modules.map(async (module) => {
        const moduleLessons = await this.listLessons(module.id)
        return {
          ...module,
          lessons: moduleLessons,
        }
      }),
    )

    return {
      ...this.toCourseDto(course),
      modules: modulesWithLessons,
    }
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

  async listModules(courseId: string): Promise<CourseModuleDto[]> {
    const rows = await this.db
      .select()
      .from(courseModules)
      .where(eq(courseModules.courseId, courseId))
      .orderBy(asc(courseModules.orderIndex))

    return rows.map((row) => this.toCourseModuleDto(row))
  }

  async createModule(
    courseId: string,
    input: CreateCourseModuleInput,
  ): Promise<CourseModuleDto> {
    const orderIndex =
      input.orderIndex ?? (await this.getNextModuleOrderIndex(courseId))

    const [created] = await this.db
      .insert(courseModules)
      .values({
        courseId,
        title: input.title,
        description: input.description,
        orderIndex,
        durationMinutes: input.durationMinutes,
      })
      .returning()

    return this.toCourseModuleDto(created)
  }

  async updateModule(
    moduleId: string,
    input: UpdateCourseModuleInput,
  ): Promise<CourseModuleDto> {
    const [updated] = await this.db
      .update(courseModules)
      .set({
        title: input.title,
        description: input.description,
        orderIndex: input.orderIndex,
        durationMinutes: input.durationMinutes,
      })
      .where(eq(courseModules.id, moduleId))
      .returning()

    return this.toCourseModuleDto(updated)
  }

  async deleteModule(moduleId: string): Promise<void> {
    const module = await this.findModuleById(moduleId)

    await this.db.delete(courseModules).where(eq(courseModules.id, moduleId))

    if (module) {
      await this.syncTotalLessons(module.courseId)
    }
  }

  async listLessons(moduleId: string): Promise<LessonDto[]> {
    const rows = await this.db
      .select()
      .from(lessons)
      .where(eq(lessons.moduleId, moduleId))
      .orderBy(asc(lessons.orderIndex))

    return rows.map((row) => this.toLessonDto(row))
  }

  async createLesson(
    moduleId: string,
    input: CreateLessonInput,
  ): Promise<LessonDto> {
    const orderIndex =
      input.orderIndex ?? (await this.getNextLessonOrderIndex(moduleId))

    const [created] = await this.db
      .insert(lessons)
      .values({
        moduleId,
        title: input.title,
        description: input.description,
        contentType: input.contentType,
        contentUrl: input.contentUrl,
        durationMinutes: input.durationMinutes,
        orderIndex,
        isPreview: input.isPreview ?? false,
        metadata: input.metadata ?? {},
      })
      .returning()

    const module = await this.findModuleById(moduleId)
    if (module) {
      await this.syncTotalLessons(module.courseId)
    }

    return this.toLessonDto(created)
  }

  async updateLesson(
    lessonId: string,
    input: UpdateLessonInput,
  ): Promise<LessonDto> {
    const [updated] = await this.db
      .update(lessons)
      .set({
        title: input.title,
        description: input.description,
        contentType: input.contentType,
        contentUrl: input.contentUrl,
        durationMinutes: input.durationMinutes,
        orderIndex: input.orderIndex,
        isPreview: input.isPreview,
        metadata: input.metadata,
        updatedAt: new Date(),
      })
      .where(eq(lessons.id, lessonId))
      .returning()

    return this.toLessonDto(updated)
  }

  async deleteLesson(lessonId: string): Promise<void> {
    const [lessonContext] = await this.db
      .select({
        courseId: courseModules.courseId,
      })
      .from(lessons)
      .innerJoin(courseModules, eq(lessons.moduleId, courseModules.id))
      .where(eq(lessons.id, lessonId))
      .limit(1)

    await this.db.delete(lessons).where(eq(lessons.id, lessonId))

    if (lessonContext) {
      await this.syncTotalLessons(lessonContext.courseId)
    }
  }

  async listReviews(courseId: string): Promise<ReviewDto[]> {
    const rows = await this.db
      .select()
      .from(reviews)
      .where(eq(reviews.courseId, courseId))
      .orderBy(desc(reviews.createdAt))

    return rows.map((row) => this.toReviewDto(row))
  }

  async upsertReview(input: UpsertReviewInput): Promise<ReviewDto> {
    const [review] = await this.db
      .insert(reviews)
      .values({
        courseId: input.courseId,
        userId: input.userId,
        rating: input.rating,
        comment: input.comment,
      })
      .onConflictDoUpdate({
        target: [reviews.courseId, reviews.userId],
        set: {
          rating: input.rating,
          comment: input.comment,
          updatedAt: new Date(),
        },
      })
      .returning()

    await this.syncCourseRating(input.courseId)

    return this.toReviewDto(review)
  }

  async findModuleById(moduleId: string): Promise<CourseModuleDto | null> {
    const [module] = await this.db
      .select()
      .from(courseModules)
      .where(eq(courseModules.id, moduleId))
      .limit(1)

    if (!module) {
      return null
    }

    return this.toCourseModuleDto(module)
  }

  async findLessonById(lessonId: string): Promise<LessonDto | null> {
    const [lesson] = await this.db
      .select()
      .from(lessons)
      .where(eq(lessons.id, lessonId))
      .limit(1)

    if (!lesson) {
      return null
    }

    return this.toLessonDto(lesson)
  }

  async countCoursePrerequisites(courseId: string): Promise<number> {
    const [result] = await this.db
      .select({
        total: count(prerequisites.prerequisiteCourseId),
      })
      .from(prerequisites)
      .where(
        and(
          eq(prerequisites.courseId, courseId),
          eq(prerequisites.isRequired, true),
        ),
      )

    return this.toNumber(result?.total)
  }

  async countCompletedPrerequisites(
    userId: string,
    courseId: string,
  ): Promise<number> {
    const [result] = await this.db
      .select({
        total: count(prerequisites.prerequisiteCourseId),
      })
      .from(prerequisites)
      .innerJoin(
        enrollments,
        and(
          eq(enrollments.courseId, prerequisites.prerequisiteCourseId),
          eq(enrollments.userId, userId),
          eq(enrollments.status, 'completed'),
        ),
      )
      .where(
        and(
          eq(prerequisites.courseId, courseId),
          eq(prerequisites.isRequired, true),
        ),
      )

    return this.toNumber(result?.total)
  }

  async incrementEnrollmentCount(courseId: string): Promise<void> {
    await this.db
      .update(courses)
      .set({
        totalEnrollments: sql`COALESCE(${courses.totalEnrollments}, 0) + 1`,
        updatedAt: new Date(),
      })
      .where(eq(courses.id, courseId))
  }

  private async syncCourseRating(courseId: string): Promise<void> {
    const [aggregated] = await this.db
      .select({
        totalReviews: count(reviews.id),
        averageRating: sql<string>`COALESCE(AVG(${reviews.rating}), 0)`,
      })
      .from(reviews)
      .where(eq(reviews.courseId, courseId))

    await this.db
      .update(courses)
      .set({
        totalReviews: this.toNumber(aggregated?.totalReviews),
        rating: this.toDecimalString(this.toNumber(aggregated?.averageRating)),
        updatedAt: new Date(),
      })
      .where(eq(courses.id, courseId))
  }

  private async syncTotalLessons(courseId: string): Promise<void> {
    const [aggregated] = await this.db
      .select({
        total: count(lessons.id),
      })
      .from(lessons)
      .innerJoin(courseModules, eq(lessons.moduleId, courseModules.id))
      .where(eq(courseModules.courseId, courseId))

    await this.db
      .update(courses)
      .set({
        totalLessons: this.toNumber(aggregated?.total),
        updatedAt: new Date(),
      })
      .where(eq(courses.id, courseId))
  }

  private async getNextModuleOrderIndex(courseId: string): Promise<number> {
    const [result] = await this.db
      .select({
        maxOrder: sql<number>`COALESCE(MAX(${courseModules.orderIndex}), 0)`,
      })
      .from(courseModules)
      .where(eq(courseModules.courseId, courseId))

    return this.toNumber(result?.maxOrder) + 1
  }

  private async getNextLessonOrderIndex(moduleId: string): Promise<number> {
    const [result] = await this.db
      .select({
        maxOrder: sql<number>`COALESCE(MAX(${lessons.orderIndex}), 0)`,
      })
      .from(lessons)
      .where(eq(lessons.moduleId, moduleId))

    return this.toNumber(result?.maxOrder) + 1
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

  private toCourseModuleDto(
    row: typeof courseModules.$inferSelect,
  ): CourseModuleDto {
    return {
      id: row.id,
      courseId: row.courseId,
      title: row.title,
      description: row.description ?? null,
      orderIndex: row.orderIndex,
      durationMinutes: row.durationMinutes ?? null,
      createdAt: row.createdAt ?? null,
    }
  }

  private toLessonDto(row: typeof lessons.$inferSelect): LessonDto {
    return {
      id: row.id,
      moduleId: row.moduleId,
      title: row.title,
      description: row.description ?? null,
      contentType: row.contentType ?? null,
      contentUrl: row.contentUrl ?? null,
      durationMinutes: row.durationMinutes ?? null,
      orderIndex: row.orderIndex,
      isPreview: row.isPreview ?? false,
      metadata: this.toRecord(row.metadata),
      createdAt: row.createdAt ?? null,
      updatedAt: row.updatedAt ?? null,
    }
  }

  private toReviewDto(row: typeof reviews.$inferSelect): ReviewDto {
    return {
      id: row.id,
      courseId: row.courseId,
      userId: row.userId,
      rating: row.rating,
      comment: row.comment ?? null,
      createdAt: row.createdAt ?? null,
      updatedAt: row.updatedAt ?? null,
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
