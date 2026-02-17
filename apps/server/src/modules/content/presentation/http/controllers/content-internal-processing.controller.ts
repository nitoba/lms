import {
  Body,
  Controller,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common'
import { ContentProcessingLifecycleService } from '@/modules/content/application/services/content-processing-lifecycle.service'
import type { ProcessingJobCallbackDto } from '@/modules/content/presentation/http/dto/content.schemas'
import { processingJobCallbackSchema } from '@/modules/content/presentation/http/dto/content.schemas'
import { ZodValidationPipe } from '@/shared/http/pipes/zod-validation.pipe'

@Controller('api/content/internal/processing/jobs')
export class ContentInternalProcessingController {
  constructor(
    private readonly processingLifecycleService: ContentProcessingLifecycleService,
  ) {}

  @Post(':jobId/callback')
  async handleProcessingCallback(
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Body(new ZodValidationPipe(processingJobCallbackSchema))
    body: ProcessingJobCallbackDto,
    @Headers('x-content-processing-token') callbackToken: string | undefined,
  ) {
    const job =
      await this.processingLifecycleService.handleAuthenticatedCallback(
        jobId,
        body,
        callbackToken,
      )

    return {
      success: true,
      job,
    }
  }
}
