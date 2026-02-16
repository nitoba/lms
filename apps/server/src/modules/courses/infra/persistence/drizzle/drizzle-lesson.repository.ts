import { Inject, Injectable } from '@nestjs/common'
import { asc, count, eq, sql } from 'drizzle-orm'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import {
  CourseModuleDto,
  LessonDto,
} from '@/modules/courses/contracts/dto/course.dto'
import {
  CreateCourseModuleInput,
  CreateLessonInput,
  ILessonRepository,
  UpdateCourseModuleInput,
  UpdateLessonInput,
} from '@/modules/courses/domain/repositories/lesson-repository.abstract'
import {
  modules as courseModules,
  courses,
  lessons,
} from '@/shared/infra/persistence/drizzle/schema'
import { DBSchema } from '@/shared/infra/persistence/drizzle/types'
import { DB_CONNECTION } from '@/shared/infra/persistence/persistence.module'

@Injectable()
export class DrizzleLessonRepository implements ILessonRepository {
  constructor(
    @Inject(DB_CONNECTION)
    private readonly db: PostgresJsDatabase<DBSchema>,
  ) {}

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

  private toRecord(value: unknown): Record<string, unknown> {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return {}
    }

    return value as Record<string, unknown>
  }

  private toNumber(value: unknown): number {
    const normalized = Number(value ?? 0)

    if (Number.isNaN(normalized)) {
      return 0
    }

    return normalized
  }
}
