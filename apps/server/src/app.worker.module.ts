import { BullModule } from '@nestjs/bullmq'
import { Module } from '@nestjs/common'
import { ContentWorkerModule } from './modules/content/content-worker.module'
import { EnvModule } from './shared/env/env.module'
import { EnvService } from './shared/env/env.service'
import { EventBusModule } from './shared/infra/event-bus/event-bus.module'
import { PersistenceModule } from './shared/infra/persistence/persistence.module'
import { LoggerModule } from './shared/logger/logger.module'

@Module({
  imports: [
    EnvModule,
    EventBusModule,
    BullModule.forRootAsync({
      inject: [EnvService],
      useFactory: (envService: EnvService) => ({
        connection: {
          host: envService.get('REDIS_HOST') ?? '127.0.0.1',
          port: envService.get('REDIS_PORT') ?? 6379,
          username: envService.get('REDIS_USERNAME') ?? undefined,
          password: envService.get('REDIS_PASSWORD') ?? undefined,
          db: envService.get('REDIS_DB') ?? 0,
          tls: envService.get('REDIS_TLS_ENABLED') ? {} : undefined,
        },
      }),
    }),
    PersistenceModule,
    LoggerModule.register({ serviceName: 'LMS-WORKER' }),
    ContentWorkerModule,
  ],
})
export class AppWorkerModule {}
