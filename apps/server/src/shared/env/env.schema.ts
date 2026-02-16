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

export const envSchema = z.object({
  ...databaseSchema.shape,
  ...authSchema.shape,
})

export type Env = z.infer<typeof envSchema>
