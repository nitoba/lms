import z from 'zod'

export const databaseSchema = z.object({
  DATABASE_URL: z
    .string()
    .startsWith('postgresql://', 'DATABASE_URL must start with postgresql://'),
})

export const authSchema = z.object({
  BETTER_AUTH_URL: z.url('BETTER_AUTH_URL must be a valid URL'),
  BETTER_AUTH_SECRET: z.string().min(32, 'BETTER_AUTH_SECRET is required'),
  CORS_ORIGIN: z.string().min(1, 'CORS_ORIGIN is required'),
})

export const emailSchema = z.object({
  EMAIL_PROVIDER: z.enum(['console', 'resend']).optional().prefault('console'),
  EMAIL_FROM: z.email().optional(),
  EMAIL_REPLY_TO: z.email().optional(),
  RESEND_API_KEY: z.string().optional(),
})

export const storageSchema = z.object({
  STORAGE_PROVIDER: z.enum(['minio', 'r2']).optional().prefault('minio'),
  STORAGE_ENDPOINT: z.url().optional(),
  STORAGE_BUCKET: z.string().min(1).optional().default('lms'),
  STORAGE_PUBLIC_BASE_URL: z.url().optional(),
  STORAGE_REGION: z.string().min(1).optional(),
  STORAGE_FORCE_PATH_STYLE: z.coerce.boolean().optional(),
  STORAGE_ACCESS_KEY_ID: z.string().min(1).optional(),
  STORAGE_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  STORAGE_PRESIGNED_UPLOAD_EXPIRES_IN_SECONDS: z.coerce
    .number()
    .int()
    .min(60)
    .max(604800)
    .optional(),
  CONTENT_MAX_UPLOAD_SIZE_BYTES: z.coerce.number().int().positive().optional(),
})

export const queueSchema = z.object({
  REDIS_HOST: z.string().min(1).default('localhost'),
  REDIS_PORT: z.coerce
    .number()
    .int()
    .min(1)
    .max(65535)
    .optional()
    .default(6379),
  REDIS_USERNAME: z.string().optional(),
  REDIS_PASSWORD: z.string().optional(),
  REDIS_DB: z.coerce.number().int().min(0).optional().default(0),
  REDIS_TLS_ENABLED: z.coerce.boolean().optional(),
  CONTENT_PROCESSING_QUEUE_CONCURRENCY: z.coerce
    .number()
    .int()
    .positive()
    .max(50)
    .optional(),
  CONTENT_PROCESSING_JOB_ATTEMPTS: z.coerce
    .number()
    .int()
    .positive()
    .max(20)
    .optional(),
  CONTENT_PROCESSING_SOURCE_URL_EXPIRES_IN_SECONDS: z.coerce
    .number()
    .int()
    .min(60)
    .max(604800)
    .optional(),
  CONTENT_PROCESSING_CALLBACK_TOKEN: z.string().min(16).optional(),
  CONTENT_PROCESSING_WEBHOOK_URL: z.url().optional(),
  CONTENT_PROCESSING_WEBHOOK_SECRET: z.string().min(1).optional(),
  CONTENT_FFMPEG_PATH: z.string().min(1).optional(),
  CONTENT_FFPROBE_PATH: z.string().min(1).optional(),
})

export const envSchema = z.object({
  ...databaseSchema.shape,
  ...authSchema.shape,
  ...emailSchema.shape,
  ...storageSchema.shape,
  ...queueSchema.shape,
})

export type Env = z.infer<typeof envSchema>
