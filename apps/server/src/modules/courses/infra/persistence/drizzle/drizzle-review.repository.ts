import { Inject, Injectable } from '@nestjs/common'
import { count, desc, eq, sql } from 'drizzle-orm'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import { ReviewDto } from '@/modules/courses/contracts/dto/course.dto'
import {
  IReviewRepository,
  UpsertReviewInput,
} from '@/modules/courses/domain/repositories/review-repository.abstract'
import { courses, reviews } from '@/shared/infra/persistence/drizzle/schema'
import { DBSchema } from '@/shared/infra/persistence/drizzle/types'
import { DB_CONNECTION } from '@/shared/infra/persistence/persistence.module'

@Injectable()
export class DrizzleReviewRepository implements IReviewRepository {
  constructor(
    @Inject(DB_CONNECTION)
    private readonly db: PostgresJsDatabase<DBSchema>,
  ) {}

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
