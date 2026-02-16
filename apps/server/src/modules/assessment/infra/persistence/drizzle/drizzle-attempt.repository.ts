import { Inject, Injectable } from '@nestjs/common'
import { and, desc, eq } from 'drizzle-orm'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import {
  AnswerDto,
  AttemptDto,
} from '@/modules/assessment/contracts/dto/assessment.dto'
import {
  CreateAnswerInput,
  CreateAttemptInput,
  GradeAnswerInput,
  GradeAttemptInput,
  IAttemptRepository,
  SubmitAttemptInput,
} from '@/modules/assessment/domain/repositories/attempt-repository.abstract'
import { answers, attempts } from '@/shared/infra/persistence/drizzle/schema'
import { DBSchema } from '@/shared/infra/persistence/drizzle/types'
import { DB_CONNECTION } from '@/shared/infra/persistence/persistence.module'
import {
  toDecimalString,
  toNumber,
  toRecord,
} from '@/shared/utils/value-transformers'

@Injectable()
export class DrizzleAttemptRepository implements IAttemptRepository {
  constructor(
    @Inject(DB_CONNECTION)
    private readonly db: PostgresJsDatabase<DBSchema>,
  ) {}

  async createAttempt(input: CreateAttemptInput): Promise<AttemptDto> {
    const [created] = await this.db
      .insert(attempts)
      .values({
        assessmentId: input.assessmentId,
        userId: input.userId,
        startedAt: input.startedAt,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
        status: 'in_progress',
        metadata: input.metadata ?? {},
      })
      .returning()

    return this.toAttemptDto(created)
  }

  async findAttemptById(attemptId: string): Promise<AttemptDto | null> {
    const [attempt] = await this.db
      .select()
      .from(attempts)
      .where(eq(attempts.id, attemptId))
      .limit(1)

    if (!attempt) {
      return null
    }

    return this.toAttemptDto(attempt)
  }

  async findInProgressAttempt(
    assessmentId: string,
    userId: string,
  ): Promise<AttemptDto | null> {
    const [attempt] = await this.db
      .select()
      .from(attempts)
      .where(
        and(
          eq(attempts.assessmentId, assessmentId),
          eq(attempts.userId, userId),
          eq(attempts.status, 'in_progress'),
        ),
      )
      .limit(1)

    if (!attempt) {
      return null
    }

    return this.toAttemptDto(attempt)
  }

  async listAttemptsByAssessment(assessmentId: string): Promise<AttemptDto[]> {
    const rows = await this.db
      .select()
      .from(attempts)
      .where(eq(attempts.assessmentId, assessmentId))
      .orderBy(desc(attempts.startedAt))

    return rows.map((attempt) => this.toAttemptDto(attempt))
  }

  async countAttemptsByAssessmentAndUser(
    assessmentId: string,
    userId: string,
  ): Promise<number> {
    const rows = await this.db
      .select({
        id: attempts.id,
      })
      .from(attempts)
      .where(
        and(
          eq(attempts.assessmentId, assessmentId),
          eq(attempts.userId, userId),
        ),
      )

    return rows.length
  }

  async deleteAnswersByAttempt(attemptId: string): Promise<void> {
    await this.db.delete(answers).where(eq(answers.attemptId, attemptId))
  }

  async createAnswers(inputs: CreateAnswerInput[]): Promise<AnswerDto[]> {
    if (!inputs.length) {
      return []
    }

    const created = await this.db
      .insert(answers)
      .values(
        inputs.map((input) => ({
          attemptId: input.attemptId,
          questionId: input.questionId,
          selectedOptionIds: input.selectedOptionIds,
          textAnswer: input.textAnswer,
          isCorrect: input.isCorrect,
          pointsEarned: toDecimalString(input.pointsEarned),
          feedback: input.feedback,
          gradedAt: input.gradedAt,
          gradedBy: input.gradedBy,
        })),
      )
      .returning()

    return created.map((answer) => this.toAnswerDto(answer))
  }

  async listAnswersByAttempt(attemptId: string): Promise<AnswerDto[]> {
    const rows = await this.db
      .select()
      .from(answers)
      .where(eq(answers.attemptId, attemptId))

    return rows.map((answer) => this.toAnswerDto(answer))
  }

  async gradeAnswers(inputs: GradeAnswerInput[]): Promise<void> {
    if (!inputs.length) {
      return
    }

    await Promise.all(
      inputs.map((input) =>
        this.db
          .update(answers)
          .set({
            pointsEarned: toDecimalString(input.pointsEarned),
            isCorrect: input.isCorrect,
            feedback: input.feedback,
            gradedAt: input.gradedAt,
            gradedBy: input.gradedBy,
          })
          .where(eq(answers.id, input.answerId)),
      ),
    )
  }

  async submitAttempt(
    attemptId: string,
    input: SubmitAttemptInput,
  ): Promise<AttemptDto> {
    const [updated] = await this.db
      .update(attempts)
      .set({
        submittedAt: input.submittedAt,
        score: toDecimalString(input.score),
        maxScore: toDecimalString(input.maxScore),
        passed: input.passed,
        status: input.status,
        requiresGrading: input.requiresGrading,
        timeSpentSeconds: input.timeSpentSeconds,
        feedback: input.feedback,
        metadata: input.metadata,
        updatedAt: new Date(),
      })
      .where(eq(attempts.id, attemptId))
      .returning()

    return this.toAttemptDto(updated)
  }

  async gradeAttempt(
    attemptId: string,
    input: GradeAttemptInput,
  ): Promise<AttemptDto> {
    const [updated] = await this.db
      .update(attempts)
      .set({
        status: 'graded',
        score: toDecimalString(input.score),
        maxScore: toDecimalString(input.maxScore),
        passed: input.passed,
        gradedAt: input.gradedAt,
        gradedBy: input.gradedBy,
        feedback: input.feedback,
        requiresGrading: false,
        updatedAt: new Date(),
      })
      .where(eq(attempts.id, attemptId))
      .returning()

    return this.toAttemptDto(updated)
  }

  private toAttemptDto(row: typeof attempts.$inferSelect): AttemptDto {
    return {
      id: row.id,
      assessmentId: row.assessmentId,
      userId: row.userId,
      startedAt: row.startedAt,
      submittedAt: row.submittedAt ?? null,
      score: row.score === null ? null : toNumber(row.score),
      maxScore: row.maxScore === null ? null : toNumber(row.maxScore),
      passed: row.passed ?? null,
      timeSpentSeconds: row.timeSpentSeconds ?? null,
      ipAddress: row.ipAddress ?? null,
      userAgent: row.userAgent ?? null,
      status: row.status as AttemptDto['status'],
      requiresGrading: row.requiresGrading ?? false,
      gradedBy: row.gradedBy ?? null,
      gradedAt: row.gradedAt ?? null,
      feedback: row.feedback ?? null,
      metadata: toRecord(row.metadata),
      createdAt: row.createdAt ?? null,
      updatedAt: row.updatedAt ?? null,
    }
  }

  private toAnswerDto(row: typeof answers.$inferSelect): AnswerDto {
    return {
      id: row.id,
      attemptId: row.attemptId,
      questionId: row.questionId,
      selectedOptionIds: row.selectedOptionIds ?? null,
      textAnswer: row.textAnswer ?? null,
      isCorrect: row.isCorrect ?? null,
      pointsEarned:
        row.pointsEarned === null ? null : toNumber(row.pointsEarned),
      feedback: row.feedback ?? null,
      gradedAt: row.gradedAt ?? null,
      gradedBy: row.gradedBy ?? null,
      createdAt: row.createdAt ?? null,
    }
  }
}
