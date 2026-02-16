export type AssessmentType = 'quiz' | 'exam' | 'assignment'

export type QuestionType =
  | 'multiple_choice'
  | 'true_false'
  | 'essay'
  | 'fill_blank'
  | 'matching'

export type AttemptStatus = 'in_progress' | 'submitted' | 'graded' | 'abandoned'

export interface QuestionOptionDto {
  id: string
  questionId: string
  optionText: string
  isCorrect: boolean
  orderIndex: number | null
  feedback: string | null
  createdAt: Date | null
}

export interface QuestionDto {
  id: string
  assessmentId: string
  questionType: QuestionType
  questionText: string
  explanation: string | null
  points: number
  orderIndex: number | null
  metadata: Record<string, unknown>
  createdAt: Date | null
  options: QuestionOptionDto[]
}

export interface AssessmentDto {
  id: string
  lessonId: string | null
  createdBy: string
  title: string
  description: string | null
  instructions: string | null
  assessmentType: AssessmentType
  durationMinutes: number | null
  passingScore: number
  maxAttempts: number | null
  randomizeQuestions: boolean
  randomizeOptions: boolean
  showCorrectAnswers: boolean
  showCorrectAnswersAfter: string | null
  showScoreImmediately: boolean
  requireWebcam: boolean
  preventCopyPaste: boolean
  availableFrom: Date | null
  availableUntil: Date | null
  isActive: boolean
  metadata: Record<string, unknown>
  createdAt: Date | null
  updatedAt: Date | null
}

export interface AssessmentDetailsDto extends AssessmentDto {
  questions: QuestionDto[]
  totalPoints: number
}

export interface AnswerDto {
  id: string
  attemptId: string
  questionId: string
  selectedOptionIds: string[] | null
  textAnswer: string | null
  isCorrect: boolean | null
  pointsEarned: number | null
  feedback: string | null
  gradedAt: Date | null
  gradedBy: string | null
  createdAt: Date | null
}

export interface AttemptDto {
  id: string
  assessmentId: string
  userId: string
  startedAt: Date
  submittedAt: Date | null
  score: number | null
  maxScore: number | null
  passed: boolean | null
  timeSpentSeconds: number | null
  ipAddress: string | null
  userAgent: string | null
  status: AttemptStatus
  requiresGrading: boolean
  gradedBy: string | null
  gradedAt: Date | null
  feedback: string | null
  metadata: Record<string, unknown>
  createdAt: Date | null
  updatedAt: Date | null
}

export interface AttemptDetailsDto extends AttemptDto {
  answers: AnswerDto[]
}
