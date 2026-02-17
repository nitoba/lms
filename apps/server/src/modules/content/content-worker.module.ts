import { BullModule } from '@nestjs/bullmq'
import { Module } from '@nestjs/common'
import { CONTENT_PROCESSING_QUEUE_NAME } from '@/modules/content/application/queues/content-processing.queue'
import { ContentProcessingProcessor } from '@/modules/content/application/services/content-processing.processor'
import { ContentProcessingLifecycleService } from '@/modules/content/application/services/content-processing-lifecycle.service'
import { ContentProcessingLifecycleEventHandlersService } from '@/modules/content/application/services/content-processing-lifecycle-event-handlers.service'
import { ContentTranscodingService } from '@/modules/content/application/services/content-transcoding.service'
import { contentInfrastructureProviders } from '@/modules/content/content.infrastructure-providers'
import { IContentRepository } from '@/modules/content/domain/repositories/content-repository.abstract'
import { IContentStorage } from '@/modules/content/domain/services/content-storage.abstract'
import { NotificationsModule } from '@/modules/notifications/notifications.module'

@Module({
  imports: [
    NotificationsModule,
    BullModule.registerQueue({
      name: CONTENT_PROCESSING_QUEUE_NAME,
    }),
  ],
  providers: [
    ContentProcessingLifecycleService,
    ContentProcessingLifecycleEventHandlersService,
    ContentTranscodingService,
    ContentProcessingProcessor,
    ...contentInfrastructureProviders,
  ],
  exports: [IContentRepository, IContentStorage],
})
export class ContentWorkerModule {}
