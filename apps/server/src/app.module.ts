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
