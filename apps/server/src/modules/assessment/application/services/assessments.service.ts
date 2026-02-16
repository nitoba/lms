import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { Result } from 'better-result'
import {
  AssessmentDetailsDto,
  AssessmentDto,
  QuestionDto,
} from '@/modules/assessment/contracts/dto/assessment.dto'
import { IAssessmentModule } from '@/modules/assessment/contracts/i-assessment.module'
import {
  CreateAssessmentInput,
  CreateQuestionInput,
  IAssessmentRepository,
  UpdateAssessmentInput,
  UpdateQuestionInput,
} from '@/modules/assessment/domain/repositories/assessment-repository.abstract'

@Injectable()
export class AssessmentsService implements IAssessmentModule {
  constructor(private readonly assessmentRepository: IAssessmentRepository) {}

  async getAssessmentById(
    assessmentId: string,
  ): Promise<Result<AssessmentDetailsDto, string>> {
    const assessment =
      await this.assessmentRepository.findDetailsById(assessmentId)

    if (!assessment) {
      return Result.err('Assessment not found')
    }

    return Result.ok(assessment)
  }

  async getAssessmentByIdOrThrow(
    assessmentId: string,
  ): Promise<AssessmentDetailsDto> {
    const assessment =
      await this.assessmentRepository.findDetailsById(assessmentId)

    if (!assessment) {
      throw new NotFoundException('Assessment not found')
    }

    return assessment
  }

  async createAssessment(
    input: Omit<CreateAssessmentInput, 'createdBy'>,
    createdBy: string,
  ): Promise<AssessmentDto> {
    return this.assessmentRepository.createAssessment({
      ...input,
      createdBy,
    })
  }

  async updateAssessment(
    assessmentId: string,
    input: UpdateAssessmentInput,
    userId: string,
  ): Promise<AssessmentDto> {
    await this.ensureAssessmentOwnership(assessmentId, userId)
    return this.assessmentRepository.updateAssessment(assessmentId, input)
  }

  async deleteAssessment(assessmentId: string, userId: string): Promise<void> {
    await this.ensureAssessmentOwnership(assessmentId, userId)
    await this.assessmentRepository.deleteAssessment(assessmentId)
  }

  async createQuestion(
    assessmentId: string,
    input: CreateQuestionInput,
    userId: string,
  ): Promise<QuestionDto> {
    await this.ensureAssessmentOwnership(assessmentId, userId)
    return this.assessmentRepository.createQuestion(assessmentId, input)
  }

  async updateQuestion(
    assessmentId: string,
    questionId: string,
    input: UpdateQuestionInput,
    userId: string,
  ): Promise<QuestionDto> {
    await this.ensureAssessmentOwnership(assessmentId, userId)
    await this.ensureQuestionBelongsToAssessment(assessmentId, questionId)

    return this.assessmentRepository.updateQuestion(questionId, input)
  }

  async deleteQuestion(
    assessmentId: string,
    questionId: string,
    userId: string,
  ): Promise<void> {
    await this.ensureAssessmentOwnership(assessmentId, userId)
    await this.ensureQuestionBelongsToAssessment(assessmentId, questionId)

    await this.assessmentRepository.deleteQuestion(questionId)
  }

  private async ensureAssessmentOwnership(
    assessmentId: string,
    userId: string,
  ): Promise<AssessmentDto> {
    const assessment = await this.assessmentRepository.findById(assessmentId)

    if (!assessment) {
      throw new NotFoundException('Assessment not found')
    }

    if (assessment.createdBy !== userId) {
      throw new ForbiddenException('You can only manage your own assessments')
    }

    return assessment
  }

  private async ensureQuestionBelongsToAssessment(
    assessmentId: string,
    questionId: string,
  ): Promise<void> {
    const question =
      await this.assessmentRepository.findQuestionById(questionId)

    if (!question || question.assessmentId !== assessmentId) {
      throw new NotFoundException('Question not found')
    }
  }
}
