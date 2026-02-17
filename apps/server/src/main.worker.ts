import { NestFactory } from '@nestjs/core'
import { AppWorkerModule } from './app.worker.module'
import { WinstonLoggerService } from './shared/logger/winston-logger.service'

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppWorkerModule, {
    bufferLogs: true,
  })

  const logger = app.get(WinstonLoggerService)
  app.useLogger(logger)

  logger.log('Content worker is running', 'WorkerBootstrap')

  const shutdown = async (signal: string) => {
    logger.log(`Shutting down worker due to ${signal}`, 'WorkerBootstrap')
    await app.close()
    process.exit(0)
  }

  process.once('SIGINT', () => {
    void shutdown('SIGINT')
  })
  process.once('SIGTERM', () => {
    void shutdown('SIGTERM')
  })
}

bootstrap()
