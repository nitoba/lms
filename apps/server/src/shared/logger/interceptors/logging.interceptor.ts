import {
  CallHandler,
  ExecutionContext,
  Inject,
  Injectable,
  NestInterceptor,
} from '@nestjs/common'
import { Request } from 'express'
import { WINSTON_MODULE_PROVIDER } from 'nest-winston'
import { Observable } from 'rxjs'
import { tap } from 'rxjs/operators'
import { Logger } from 'winston'

interface RequestWithUser extends Request {
  user?: {
    id?: string
  }
}

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(
    @Inject(WINSTON_MODULE_PROVIDER)
    private readonly logger: Logger,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest<RequestWithUser>()
    const response = context.switchToHttp().getResponse()

    const { method, url } = request
    const userId = request.user?.id || null
    const startTime = Date.now()

    return next.handle().pipe(
      tap({
        next: () => {
          const duration = Date.now() - startTime
          const statusCode = response.statusCode

          this.logger.info('HTTP Request', {
            method,
            url,
            statusCode,
            duration,
            userId,
          })
        },
        error: (error) => {
          const duration = Date.now() - startTime
          const statusCode = error.status || 500

          this.logger.error('HTTP Request Error', {
            method,
            url,
            statusCode,
            duration,
            userId,
            error: error.message,
            stack: error.stack,
          })
        },
      }),
    )
  }
}
