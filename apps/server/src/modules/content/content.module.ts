import { Module } from '@nestjs/common'
import { AuthModule } from '@/modules/auth/auth.module'
import { ContentService } from '@/modules/content/application/services/content.service'
import { IContentModule } from '@/modules/content/contracts/i-content.module'
import { IContentRepository } from '@/modules/content/domain/repositories/content-repository.abstract'
import { IContentStorage } from '@/modules/content/domain/services/content-storage.abstract'
import { DrizzleContentRepository } from '@/modules/content/infra/persistence/drizzle/drizzle-content.repository'
import { MinioContentStorageService } from '@/modules/content/infra/storage/minio-content-storage.service'
import { R2ContentStorageService } from '@/modules/content/infra/storage/r2-content-storage.service'
import { ContentController } from '@/modules/content/presentation/http/controllers/content.controller'
import { EnvService } from '@/shared/env/env.service'

@Module({
  imports: [AuthModule],
  controllers: [ContentController],
  providers: [
    ContentService,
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
