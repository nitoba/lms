import { InjectQueue } from '@nestjs/bullmq'
import { Injectable } from '@nestjs/common'
import type { Queue } from 'bullmq'
import {
  CONTENT_PROCESSING_QUEUE_NAME,
  CONTENT_PROCESSING_VIDEO_TRANSCODE_JOB,
  type ContentProcessingQueueJobData,
  type VideoTranscodeQueueJobData,
} from '@/modules/content/application/queues/content-processing.queue'
import { EnvService } from '@/shared/env/env.service'

@Injectable()
export class ContentProcessingQueueService {
  constructor(
    @InjectQueue(CONTENT_PROCESSING_QUEUE_NAME)
    private readonly queue: Queue<ContentProcessingQueueJobData>,
    private readonly envService: EnvService,
  ) {}

  async enqueueVideoTranscodeJob(
    data: VideoTranscodeQueueJobData,
  ): Promise<void> {
    const attempts = this.envService.get('CONTENT_PROCESSING_JOB_ATTEMPTS') ?? 3

    await this.queue.add(CONTENT_PROCESSING_VIDEO_TRANSCODE_JOB, data, {
      jobId: data.processingJobId,
      attempts,
      backoff: {
        type: 'exponential',
        delay: 5000,
      },
      removeOnComplete: 500,
      removeOnFail: 1000,
    })
  }
}
