import { Inject, Injectable } from '@nestjs/common'
import { and, count, eq, sql } from 'drizzle-orm'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import { ICourseEnrollmentRepository } from '@/modules/courses/domain/repositories/course-enrollment-repository.abstract'
import {
  courses,
  enrollments,
  prerequisites,
} from '@/shared/infra/persistence/drizzle/schema'
import { DBSchema } from '@/shared/infra/persistence/drizzle/types'
import { DB_CONNECTION } from '@/shared/infra/persistence/persistence.module'

@Injectable()
export class DrizzleCourseEnrollmentRepository
  implements ICourseEnrollmentRepository
{
  constructor(
    @Inject(DB_CONNECTION)
    private readonly db: PostgresJsDatabase<DBSchema>,
  ) {}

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

  private toNumber(value: unknown): number {
    const normalized = Number(value ?? 0)

    if (Number.isNaN(normalized)) {
      return 0
    }

    return normalized
  }
}
