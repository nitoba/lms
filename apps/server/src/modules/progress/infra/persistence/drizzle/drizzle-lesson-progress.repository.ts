import { Inject, Injectable } from '@nestjs/common'
import { and, asc, count, eq, sql } from 'drizzle-orm'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import {
  CourseProgressLessonDto,
  LessonProgressDto,
} from '@/modules/progress/contracts/dto/progress.dto'
import {
  CreateProgressEventInput,
  ILessonProgressRepository,
  LessonContext,
  UpsertLessonProgressInput,
} from '@/modules/progress/domain/repositories/lesson-progress-repository.abstract'
import {
  lessonProgress,
  lessons,
  modules,
  progressEvents,
} from '@/shared/infra/persistence/drizzle/schema'
import { DBSchema } from '@/shared/infra/persistence/drizzle/types'
import { DB_CONNECTION } from '@/shared/infra/persistence/persistence.module'

@Injectable()
export class DrizzleLessonProgressRepository
  implements ILessonProgressRepository
{
  constructor(
    @Inject(DB_CONNECTION)
    private readonly db: PostgresJsDatabase<DBSchema>,
  ) {}

  async findLessonContext(lessonId: string): Promise<LessonContext | null> {
    const [row] = await this.db
      .select({
        lessonId: lessons.id,
        moduleId: lessons.moduleId,
        courseId: modules.courseId,
      })
      .from(lessons)
      .innerJoin(modules, eq(lessons.moduleId, modules.id))
      .where(eq(lessons.id, lessonId))
      .limit(1)

    if (!row) {
      return null
    }

    return row
  }

  async findByUserAndLesson(
    userId: string,
    lessonId: string,
  ): Promise<LessonProgressDto | null> {
    const [row] = await this.db
      .select()
      .from(lessonProgress)
      .where(
        and(
          eq(lessonProgress.userId, userId),
          eq(lessonProgress.lessonId, lessonId),
        ),
      )
      .limit(1)

    if (!row) {
      return null
    }

    return this.toLessonProgressDto(row)
  }

  async upsert(input: UpsertLessonProgressInput): Promise<LessonProgressDto> {
    const [row] = await this.db
      .insert(lessonProgress)
      .values({
        enrollmentId: input.enrollmentId,
        userId: input.userId,
        lessonId: input.lessonId,
        status: input.status,
        progressPercentage: this.toDecimalString(input.progressPercentage),
        lastPositionSeconds: input.lastPositionSeconds,
        timeSpentSeconds: input.timeSpentSeconds,
        attempts: input.attempts,
        startedAt: input.startedAt,
        completedAt: input.completedAt,
        metadata: input.metadata ?? {},
      })
      .onConflictDoUpdate({
        target: [lessonProgress.userId, lessonProgress.lessonId],
        set: {
          enrollmentId: input.enrollmentId,
          status: input.status,
          progressPercentage: this.toDecimalString(input.progressPercentage),
          lastPositionSeconds: input.lastPositionSeconds,
          timeSpentSeconds: input.timeSpentSeconds,
          attempts: input.attempts,
          startedAt: input.startedAt,
          completedAt: input.completedAt,
          metadata: input.metadata ?? {},
          updatedAt: new Date(),
        },
      })
      .returning()

    return this.toLessonProgressDto(row)
  }

  async createEvent(input: CreateProgressEventInput): Promise<void> {
    await this.db.insert(progressEvents).values({
      userId: input.userId,
      lessonId: input.lessonId,
      enrollmentId: input.enrollmentId,
      eventType: input.eventType,
      positionSeconds: input.positionSeconds,
      sessionId: input.sessionId,
      metadata: input.metadata ?? {},
    })
  }

  async countCourseLessons(courseId: string): Promise<number> {
    const [row] = await this.db
      .select({
        total: count(lessons.id),
      })
      .from(lessons)
      .innerJoin(modules, eq(lessons.moduleId, modules.id))
      .where(eq(modules.courseId, courseId))

    return this.toNumber(row?.total)
  }

  async countCompletedLessons(
    userId: string,
    courseId: string,
  ): Promise<number> {
    const [row] = await this.db
      .select({
        total: count(lessonProgress.lessonId),
      })
      .from(lessonProgress)
      .innerJoin(lessons, eq(lessonProgress.lessonId, lessons.id))
      .innerJoin(modules, eq(lessons.moduleId, modules.id))
      .where(
        and(
          eq(lessonProgress.userId, userId),
          eq(modules.courseId, courseId),
          eq(lessonProgress.status, 'completed'),
        ),
      )

    return this.toNumber(row?.total)
  }

  async sumTimeSpentInCourse(
    userId: string,
    courseId: string,
  ): Promise<number> {
    const [row] = await this.db
      .select({
        total: sql<number>`COALESCE(SUM(${lessonProgress.timeSpentSeconds}), 0)`,
      })
      .from(lessonProgress)
      .innerJoin(lessons, eq(lessonProgress.lessonId, lessons.id))
      .innerJoin(modules, eq(lessons.moduleId, modules.id))
      .where(
        and(eq(lessonProgress.userId, userId), eq(modules.courseId, courseId)),
      )

    return this.toNumber(row?.total)
  }

  async listCourseLessonsWithProgress(
    userId: string,
    courseId: string,
  ): Promise<CourseProgressLessonDto[]> {
    const rows = await this.db
      .select({
        lessonId: lessons.id,
        moduleId: lessons.moduleId,
        lessonTitle: lessons.title,
        moduleOrderIndex: modules.orderIndex,
        lessonOrderIndex: lessons.orderIndex,
        status: lessonProgress.status,
        progressPercentage: lessonProgress.progressPercentage,
        lastPositionSeconds: lessonProgress.lastPositionSeconds,
        timeSpentSeconds: lessonProgress.timeSpentSeconds,
        startedAt: lessonProgress.startedAt,
        completedAt: lessonProgress.completedAt,
      })
      .from(lessons)
      .innerJoin(modules, eq(lessons.moduleId, modules.id))
      .leftJoin(
        lessonProgress,
        and(
          eq(lessonProgress.lessonId, lessons.id),
          eq(lessonProgress.userId, userId),
        ),
      )
      .where(eq(modules.courseId, courseId))
      .orderBy(asc(modules.orderIndex), asc(lessons.orderIndex))

    return rows.map((row) => ({
      lessonId: row.lessonId,
      moduleId: row.moduleId,
      lessonTitle: row.lessonTitle,
      moduleOrderIndex: row.moduleOrderIndex,
      lessonOrderIndex: row.lessonOrderIndex,
      status:
        (row.status as CourseProgressLessonDto['status']) ?? 'not_started',
      progressPercentage: this.toNumber(row.progressPercentage),
      lastPositionSeconds: row.lastPositionSeconds ?? 0,
      timeSpentSeconds: row.timeSpentSeconds ?? 0,
      startedAt: row.startedAt ?? null,
      completedAt: row.completedAt ?? null,
    }))
  }

  private toLessonProgressDto(
    row: typeof lessonProgress.$inferSelect,
  ): LessonProgressDto {
    return {
      id: row.id,
      enrollmentId: row.enrollmentId ?? null,
      userId: row.userId,
      lessonId: row.lessonId,
      status: (row.status as LessonProgressDto['status']) ?? 'not_started',
      progressPercentage: this.toNumber(row.progressPercentage),
      lastPositionSeconds: row.lastPositionSeconds ?? 0,
      timeSpentSeconds: row.timeSpentSeconds ?? 0,
      attempts: row.attempts ?? 0,
      startedAt: row.startedAt ?? null,
      completedAt: row.completedAt ?? null,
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

  private toDecimalString(value: number): string {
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
