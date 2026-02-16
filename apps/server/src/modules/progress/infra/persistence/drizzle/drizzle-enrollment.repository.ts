import { Inject, Injectable } from '@nestjs/common'
import { and, desc, eq } from 'drizzle-orm'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import { EnrollmentDto } from '@/modules/progress/contracts/dto/progress.dto'
import {
  CreateEnrollmentInput,
  IEnrollmentRepository,
  UpdateEnrollmentInput,
} from '@/modules/progress/domain/repositories/enrollment-repository.abstract'
import { enrollments } from '@/shared/infra/persistence/drizzle/schema'
import { DBSchema } from '@/shared/infra/persistence/drizzle/types'
import { DB_CONNECTION } from '@/shared/infra/persistence/persistence.module'

@Injectable()
export class DrizzleEnrollmentRepository implements IEnrollmentRepository {
  constructor(
    @Inject(DB_CONNECTION)
    private readonly db: PostgresJsDatabase<DBSchema>,
  ) {}

  async create(input: CreateEnrollmentInput): Promise<EnrollmentDto> {
    const [created] = await this.db
      .insert(enrollments)
      .values({
        userId: input.userId,
        courseId: input.courseId,
        status: 'enrolled',
        progressPercentage: '0',
        timeSpentSeconds: 0,
        paymentStatus: input.paymentStatus,
        paymentId: input.paymentId,
        amountPaid: this.toDecimalString(input.amountPaid),
        metadata: input.metadata ?? {},
      })
      .returning()

    return this.toEnrollmentDto(created)
  }

  async listByUser(userId: string): Promise<EnrollmentDto[]> {
    const rows = await this.db
      .select()
      .from(enrollments)
      .where(eq(enrollments.userId, userId))
      .orderBy(desc(enrollments.enrolledAt))

    return rows.map((row) => this.toEnrollmentDto(row))
  }

  async findById(enrollmentId: string): Promise<EnrollmentDto | null> {
    const [enrollment] = await this.db
      .select()
      .from(enrollments)
      .where(eq(enrollments.id, enrollmentId))
      .limit(1)

    if (!enrollment) {
      return null
    }

    return this.toEnrollmentDto(enrollment)
  }

  async findByUserAndCourse(
    userId: string,
    courseId: string,
  ): Promise<EnrollmentDto | null> {
    const [enrollment] = await this.db
      .select()
      .from(enrollments)
      .where(
        and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId)),
      )
      .limit(1)

    if (!enrollment) {
      return null
    }

    return this.toEnrollmentDto(enrollment)
  }

  async updateById(
    enrollmentId: string,
    input: UpdateEnrollmentInput,
  ): Promise<EnrollmentDto> {
    const [updated] = await this.db
      .update(enrollments)
      .set(this.toUpdateModel(input))
      .where(eq(enrollments.id, enrollmentId))
      .returning()

    return this.toEnrollmentDto(updated)
  }

  async updateByUserAndCourse(
    userId: string,
    courseId: string,
    input: UpdateEnrollmentInput,
  ): Promise<EnrollmentDto | null> {
    const [updated] = await this.db
      .update(enrollments)
      .set(this.toUpdateModel(input))
      .where(
        and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId)),
      )
      .returning()

    if (!updated) {
      return null
    }

    return this.toEnrollmentDto(updated)
  }

  async deleteById(enrollmentId: string): Promise<void> {
    await this.db.delete(enrollments).where(eq(enrollments.id, enrollmentId))
  }

  private toUpdateModel(input: UpdateEnrollmentInput) {
    return {
      startedAt: input.startedAt,
      completedAt: input.completedAt,
      lastAccessedAt: input.lastAccessedAt,
      status: input.status,
      progressPercentage: this.toDecimalString(input.progressPercentage),
      timeSpentSeconds: input.timeSpentSeconds,
      certificateIssued: input.certificateIssued,
      certificateUrl: input.certificateUrl,
      certificateIssuedAt: input.certificateIssuedAt,
      paymentStatus: input.paymentStatus,
      paymentId: input.paymentId,
      amountPaid: this.toDecimalString(input.amountPaid),
      metadata: input.metadata,
      updatedAt: new Date(),
    }
  }

  private toEnrollmentDto(row: typeof enrollments.$inferSelect): EnrollmentDto {
    return {
      id: row.id,
      userId: row.userId,
      courseId: row.courseId,
      enrolledAt: row.enrolledAt ?? null,
      startedAt: row.startedAt ?? null,
      completedAt: row.completedAt ?? null,
      lastAccessedAt: row.lastAccessedAt ?? null,
      status: (row.status as EnrollmentDto['status']) ?? 'enrolled',
      progressPercentage: this.toNumber(row.progressPercentage),
      timeSpentSeconds: row.timeSpentSeconds ?? 0,
      certificateIssued: row.certificateIssued ?? false,
      certificateUrl: row.certificateUrl ?? null,
      certificateIssuedAt: row.certificateIssuedAt ?? null,
      paymentStatus: row.paymentStatus ?? null,
      paymentId: row.paymentId ?? null,
      amountPaid:
        row.amountPaid === null ? null : this.toNumber(row.amountPaid),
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

  private toDecimalString(value?: number | null): string | null | undefined {
    if (value === null) {
      return null
    }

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
