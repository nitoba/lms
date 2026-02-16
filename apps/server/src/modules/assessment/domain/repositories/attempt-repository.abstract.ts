import {
  AnswerDto,
  AttemptDto,
} from '@/modules/assessment/contracts/dto/assessment.dto'

export type CreateAttemptInput = {
  assessmentId: string
  userId: string
  startedAt: Date
  ipAddress?: string
  userAgent?: string
  metadata?: Record<string, unknown>
}

export type CreateAnswerInput = {
  attemptId: string
  questionId: string
  selectedOptionIds?: string[]
  textAnswer?: string
  isCorrect?: boolean
  pointsEarned?: number
  feedback?: string
  gradedAt?: Date
  gradedBy?: string
}

export type SubmitAttemptInput = {
  submittedAt: Date
  score: number
  maxScore: number
  passed: boolean | null
  requiresGrading: boolean
  timeSpentSeconds: number
  feedback?: string
  metadata?: Record<string, unknown>
  status: 'submitted' | 'graded'
}

export type GradeAttemptInput = {
  gradedAt: Date
  gradedBy: string
  score: number
  maxScore: number
  passed: boolean
  feedback?: string
}

export type GradeAnswerInput = {
  answerId: string
  pointsEarned: number
  isCorrect?: boolean
  feedback?: string
  gradedAt: Date
  gradedBy: string
}

export abstract class IAttemptRepository {
  abstract createAttempt(input: CreateAttemptInput): Promise<AttemptDto>
  abstract findAttemptById(attemptId: string): Promise<AttemptDto | null>
  abstract findInProgressAttempt(
    assessmentId: string,
    userId: string,
  ): Promise<AttemptDto | null>
  abstract listAttemptsByAssessment(assessmentId: string): Promise<AttemptDto[]>
  abstract countAttemptsByAssessmentAndUser(
    assessmentId: string,
    userId: string,
  ): Promise<number>

  abstract deleteAnswersByAttempt(attemptId: string): Promise<void>
  abstract createAnswers(inputs: CreateAnswerInput[]): Promise<AnswerDto[]>
  abstract listAnswersByAttempt(attemptId: string): Promise<AnswerDto[]>
  abstract gradeAnswers(inputs: GradeAnswerInput[]): Promise<void>

  abstract submitAttempt(
    attemptId: string,
    input: SubmitAttemptInput,
  ): Promise<AttemptDto>
  abstract gradeAttempt(
    attemptId: string,
    input: GradeAttemptInput,
  ): Promise<AttemptDto>
}
