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
  EMAIL_PROVIDER: z.enum(['console', 'resend']).optional(),
  EMAIL_FROM: z.email().optional(),
  EMAIL_REPLY_TO: z.email().optional(),
  RESEND_API_KEY: z.string().optional(),
})

export const storageSchema = z.object({
  STORAGE_PROVIDER: z.enum(['minio', 'r2']).optional(),
  STORAGE_BUCKET: z.string().min(1).optional(),
  MINIO_ENDPOINT: z.url().optional(),
  MINIO_PUBLIC_BASE_URL: z.url().optional(),
  MINIO_BUCKET: z.string().min(1).optional(),
  MINIO_ACCESS_KEY: z.string().min(1).optional(),
  MINIO_SECRET_KEY: z.string().min(1).optional(),
  R2_ENDPOINT: z.url().optional(),
  R2_PUBLIC_BASE_URL: z.url().optional(),
  R2_BUCKET: z.string().min(1).optional(),
  R2_ACCESS_KEY_ID: z.string().min(1).optional(),
  R2_SECRET_ACCESS_KEY: z.string().min(1).optional(),
})

export const envSchema = z.object({
  ...databaseSchema.shape,
  ...authSchema.shape,
  ...emailSchema.shape,
  ...storageSchema.shape,
})

export type Env = z.infer<typeof envSchema>
