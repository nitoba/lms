import { BullModule } from '@nestjs/bullmq'
import { Module } from '@nestjs/common'
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core/constants'
import { ClsPluginTransactional } from '@nestjs-cls/transactional/dist/src/lib/plugin-transactional'
import { TransactionalAdapterDrizzleOrm } from '@nestjs-cls/transactional-adapter-drizzle-orm'
import { ClsModule } from 'nestjs-cls'
import { AssessmentModule } from './modules/assessment/assessment.module'
import { AuthModule } from './modules/auth/auth.module'
import { ContentModule } from './modules/content/content.module'
import { CoursesModule } from './modules/courses/courses.module'
import { NotificationsModule } from './modules/notifications/notifications.module'
import { ProgressModule } from './modules/progress/progress.module'
import { EnvModule } from './shared/env/env.module'
import { EnvService } from './shared/env/env.service'
import { GlobalExceptionFilter } from './shared/http/filters/global-exceptions.filter'
import { IEventBus } from './shared/infra/event-bus/event-bus'
import { InMemoryEventBus } from './shared/infra/event-bus/in-memory-event-bus'
import {
  DB_CONNECTION,
  PersistenceModule,
} from './shared/infra/persistence/persistence.module'
import { LoggingInterceptor } from './shared/logger/interceptors/logging.interceptor'
import { LoggerModule } from './shared/logger/logger.module'

@Module({
  imports: [
    EnvModule,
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
    LoggerModule,
    AuthModule,
    AssessmentModule,
    ContentModule,
    CoursesModule,
    NotificationsModule,
    ProgressModule,
    ClsModule.forRoot({
      global: true,
      plugins: [
        new ClsPluginTransactional({
          imports: [PersistenceModule],
          adapter: new TransactionalAdapterDrizzleOrm({
            drizzleInstanceToken: DB_CONNECTION,
          }),
        }),
      ],
    }),
  ],
  providers: [
    InMemoryEventBus,
    {
      provide: IEventBus,
      useExisting: InMemoryEventBus,
    },
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: LoggingInterceptor,
    },
  ],
})
export class AppModule {}
