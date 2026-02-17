/** biome-ignore-all lint/complexity/noStaticOnlyClass: Module Definition */
import { DynamicModule, Global, Module } from '@nestjs/common'
import { WinstonModule } from 'nest-winston'
import { winstonConfig } from './winston.config'
import { WinstonLoggerService } from './winston-logger.service'

@Global()
@Module({})
export class LoggerModule {
  static register(options: { serviceName: string }): DynamicModule {
    return {
      module: LoggerModule,
      imports: [
        WinstonModule.forRoot({
          ...winstonConfig(options.serviceName),
        }),
      ],
      providers: [WinstonLoggerService],
      exports: [WinstonModule, WinstonLoggerService],
    }
  }
}
