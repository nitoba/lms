import { Global, Module } from '@nestjs/common'
import { WinstonModule } from 'nest-winston'
import { winstonConfig } from './winston.config'
import { WinstonLoggerService } from './winston-logger.service'

@Global()
@Module({
  imports: [
    WinstonModule.forRoot({
      ...winstonConfig,
      defaultMeta: {
        service: 'lms-api',
      },
    }),
  ],
  providers: [WinstonLoggerService],
  exports: [WinstonModule, WinstonLoggerService],
})
export class LoggerModule {}
