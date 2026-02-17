import { BullModule } from '@nestjs/bullmq'
import { Module } from '@nestjs/common'
import { AuthModule } from '@/modules/auth/auth.module'
import { CONTENT_PROCESSING_QUEUE_NAME } from '@/modules/content/application/queues/content-processing.queue'
import { ContentService } from '@/modules/content/application/services/content.service'
import { ContentProcessingProcessor } from '@/modules/content/application/services/content-processing.processor'
import { ContentProcessingEventHandlersService } from '@/modules/content/application/services/content-processing-event-handlers.service'
import { ContentProcessingLifecycleService } from '@/modules/content/application/services/content-processing-lifecycle.service'
import { ContentProcessingLifecycleEventHandlersService } from '@/modules/content/application/services/content-processing-lifecycle-event-handlers.service'
import { ContentProcessingQueueService } from '@/modules/content/application/services/content-processing-queue.service'
import { ContentTranscodingService } from '@/modules/content/application/services/content-transcoding.service'
import { IContentModule } from '@/modules/content/contracts/i-content.module'
import { IContentRepository } from '@/modules/content/domain/repositories/content-repository.abstract'
import { IContentStorage } from '@/modules/content/domain/services/content-storage.abstract'
import { DrizzleContentRepository } from '@/modules/content/infra/persistence/drizzle/drizzle-content.repository'
import { MinioContentStorageService } from '@/modules/content/infra/storage/minio-content-storage.service'
import { R2ContentStorageService } from '@/modules/content/infra/storage/r2-content-storage.service'
import { ContentController } from '@/modules/content/presentation/http/controllers/content.controller'
import { ContentInternalProcessingController } from '@/modules/content/presentation/http/controllers/content-internal-processing.controller'
import { NotificationsModule } from '@/modules/notifications/notifications.module'
import { EnvService } from '@/shared/env/env.service'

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
    ContentTranscodingService,
    ContentProcessingProcessor,
    ContentProcessingEventHandlersService,
    ContentProcessingLifecycleEventHandlersService,
    DrizzleContentRepository,
    MinioContentStorageService,
    R2ContentStorageService,
    {
      provide: IContentRepository,
      useExisting: DrizzleContentRepository,
    },
    {
      provide: IContentStorage,
      inject: [EnvService, MinioContentStorageService, R2ContentStorageService],
      useFactory: (
        envService: EnvService,
        minioStorage: MinioContentStorageService,
        r2Storage: R2ContentStorageService,
      ) => {
        const provider = envService.get('STORAGE_PROVIDER') ?? 'minio'
        return provider === 'r2' ? r2Storage : minioStorage
      },
    },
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
