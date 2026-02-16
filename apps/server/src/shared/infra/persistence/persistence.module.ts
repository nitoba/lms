import { DrizzlePGModule } from '@knaadh/nestjs-drizzle-pg'
import { Module } from '@nestjs/common'
import { EnvModule } from '@/shared/env/env.module'
import { EnvService } from '@/shared/env/env.service'
export const DB_CONNECTION = 'DB_CONNECTION'

@Module({
  imports: [
    DrizzlePGModule.registerAsync({
      imports: [EnvModule],
      inject: [EnvService],
      tag: DB_CONNECTION,
      useFactory: (envService: EnvService) => ({
        pg: {
          connection: 'client',
          config: {
            connectionString: envService.get('DATABASE_URL'),
          },
        },
        config: {
          // Add drizzle config here (e.g. schema, logger, etc.)
          schema: import(
            '@/shared/infra/persistence/drizzle/schema/index.js'
          ).then((m) => m),
        },
      }),
    }),
  ],
})
export class PersistenceModule {}
