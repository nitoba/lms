import {
  AssessmentDetailsDto,
  AssessmentDto,
  QuestionDto,
  QuestionType,
} from '@/modules/assessment/contracts/dto/assessment.dto'

export type QuestionOptionInput = {
  optionText: string
  isCorrect?: boolean
  orderIndex?: number
  feedback?: string
}

export type CreateAssessmentInput = {
  lessonId?: string
  createdBy: string
  title: string
  description?: string
  instructions?: string
  assessmentType: AssessmentDto['assessmentType']
  durationMinutes?: number
  passingScore?: number
  maxAttempts?: number
  randomizeQuestions?: boolean
  randomizeOptions?: boolean
  showCorrectAnswers?: boolean
  showCorrectAnswersAfter?: string
  showScoreImmediately?: boolean
  requireWebcam?: boolean
  preventCopyPaste?: boolean
  availableFrom?: Date
  availableUntil?: Date
  isActive?: boolean
  metadata?: Record<string, unknown>
}

export type UpdateAssessmentInput = Partial<
  Omit<CreateAssessmentInput, 'createdBy'>
>

export type CreateQuestionInput = {
  questionType: QuestionType
  questionText: string
  explanation?: string
  points?: number
  orderIndex?: number
  metadata?: Record<string, unknown>
  options?: QuestionOptionInput[]
}

export type UpdateQuestionInput = Partial<CreateQuestionInput>

export abstract class IAssessmentRepository {
  abstract findById(assessmentId: string): Promise<AssessmentDto | null>
  abstract findDetailsById(
    assessmentId: string,
  ): Promise<AssessmentDetailsDto | null>

  abstract createAssessment(
    input: CreateAssessmentInput,
  ): Promise<AssessmentDto>
  abstract updateAssessment(
    assessmentId: string,
    input: UpdateAssessmentInput,
  ): Promise<AssessmentDto>
  abstract deleteAssessment(assessmentId: string): Promise<void>

  abstract createQuestion(
    assessmentId: string,
    input: CreateQuestionInput,
  ): Promise<QuestionDto>
  abstract updateQuestion(
    questionId: string,
    input: UpdateQuestionInput,
  ): Promise<QuestionDto>
  abstract deleteQuestion(questionId: string): Promise<void>
  abstract findQuestionById(questionId: string): Promise<QuestionDto | null>
  abstract listQuestionsByAssessment(
    assessmentId: string,
  ): Promise<QuestionDto[]>
}
