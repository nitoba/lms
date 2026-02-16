import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { openAPI } from 'better-auth/plugins'
import { NodePgDatabase } from 'drizzle-orm/node-postgres'
import { EnvService } from '@/shared/env/env.service'
import * as schema from '@/shared/infra/persistence/drizzle/schema/auth.schema'

type CreateAuthParams = {
  envService: EnvService
  db: NodePgDatabase<typeof schema>
}

export const createAuth = ({ envService, db }: CreateAuthParams) => {
  return betterAuth({
    database: drizzleAdapter(db, {
      provider: 'pg',
      usePlural: true,
    }),
    appName: 'LMS',
    secret: envService.get('BETTER_AUTH_SECRET'),
    emailAndPassword: {
      enabled: true,
    },
    trustedOrigins: [envService.get('CORS_ORIGIN')],
    advanced: {
      cookiePrefix: 'lms',
      database: {
        generateId: false,
      },
    },
    plugins: [openAPI({ disableDefaultReference: true })],
  })
}

export type Auth = ReturnType<typeof createAuth>
