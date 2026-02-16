import { Inject, Injectable } from '@nestjs/common'
import { asc, eq, inArray, max } from 'drizzle-orm'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import {
  AssessmentDetailsDto,
  AssessmentDto,
  QuestionDto,
  QuestionOptionDto,
} from '@/modules/assessment/contracts/dto/assessment.dto'
import {
  CreateAssessmentInput,
  CreateQuestionInput,
  IAssessmentRepository,
  QuestionOptionInput,
  UpdateAssessmentInput,
  UpdateQuestionInput,
} from '@/modules/assessment/domain/repositories/assessment-repository.abstract'
import {
  assessments,
  questionOptions,
  questions,
} from '@/shared/infra/persistence/drizzle/schema'
import { DBSchema } from '@/shared/infra/persistence/drizzle/types'
import { DB_CONNECTION } from '@/shared/infra/persistence/persistence.module'
import {
  toDecimalString,
  toNumber,
  toRecord,
} from '@/shared/utils/value-transformers'

@Injectable()
export class DrizzleAssessmentRepository implements IAssessmentRepository {
  constructor(
    @Inject(DB_CONNECTION)
    private readonly db: PostgresJsDatabase<DBSchema>,
  ) {}

  async findById(assessmentId: string): Promise<AssessmentDto | null> {
    const [assessment] = await this.db
      .select()
      .from(assessments)
      .where(eq(assessments.id, assessmentId))
      .limit(1)

    if (!assessment) {
      return null
    }

    return this.toAssessmentDto(assessment)
  }

  async findDetailsById(
    assessmentId: string,
  ): Promise<AssessmentDetailsDto | null> {
    const assessment = await this.findById(assessmentId)

    if (!assessment) {
      return null
    }

    const questionRows = await this.listQuestionsByAssessment(assessmentId)
    const totalPoints = questionRows.reduce(
      (total, question) => total + question.points,
      0,
    )

    return {
      ...assessment,
      questions: questionRows,
      totalPoints,
    }
  }

  async createAssessment(input: CreateAssessmentInput): Promise<AssessmentDto> {
    const [created] = await this.db
      .insert(assessments)
      .values({
        lessonId: input.lessonId,
        createdBy: input.createdBy,
        title: input.title,
        description: input.description,
        instructions: input.instructions,
        assessmentType: input.assessmentType,
        durationMinutes: input.durationMinutes,
        passingScore: toDecimalString(input.passingScore),
        maxAttempts: input.maxAttempts,
        randomizeQuestions: input.randomizeQuestions,
        randomizeOptions: input.randomizeOptions,
        showCorrectAnswers: input.showCorrectAnswers,
        showCorrectAnswersAfter: input.showCorrectAnswersAfter,
        showScoreImmediately: input.showScoreImmediately,
        requireWebcam: input.requireWebcam,
        preventCopyPaste: input.preventCopyPaste,
        availableFrom: input.availableFrom,
        availableUntil: input.availableUntil,
        isActive: input.isActive,
        metadata: input.metadata ?? {},
      })
      .returning()

    return this.toAssessmentDto(created)
  }

  async updateAssessment(
    assessmentId: string,
    input: UpdateAssessmentInput,
  ): Promise<AssessmentDto> {
    const [updated] = await this.db
      .update(assessments)
      .set({
        lessonId: input.lessonId,
        title: input.title,
        description: input.description,
        instructions: input.instructions,
        assessmentType: input.assessmentType,
        durationMinutes: input.durationMinutes,
        passingScore: toDecimalString(input.passingScore),
        maxAttempts: input.maxAttempts,
        randomizeQuestions: input.randomizeQuestions,
        randomizeOptions: input.randomizeOptions,
        showCorrectAnswers: input.showCorrectAnswers,
        showCorrectAnswersAfter: input.showCorrectAnswersAfter,
        showScoreImmediately: input.showScoreImmediately,
        requireWebcam: input.requireWebcam,
        preventCopyPaste: input.preventCopyPaste,
        availableFrom: input.availableFrom,
        availableUntil: input.availableUntil,
        isActive: input.isActive,
        metadata: input.metadata,
        updatedAt: new Date(),
      })
      .where(eq(assessments.id, assessmentId))
      .returning()

    return this.toAssessmentDto(updated)
  }

  async deleteAssessment(assessmentId: string): Promise<void> {
    await this.db.delete(assessments).where(eq(assessments.id, assessmentId))
  }

  async createQuestion(
    assessmentId: string,
    input: CreateQuestionInput,
  ): Promise<QuestionDto> {
    const orderIndex =
      input.orderIndex ?? (await this.getNextQuestionOrderIndex(assessmentId))

    const [created] = await this.db
      .insert(questions)
      .values({
        assessmentId,
        questionType: input.questionType,
        questionText: input.questionText,
        explanation: input.explanation,
        points: toDecimalString(input.points),
        orderIndex,
        metadata: input.metadata ?? {},
      })
      .returning()

    if (input.options?.length) {
      await this.insertQuestionOptions(created.id, input.options)
    }

    const question = await this.findQuestionById(created.id)

    if (!question) {
      throw new Error('Failed to load created question')
    }

    return question
  }

