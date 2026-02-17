import { Processor, WorkerHost } from '@nestjs/bullmq'
import { Job } from 'bullmq'
import {
  CONTENT_PROCESSING_QUEUE_NAME,
  CONTENT_PROCESSING_VIDEO_TRANSCODE_JOB,
  type ContentProcessingQueueJobData,
  type VideoTranscodeQueueJobData,
} from '@/modules/content/application/queues/content-processing.queue'
import { ContentProcessingLifecycleService } from '@/modules/content/application/services/content-processing-lifecycle.service'
import { ContentTranscodingService } from '@/modules/content/application/services/content-transcoding.service'

const configuredConcurrency = Number.parseInt(
  process.env.CONTENT_PROCESSING_QUEUE_CONCURRENCY ?? '1',
  10,
)
const workerConcurrency =
  Number.isFinite(configuredConcurrency) && configuredConcurrency > 0
    ? configuredConcurrency
    : 1

@Processor(CONTENT_PROCESSING_QUEUE_NAME, {
  concurrency: workerConcurrency,
})
export class ContentProcessingProcessor extends WorkerHost {
  constructor(
    private readonly processingLifecycleService: ContentProcessingLifecycleService,
    private readonly contentTranscodingService: ContentTranscodingService,
  ) {
    super()
  }

  async process(job: Job<ContentProcessingQueueJobData>): Promise<void> {
    switch (job.name) {
      case CONTENT_PROCESSING_VIDEO_TRANSCODE_JOB:
        await this.processVideoTranscodeJob(
          job as Job<VideoTranscodeQueueJobData>,
        )
        return
      default:
        throw new Error(`Unsupported content processing job: ${job.name}`)
    }
  }

  private async processVideoTranscodeJob(
    job: Job<VideoTranscodeQueueJobData>,
  ): Promise<void> {
    const workerId = `content-worker-${process.pid}`
    const processingJobId = job.data.processingJobId

    try {
      await this.processingLifecycleService.applyCallback(processingJobId, {
        status: 'processing',
        progress: 5,
        workerId,
        metadata: {
          queue: CONTENT_PROCESSING_QUEUE_NAME,
          queueJobId: String(job.id),
          queueJobName: job.name,
        },
      })
      await job.updateProgress(5)

      const transcodeResult =
        await this.contentTranscodingService.transcodeVideoToHls({
          fileId: job.data.fileId,
          storageBucket: job.data.storageBucket,
          storagePath: job.data.storagePath,
        })

      await job.updateProgress(90)

      await this.processingLifecycleService.applyCallback(processingJobId, {
        status: 'completed',
        progress: 100,
        workerId,
        durationSeconds: transcodeResult.durationSeconds,
        videoVersions: transcodeResult.videoVersions,
        thumbnails: transcodeResult.thumbnails,
        result: {
          ...transcodeResult.result,
          queue: CONTENT_PROCESSING_QUEUE_NAME,
          queueJobId: String(job.id),
          queueJobName: job.name,
          sourceBucket: job.data.storageBucket,
          sourcePath: job.data.storagePath,
        },
      })
      await job.updateProgress(100)
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Content processing job execution failed'

      try {
        await this.processingLifecycleService.applyCallback(processingJobId, {
          status: 'failed',
          workerId,
          error: message,
          result: {
            queueJobId: String(job.id),
            queueJobName: job.name,
          },
        })
      } catch {
        // Ignore callback errors and preserve original failure.
      }

      throw error
    }
  }
}
