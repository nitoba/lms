import { BullModule } from '@nestjs/bullmq'
import { Module } from '@nestjs/common'
import { AuthModule } from '@/modules/auth/auth.module'
import { CONTENT_PROCESSING_QUEUE_NAME } from '@/modules/content/application/queues/content-processing.queue'
import { ContentService } from '@/modules/content/application/services/content.service'
import { ContentProcessingEventHandlersService } from '@/modules/content/application/services/content-processing-event-handlers.service'
import { ContentProcessingLifecycleService } from '@/modules/content/application/services/content-processing-lifecycle.service'
import { ContentProcessingLifecycleEventHandlersService } from '@/modules/content/application/services/content-processing-lifecycle-event-handlers.service'
import { ContentProcessingQueueService } from '@/modules/content/application/services/content-processing-queue.service'
import { contentInfrastructureProviders } from '@/modules/content/content.infrastructure-providers'
import { IContentModule } from '@/modules/content/contracts/i-content.module'
import { IContentRepository } from '@/modules/content/domain/repositories/content-repository.abstract'
import { IContentStorage } from '@/modules/content/domain/services/content-storage.abstract'
import { ContentController } from '@/modules/content/presentation/http/controllers/content.controller'
import { ContentInternalProcessingController } from '@/modules/content/presentation/http/controllers/content-internal-processing.controller'
import { NotificationsModule } from '@/modules/notifications/notifications.module'

@Module({
  imports: [
    AuthModule,
    NotificationsModule,
    BullModule.registerQueue({
      name: CONTENT_PROCESSING_QUEUE_NAME,
    }),
  ],
  controllers: [ContentController, ContentInternalProcessingController],
  providers: [
    ContentService,
    ContentProcessingQueueService,
    ContentProcessingLifecycleService,
    ContentProcessingEventHandlersService,
    ContentProcessingLifecycleEventHandlersService,
    ...contentInfrastructureProviders,
    {
      provide: IContentModule,
      useExisting: ContentService,
    },
  ],
  exports: [
    ContentService,
    IContentRepository,
    IContentStorage,
    IContentModule,
  ],
})
export class ContentModule {}
