import { utilities as nestWinstonModuleUtilities } from 'nest-winston'
import * as winston from 'winston'

const { combine, timestamp, printf, errors, json } = winston.format

const colors = {
  info: '\x1b[36m',
  warn: '\x1b[33m',
  error: '\x1b[31m',
  debug: '\x1b[35m',
  verbose: '\x1b[37m',
  reset: '\x1b[0m',
}

const httpMethodColors: Record<string, string> = {
  GET: '\x1b[32m',
  POST: '\x1b[34m',
  PUT: '\x1b[33m',
  PATCH: '\x1b[35m',
  DELETE: '\x1b[31m',
  OPTIONS: '\x1b[37m',
  HEAD: '\x1b[37m',
}

const statusCodeColors = (statusCode: number): string => {
  if (statusCode >= 500) return '\x1b[31m'
  if (statusCode >= 400) return '\x1b[33m'
  if (statusCode >= 300) return '\x1b[36m'
  return '\x1b[32m'
}

const getDurationColor = (duration: number): string => {
  if (duration > 1000) return '\x1b[31m'
  if (duration > 500) return '\x1b[33m'
  if (duration > 200) return '\x1b[36m'
  return '\x1b[32m'
}

export const requestLogFormat = printf((info) => {
  const { method, url, statusCode, duration, userId, contentLength } = info

  const methodColor = httpMethodColors[method as string] || '\x1b[37m'
  const statusColor = statusCodeColors(statusCode as number)
  const durationColor = getDurationColor(duration as number)
  const timestamp = new Date().toISOString().split('T')[1].split('.')[0]

  const userLabel = userId ? `user: ${userId}` : 'user: anonimo'
  const sizeLabel = contentLength ? `| ${contentLength}B` : ''

  return `${colors.reset}[${timestamp}] ${methodColor}${method}${colors.reset} ${url} ${statusColor}${statusCode}${colors.reset} ${durationColor}${duration}ms${colors.reset} | ${userLabel} ${sizeLabel}`
})

const consoleFormat = (serviceName: string) =>
  combine(
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    errors({ stack: true }),
    nestWinstonModuleUtilities.format.nestLike(serviceName, {
      colors: true,
      prettyPrint: true,
    }),
  )

const fileFormat = combine(
  timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  errors({ stack: true }),
  json(),
)

const isDevelopment = process.env.NODE_ENV !== 'production'

export const winstonConfig = (serviceName: string) => {
  return {
    transports: [
      new winston.transports.Console({
        format: isDevelopment
          ? consoleFormat(serviceName)
          : combine(timestamp(), json()),
        level: isDevelopment ? 'info' : 'debug',
      }),
      new winston.transports.File({
        filename: 'logs/error.log',
        level: 'error',
        format: fileFormat,
      }),
      new winston.transports.File({
        filename: 'logs/combined.log',
        format: fileFormat,
      }),
    ],
    exceptionHandlers: [
      new winston.transports.File({ filename: 'logs/exceptions.log' }),
    ],
    rejectionHandlers: [
      new winston.transports.File({ filename: 'logs/rejections.log' }),
    ],
  }
}

export { colors, httpMethodColors, statusCodeColors, getDurationColor }
