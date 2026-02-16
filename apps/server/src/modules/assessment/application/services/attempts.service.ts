import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import {
  AssessmentDetailsDto,
  AttemptDetailsDto,
  AttemptDto,
  QuestionDto,
} from '@/modules/assessment/contracts/dto/assessment.dto'
import { IAssessmentRepository } from '@/modules/assessment/domain/repositories/assessment-repository.abstract'
import {
  CreateAnswerInput,
  IAttemptRepository,
} from '@/modules/assessment/domain/repositories/attempt-repository.abstract'

type StartAttemptInput = {
  ipAddress?: string
  userAgent?: string
  metadata?: Record<string, unknown>
}

type SubmitAnswerInput = {
  questionId: string
  selectedOptionIds?: string[]
  textAnswer?: string
}

type SubmitAttemptPayload = {
  answers: SubmitAnswerInput[]
  feedback?: string
  metadata?: Record<string, unknown>
}

type GradeAnswerPayload = {
  answerId: string
  pointsEarned: number
  isCorrect?: boolean
  feedback?: string
}

type GradeAttemptPayload = {
  feedback?: string
  answers: GradeAnswerPayload[]
}

@Injectable()
export class AttemptsService {
  constructor(
    private readonly assessmentRepository: IAssessmentRepository,
    private readonly attemptRepository: IAttemptRepository,
  ) {}

  async startAttempt(
    assessmentId: string,
    userId: string,
    input: StartAttemptInput,
  ): Promise<AttemptDetailsDto> {
    const assessment = await this.requireAssessment(assessmentId)
    this.validateAvailability(assessment)

    const inProgress = await this.attemptRepository.findInProgressAttempt(
      assessmentId,
      userId,
    )

    if (inProgress) {
      return this.buildAttemptDetails(inProgress)
    }

    const totalAttempts =
      await this.attemptRepository.countAttemptsByAssessmentAndUser(
        assessmentId,
        userId,
      )

    if (assessment.maxAttempts && totalAttempts >= assessment.maxAttempts) {
      throw new BadRequestException('Maximum attempts reached')
    }

    const attempt = await this.attemptRepository.createAttempt({
      assessmentId,
      userId,
      startedAt: new Date(),
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
      metadata: input.metadata,
    })

    return this.buildAttemptDetails(attempt)
  }

  async submitAttempt(
    assessmentId: string,
    attemptId: string,
    userId: string,
    payload: SubmitAttemptPayload,
  ): Promise<AttemptDetailsDto> {
    const assessment = await this.requireAssessment(assessmentId)
    const attempt = await this.requireAttempt(assessmentId, attemptId)

    if (attempt.userId !== userId) {
      throw new BadRequestException('You can only submit your own attempt')
    }

    if (attempt.status !== 'in_progress') {
      throw new BadRequestException('Attempt is not in progress')
    }

    const answersByQuestionId = new Map(
      payload.answers.map((answer) => [answer.questionId, answer]),
    )

    const answerRows: CreateAnswerInput[] = []
    let requiresGrading = false
    let autoScore = 0

    for (const question of assessment.questions) {
      const submitted = answersByQuestionId.get(question.id)
      const evaluated = this.evaluateAnswer(question, submitted)

      if (evaluated.requiresGrading) {
        requiresGrading = true
      }

      if (typeof evaluated.pointsEarned === 'number') {
        autoScore += evaluated.pointsEarned
      }

      answerRows.push({
        attemptId,
        questionId: question.id,
        selectedOptionIds: submitted?.selectedOptionIds,
        textAnswer: submitted?.textAnswer,
        isCorrect: evaluated.isCorrect,
        pointsEarned: evaluated.pointsEarned,
      })
    }

    const maxScore = this.sumMaxScore(assessment.questions)
    const passed = requiresGrading
      ? null
      : this.isPassing(autoScore, maxScore, assessment.passingScore)

    await this.attemptRepository.deleteAnswersByAttempt(attemptId)
    await this.attemptRepository.createAnswers(answerRows)

    const now = new Date()
    const timeSpentSeconds = Math.max(
      0,
      Math.floor((now.getTime() - attempt.startedAt.getTime()) / 1000),
    )

    const updated = await this.attemptRepository.submitAttempt(attemptId, {
      submittedAt: now,
      score: autoScore,
      maxScore,
      passed,
      requiresGrading,
      timeSpentSeconds,
      feedback: payload.feedback,
      metadata: payload.metadata,
      status: requiresGrading ? 'submitted' : 'graded',
    })

    return this.buildAttemptDetails(updated)
  }

  async submitCurrentAttempt(
    assessmentId: string,
    userId: string,
    payload: SubmitAttemptPayload,
  ): Promise<AttemptDetailsDto> {
    const inProgress = await this.attemptRepository.findInProgressAttempt(
      assessmentId,
      userId,
    )

    if (!inProgress) {
      throw new BadRequestException('No in-progress attempt found')
    }

    return this.submitAttempt(assessmentId, inProgress.id, userId, payload)
  }

