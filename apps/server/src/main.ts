import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module'
import { OpenAPIService } from './shared/http/openapi'
import { WinstonLoggerService } from './shared/logger/winston-logger.service'

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
  })

  const logger = app.get(WinstonLoggerService)
  app.useLogger(logger)

  const openApiService = new OpenAPIService(app)

  await openApiService.addDocumentation()

  const port = process.env.PORT ?? 3333
  await app.listen(port)

  console.log(
    `\x1b[32m✓\x1b[0m Application is running on: \x1b[36mhttp://localhost:${port}\x1b[0m`,
  )
}
bootstrap()
