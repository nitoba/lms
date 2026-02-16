import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common'
import type { Request } from 'express'
import { WINSTON_MODULE_PROVIDER } from 'nest-winston'
import { Logger } from 'winston'
export interface IGlobalExceptionResponse {
  statusCode: number
  status: string
  method: string
  name: string
  message: string
  rota: string
  timestamp: number
}

type ExceptionResponseDetails = {
  message?: string[]
  error: string
  statusCode: number
}

@Injectable()
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  constructor(
    @Inject(WINSTON_MODULE_PROVIDER)
    private readonly logger: Logger,
  ) {}

  async catch(exception: unknown, host: ArgumentsHost) {
    this.logger.error('Exception caught', {
      exception,
      context: 'GlobalExceptionFilter',
    })
    await this.handleHttpException(exception as HttpException, host)
  }

  async handleHttpException(exception: HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp()
    const request = ctx.getRequest<Request>()
    const response = ctx.getResponse()

    try {
      const errorResponse = this.buildErrorResponse(exception, request)

      this.logger.error(`[${exception.name}] ${exception.message}`, {
        statusCode: errorResponse.statusCode,
        method: errorResponse.method,
        url: errorResponse.rota,
        stack: (exception as Error).stack,
      })

      response.status(errorResponse.statusCode).json(errorResponse)
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error)
      this.logger.error('Error while logging error', {
        originalError: errorMessage,
      })
      response.status(HttpStatus.INTERNAL_SERVER_ERROR)
    }
  }

  normalizeExceptionMessages(exception: ExceptionResponseDetails): string[] {
    const { message } = exception
    if (Array.isArray(message)) {
      return message
    }
    if (typeof message === 'string') {
      return [message]
    }
    return []
  }

  public buildErrorResponse(
    // TODO: ADD this types HttpException | Error | APIError | DomainException
    exception: any, // Usando 'any' para aceitar qualquer tipo de exceção
    request: Request,
  ): IGlobalExceptionResponse {
    // Verificar se getStatus existe e é uma função

    const statusCode =
      exception.getStatus?.() ||
      exception.status ||
      HttpStatus.INTERNAL_SERVER_ERROR

    let exceptionMessages: string[] = []
    // biome-ignore lint/suspicious/noExplicitAny: <explanation>
    let exceptionResponse: any

    // Verificar se getResponse existe e é uma função
    if (typeof exception.getResponse === 'function') {
      exceptionResponse = exception.getResponse()
    } else {
      // Fallback para quando getResponse não é uma função
      exceptionResponse =
        exception.response || exception.message || 'Unknown error'
    }

    // Tratamento para diferentes tipos de retorno de exceptionResponse
    if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
      const response = exceptionResponse as ExceptionResponseDetails
      if (Array.isArray(response.message)) {
        exceptionMessages = response.message
      } else if (typeof response.message === 'string') {
        exceptionMessages = [response.message]
      }
    } else if (typeof exceptionResponse === 'string') {
      exceptionMessages = [exceptionResponse]
    }

    const formattedErrorMessages = exceptionMessages.join(', ')

    return {
      statusCode: statusCode || 500,
      status: HttpStatus[statusCode] || 'INTERNAL_SERVER_ERROR',
      method: request.method,
      name: exception.name || 'Error',
      message:
        formattedErrorMessages ||
        exception.message ||
        'An unexpected error occurred',
      rota: request.url,
      timestamp: Date.now(),
    }
  }
}