  async listAttempts(assessmentId: string): Promise<AttemptDto[]> {
    await this.requireAssessment(assessmentId)
    return this.attemptRepository.listAttemptsByAssessment(assessmentId)
  }

  async getAttempt(
    assessmentId: string,
    attemptId: string,
  ): Promise<AttemptDetailsDto> {
    const attempt = await this.requireAttempt(assessmentId, attemptId)
    return this.buildAttemptDetails(attempt)
  }

  async gradeAttempt(
    assessmentId: string,
    attemptId: string,
    graderId: string,
    payload: GradeAttemptPayload,
  ): Promise<AttemptDetailsDto> {
    const assessment = await this.requireAssessment(assessmentId)
    const attempt = await this.requireAttempt(assessmentId, attemptId)

    if (attempt.status === 'in_progress') {
      throw new BadRequestException('Attempt must be submitted before grading')
    }

    const existingAnswers =
      await this.attemptRepository.listAnswersByAttempt(attemptId)
    const existingById = new Map(
      existingAnswers.map((answer) => [answer.id, answer]),
    )

    const now = new Date()
    const gradeInputs = payload.answers
      .filter((answer) => existingById.has(answer.answerId))
      .map((answer) => ({
        answerId: answer.answerId,
        pointsEarned: answer.pointsEarned,
        isCorrect: answer.isCorrect,
        feedback: answer.feedback,
        gradedAt: now,
        gradedBy: graderId,
      }))

    await this.attemptRepository.gradeAnswers(gradeInputs)

    const answers = await this.attemptRepository.listAnswersByAttempt(attemptId)
    const score = answers.reduce(
      (total, answer) => total + (answer.pointsEarned ?? 0),
      0,
    )
    const maxScore = attempt.maxScore ?? this.sumMaxScore(assessment.questions)

    const updated = await this.attemptRepository.gradeAttempt(attemptId, {
      gradedAt: now,
      gradedBy: graderId,
      score,
      maxScore,
      passed: this.isPassing(score, maxScore, assessment.passingScore),
      feedback: payload.feedback,
    })

    return {
      ...updated,
      answers,
    }
  }

  private async requireAssessment(
    assessmentId: string,
  ): Promise<AssessmentDetailsDto> {
    const assessment =
      await this.assessmentRepository.findDetailsById(assessmentId)

    if (!assessment) {
      throw new NotFoundException('Assessment not found')
    }

    return assessment
  }

  private async requireAttempt(
    assessmentId: string,
    attemptId: string,
  ): Promise<AttemptDto> {
    const attempt = await this.attemptRepository.findAttemptById(attemptId)

    if (!attempt || attempt.assessmentId !== assessmentId) {
      throw new NotFoundException('Attempt not found')
    }

    return attempt
  }

  private validateAvailability(assessment: AssessmentDetailsDto): void {
    if (!assessment.isActive) {
      throw new BadRequestException('Assessment is not active')
    }

    const now = Date.now()

    if (assessment.availableFrom && assessment.availableFrom.getTime() > now) {
      throw new BadRequestException('Assessment is not available yet')
    }

    if (
      assessment.availableUntil &&
      assessment.availableUntil.getTime() < now
    ) {
      throw new BadRequestException('Assessment availability has ended')
    }
  }

  private async buildAttemptDetails(
    attempt: AttemptDto,
  ): Promise<AttemptDetailsDto> {
    const answers = await this.attemptRepository.listAnswersByAttempt(
      attempt.id,
    )

    return {
      ...attempt,
      answers,
    }
  }

  private evaluateAnswer(
    question: QuestionDto,
    submitted?: SubmitAnswerInput,
  ): {
    isCorrect?: boolean
    pointsEarned?: number
    requiresGrading: boolean
  } {
    if (
      question.questionType !== 'multiple_choice' &&
      question.questionType !== 'true_false'
    ) {
      return {
        requiresGrading: true,
      }
    }

    const selected = this.normalizeIds(submitted?.selectedOptionIds)
    const correct = this.normalizeIds(
      question.options
        .filter((option) => option.isCorrect)
        .map((option) => option.id),
    )

    const isCorrect =
      selected.length === correct.length &&
      selected.every((optionId, index) => optionId === correct[index])

    return {
      isCorrect,
      pointsEarned: isCorrect ? question.points : 0,
      requiresGrading: false,
    }
  }

  private normalizeIds(ids?: string[]): string[] {
    if (!Array.isArray(ids)) {
      return []
    }

    return [...new Set(ids)].sort()
  }

  private sumMaxScore(questions: QuestionDto[]): number {
    return questions.reduce((total, question) => total + question.points, 0)
  }

  private isPassing(
    score: number,
    maxScore: number,
    passingScore: number,
  ): boolean {
    if (maxScore <= 0) {
      return true
    }

    return (score / maxScore) * 100 >= passingScore
  }
}
