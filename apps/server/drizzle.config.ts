import 'dotenv/config'
import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  schema: './src/shared/infra/persistence/drizzle/schema/index.ts',
  out: './src/shared/infra/persistence/drizzle/migrations',
  dialect: 'postgresql',
  schemaFilter: [
    'auth',
    'courses',
    'progress',
    'assessment',
    'notifications',
    'content',
  ],
  verbose: true,
  strict: true,
  dbCredentials: {
    url: process.env.DATABASE_URL || '',
  },
})