  async updateQuestion(
    questionId: string,
    input: UpdateQuestionInput,
  ): Promise<QuestionDto> {
    const [updated] = await this.db
      .update(questions)
      .set({
        questionType: input.questionType,
        questionText: input.questionText,
        explanation: input.explanation,
        points: toDecimalString(input.points),
        orderIndex: input.orderIndex,
        metadata: input.metadata,
      })
      .where(eq(questions.id, questionId))
      .returning()

    if (input.options) {
      await this.db
        .delete(questionOptions)
        .where(eq(questionOptions.questionId, questionId))

      if (input.options.length) {
        await this.insertQuestionOptions(questionId, input.options)
      }
    }

    const question = await this.findQuestionById(updated.id)

    if (!question) {
      throw new Error('Failed to load updated question')
    }

    return question
  }

  async deleteQuestion(questionId: string): Promise<void> {
    await this.db.delete(questions).where(eq(questions.id, questionId))
  }

  async findQuestionById(questionId: string): Promise<QuestionDto | null> {
    const [question] = await this.db
      .select()
      .from(questions)
      .where(eq(questions.id, questionId))
      .limit(1)

    if (!question) {
      return null
    }

    const options = await this.listQuestionOptions([question.id])

    return this.toQuestionDto(question, options)
  }

  async listQuestionsByAssessment(
    assessmentId: string,
  ): Promise<QuestionDto[]> {
    const rows = await this.db
      .select()
      .from(questions)
      .where(eq(questions.assessmentId, assessmentId))
      .orderBy(asc(questions.orderIndex), asc(questions.createdAt))

    const options = await this.listQuestionOptions(
      rows.map((question) => question.id),
    )

    return rows.map((question) => this.toQuestionDto(question, options))
  }

  private async listQuestionOptions(
    questionIds: string[],
  ): Promise<QuestionOptionDto[]> {
    if (!questionIds.length) {
      return []
    }

    const rows = await this.db
      .select()
      .from(questionOptions)
      .where(inArray(questionOptions.questionId, questionIds))
      .orderBy(asc(questionOptions.orderIndex), asc(questionOptions.createdAt))

    return rows.map((row) => this.toQuestionOptionDto(row))
  }

  private async insertQuestionOptions(
    questionId: string,
    options: QuestionOptionInput[],
  ): Promise<void> {
    if (!options.length) {
      return
    }

    await this.db.insert(questionOptions).values(
      options.map((option, index) => ({
        questionId,
        optionText: option.optionText,
        isCorrect: option.isCorrect ?? false,
        orderIndex: option.orderIndex ?? index + 1,
        feedback: option.feedback,
      })),
    )
  }

  private async getNextQuestionOrderIndex(
    assessmentId: string,
  ): Promise<number> {
    const [row] = await this.db
      .select({
        maxOrder: max(questions.orderIndex),
      })
      .from(questions)
      .where(eq(questions.assessmentId, assessmentId))

    return toNumber(row?.maxOrder) + 1
  }

  private toAssessmentDto(row: typeof assessments.$inferSelect): AssessmentDto {
    return {
      id: row.id,
      lessonId: row.lessonId ?? null,
      createdBy: row.createdBy,
      title: row.title,
      description: row.description ?? null,
      instructions: row.instructions ?? null,
      assessmentType: row.assessmentType as AssessmentDto['assessmentType'],
      durationMinutes: row.durationMinutes ?? null,
      passingScore: toNumber(row.passingScore),
      maxAttempts: row.maxAttempts ?? null,
      randomizeQuestions: row.randomizeQuestions ?? false,
      randomizeOptions: row.randomizeOptions ?? false,
      showCorrectAnswers: row.showCorrectAnswers ?? true,
      showCorrectAnswersAfter: row.showCorrectAnswersAfter ?? null,
      showScoreImmediately: row.showScoreImmediately ?? true,
      requireWebcam: row.requireWebcam ?? false,
      preventCopyPaste: row.preventCopyPaste ?? true,
      availableFrom: row.availableFrom ?? null,
      availableUntil: row.availableUntil ?? null,
      isActive: row.isActive ?? true,
      metadata: toRecord(row.metadata),
      createdAt: row.createdAt ?? null,
      updatedAt: row.updatedAt ?? null,
    }
  }

  private toQuestionDto(
    row: typeof questions.$inferSelect,
    options: QuestionOptionDto[],
  ): QuestionDto {
    return {
      id: row.id,
      assessmentId: row.assessmentId,
      questionType: row.questionType as QuestionDto['questionType'],
      questionText: row.questionText,
      explanation: row.explanation ?? null,
      points: toNumber(row.points),
      orderIndex: row.orderIndex ?? null,
      metadata: toRecord(row.metadata),
      createdAt: row.createdAt ?? null,
      options: options.filter((option) => option.questionId === row.id),
    }
  }

  private toQuestionOptionDto(
    row: typeof questionOptions.$inferSelect,
  ): QuestionOptionDto {
    return {
      id: row.id,
      questionId: row.questionId,
      optionText: row.optionText,
      isCorrect: row.isCorrect ?? false,
      orderIndex: row.orderIndex ?? null,
      feedback: row.feedback ?? null,
      createdAt: row.createdAt ?? null,
    }
  }
}
