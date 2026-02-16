import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core/constants'

import {
  AuthGuard,
  AuthModule as BetterAuthModule,
} from '@thallesp/nestjs-better-auth'
import { NodePgDatabase } from 'drizzle-orm/node-postgres'
import { EnvModule } from '@/shared/env/env.module'
import { EnvService } from '@/shared/env/env.service'
import * as schema from '@/shared/infra/persistence/drizzle/schema/auth.schema'
import {
  DB_CONNECTION,
  PersistenceModule,
} from '@/shared/infra/persistence/persistence.module'

import { PermissionsService } from './application/services/permissions.service'
import { createAuth } from './infra/auth/better-auth.config'
import { RolesController } from './presentation/http/controllers/roles.controller'
import { PermissionsGuard } from './presentation/http/guards/permissions.guard'

@Module({
  imports: [
    BetterAuthModule.forRootAsync({
      imports: [EnvModule],
      inject: [EnvService, DB_CONNECTION],
      useFactory: (
        envService: EnvService,
        db: NodePgDatabase<typeof schema>,
      ) => {
        return {
          auth: createAuth({
            db,
            envService,
          }),
          disableBodyParser: true, // better-auth uses its own body parser, so we need to disable the default one
        }
      },
    }),
  ],
  controllers: [RolesController],
  providers: [
    PermissionsService,
    PermissionsGuard,
    {
      provide: APP_GUARD,
      useClass: AuthGuard,
    },
  ],
  exports: [BetterAuthModule, PermissionsService, PermissionsGuard],
})
export class AuthModule {}
