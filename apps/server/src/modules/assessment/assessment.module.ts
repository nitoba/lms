import { Module } from '@nestjs/common'
import { AssessmentsService } from '@/modules/assessment/application/services/assessments.service'
import { AttemptsService } from '@/modules/assessment/application/services/attempts.service'
import { IAssessmentModule } from '@/modules/assessment/contracts/i-assessment.module'
import { IAssessmentRepository } from '@/modules/assessment/domain/repositories/assessment-repository.abstract'
import { IAttemptRepository } from '@/modules/assessment/domain/repositories/attempt-repository.abstract'
import { DrizzleAssessmentRepository } from '@/modules/assessment/infra/persistence/drizzle/drizzle-assessment.repository'
import { DrizzleAttemptRepository } from '@/modules/assessment/infra/persistence/drizzle/drizzle-attempt.repository'
import { AssessmentsController } from '@/modules/assessment/presentation/http/controllers/assessments.controller'
import { AuthModule } from '@/modules/auth/auth.module'

@Module({
  imports: [AuthModule],
  controllers: [AssessmentsController],
  providers: [
    AssessmentsService,
    AttemptsService,
    DrizzleAssessmentRepository,
    DrizzleAttemptRepository,
    {
      provide: IAssessmentRepository,
      useExisting: DrizzleAssessmentRepository,
    },
    {
      provide: IAttemptRepository,
      useExisting: DrizzleAttemptRepository,
    },
    {
      provide: IAssessmentModule,
      useExisting: AssessmentsService,
    },
  ],
  exports: [
    AssessmentsService,
    AttemptsService,
    IAssessmentRepository,
    IAttemptRepository,
    IAssessmentModule,
  ],
})
export class AssessmentModule {}
