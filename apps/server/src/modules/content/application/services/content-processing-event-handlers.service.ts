import { Injectable, OnModuleInit, Optional } from '@nestjs/common'
import { ContentProcessingLifecycleService } from '@/modules/content/application/services/content-processing-lifecycle.service'
import { ContentProcessingQueueService } from '@/modules/content/application/services/content-processing-queue.service'
import { ContentFileUploadCompletedEvent } from '@/modules/content/domain/events/content-file-upload-completed.event'
import { IContentRepository } from '@/modules/content/domain/repositories/content-repository.abstract'
import { IEventBus } from '@/shared/infra/event-bus/event-bus'

@Injectable()
export class ContentProcessingEventHandlersService implements OnModuleInit {
  constructor(
    private readonly contentRepository: IContentRepository,
    private readonly contentProcessingQueueService: ContentProcessingQueueService,
    private readonly contentProcessingLifecycleService: ContentProcessingLifecycleService,
    @Optional()
    private readonly eventBus?: IEventBus,
  ) {}

  onModuleInit(): void {
    if (!this.eventBus) {
      return
    }

    this.eventBus.subscribe<ContentFileUploadCompletedEvent>(
      ContentFileUploadCompletedEvent.name,
      async (event) => {
        if (!event.isVideo) {
          return
        }

        const existingActiveJob =
          await this.contentRepository.findActiveProcessingJob(
            event.fileId,
            'video_transcode',
          )

        if (existingActiveJob) {
          return
        }

        const createdJob = await this.contentRepository.createProcessingJob({
          fileId: event.fileId,
          jobType: 'video_transcode',
          status: 'queued',
          progress: 0,
          metadata: {
            source: {
              bucket: event.storageBucket,
              objectPath: event.storagePath,
              mimeType: event.mimeType,
              fileSize: event.fileSize,
            },
            trigger: 'upload_complete',
          },
        })

        try {
          await this.contentProcessingQueueService.enqueueVideoTranscodeJob({
            processingJobId: createdJob.id,
            fileId: event.fileId,
            uploadedBy: event.uploadedBy,
            storageBucket: event.storageBucket,
            storagePath: event.storagePath,
          })
        } catch (error) {
          const message =
            error instanceof Error
              ? error.message
              : 'Failed to enqueue video transcode job'

          await this.contentProcessingLifecycleService.applyCallback(
            createdJob.id,
            {
              status: 'failed',
              error: `Queue enqueue failed: ${message}`,
              workerId: 'queue-enqueuer',
            },
          )

          throw error
        }
      },
    )
  }
}
