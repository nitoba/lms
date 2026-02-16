import { TransactionalAdapterDrizzleOrm } from '@nestjs-cls/transactional-adapter-drizzle-orm'
import { NodePgDatabase } from 'drizzle-orm/node-postgres'
import * as schema from './schema'

export type DBSchema = typeof schema

export type DbTransactionAdapter = TransactionalAdapterDrizzleOrm<
  NodePgDatabase<DBSchema>
>
