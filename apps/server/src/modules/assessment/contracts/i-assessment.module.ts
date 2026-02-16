import { Result } from 'better-result'
import type { AssessmentDetailsDto } from './dto/assessment.dto'

export abstract class IAssessmentModule {
  abstract getAssessmentById(
    assessmentId: string,
  ): Promise<Result<AssessmentDetailsDto, string>>
}
