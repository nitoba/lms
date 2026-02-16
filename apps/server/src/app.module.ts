import { Module } from '@nestjs/common'
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core/constants'
import { ClsPluginTransactional } from '@nestjs-cls/transactional/dist/src/lib/plugin-transactional'
import { TransactionalAdapterDrizzleOrm } from '@nestjs-cls/transactional-adapter-drizzle-orm'
import { ClsModule } from 'nestjs-cls'
import { AuthModule } from './modules/auth/auth.module'
import { EnvModule } from './shared/env/env.module'
import { GlobalExceptionFilter } from './shared/http/filters/global-exceptions.filter'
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
