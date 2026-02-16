import { Inject, Injectable } from '@nestjs/common'
import { Result } from 'better-result'
import { eq } from 'drizzle-orm'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import { userRoles } from '@/shared/infra/persistence/drizzle/schema'
import { DBSchema } from '@/shared/infra/persistence/drizzle/types'
import { DB_CONNECTION } from '@/shared/infra/persistence/persistence.module'
import {
  AppPermissionsDefinition,
  PermissionTemplate,
} from '../../contracts/types/permissions.types'

@Injectable()
export class PermissionsService {
  private permissionsCache: Map<string, PermissionTemplate> = new Map()
  private readonly CACHE_TTL = 5 * 60 * 1000 // 5 minutos
  private cacheTimestamps: Map<string, number> = new Map()

  constructor(
    @Inject(DB_CONNECTION)
    private readonly db: PostgresJsDatabase<DBSchema>,
  ) {}

  /**
   * Carrega as permissões do usuário do banco de dados
   */
  async loadUserPermissions(
    userId: string,
  ): Promise<Result<PermissionTemplate, string>> {
    const cacheKey = `user:${userId}`

    // Verifica cache com TTL
    if (this.isCacheValid(cacheKey)) {
      // biome-ignore lint/style/noNonNullAssertion: Garantimos que o cache é válido antes de acessar
      return Result.ok(this.permissionsCache.get(cacheKey)!)
    }

    try {
      // Busca roles do usuário com suas permissões
      const userRolesData = await this.db.query.userRoles.findMany({
        where: eq(userRoles.userId, userId),
        with: {
          role: {
            with: {
              permissions: true,
            },
          },
        },
      })

      if (!userRolesData.length) {
        return Result.err('User has no roles assigned')
      }

      const template: PermissionTemplate = {}

      // Combina todas as permissões de todos os roles do usuário
      for (const userRole of userRolesData) {
        for (const permission of userRole.role.permissions) {
          if (!template[permission.resource]) {
            template[permission.resource] = {}
          }

          // Se tem condição, cria uma função
          if (permission.condition) {
            try {
              const conditionFn = new Function(
                'data',
                'userId',
                permission.condition,
              )
              template[permission.resource][permission.action] = (data?: any) =>
                conditionFn(data, userId)
            } catch (error) {
              console.error(
                `Error parsing condition for ${permission.resource}:${permission.action}`,
                error,
              )
              template[permission.resource][permission.action] = false
            }
          } else {
            template[permission.resource][permission.action] = true
          }
        }
      }

      // Atualiza cache
      this.permissionsCache.set(cacheKey, template)
      this.cacheTimestamps.set(cacheKey, Date.now())

      return Result.ok(template)
    } catch (error) {
      return Result.err(`Failed to load permissions: ${error.message}`)
    }
  }

  /**
   * Verifica se o usuário tem permissão
   */
  async check<
    Resource extends keyof AppPermissionsDefinition,
    Action extends AppPermissionsDefinition[Resource]['action'],
  >(
    userId: string,
    resource: Resource,
    action: Action,
    data?: AppPermissionsDefinition[Resource]['dataType'],
  ): Promise<boolean> {
    const permissionsResult = await this.loadUserPermissions(userId)

    if (permissionsResult.isErr()) {
      return false
    }

    const permissions = permissionsResult.value

    if (!permissions[resource as string]) {
      return false
    }

    const permission = permissions[resource as string][action as string]

    if (typeof permission === 'boolean') {
      return permission
    }

    if (typeof permission === 'function') {
      return permission(data)
    }

    return false
  }

  /**
   * Verifica múltiplas permissões (OR)
   */
  async checkAny(
    userId: string,
    checks: Array<{
      resource: keyof AppPermissionsDefinition
      action: string
      data?: any
    }>,
  ): Promise<boolean> {
    for (const check of checks) {
      const hasPermission = await this.check(
        userId,
        check.resource,
        check.action as any,
        check.data,
      )
      if (hasPermission) return true
    }
    return false
  }

  /**
   * Verifica se tem todas as permissões (AND)
   */
  async checkAll(
    userId: string,
    checks: Array<{
      resource: keyof AppPermissionsDefinition
      action: string
      data?: any
    }>,
  ): Promise<boolean> {
    for (const check of checks) {
      const hasPermission = await this.check(
        userId,
        check.resource,
        check.action as any,
        check.data,
      )
      if (!hasPermission) return false
    }
    return true
  }

  /**
   * Retorna todas as permissões do usuário
   */
  async getUserPermissions(
    userId: string,
  ): Promise<Result<PermissionTemplate, string>> {
    return this.loadUserPermissions(userId)
  }

  /**
   * Limpa o cache de permissões do usuário
   */
  clearUserCache(userId: string): void {
    const cacheKey = `user:${userId}`
    this.permissionsCache.delete(cacheKey)
    this.cacheTimestamps.delete(cacheKey)
  }

  /**
   * Limpa todo o cache
   */
  clearCache(): void {
    this.permissionsCache.clear()
    this.cacheTimestamps.clear()
  }

  /**
   * Verifica se o cache é válido
   */
  private isCacheValid(cacheKey: string): boolean {
    if (!this.permissionsCache.has(cacheKey)) {
      return false
    }

    const timestamp = this.cacheTimestamps.get(cacheKey)
    if (!timestamp) {
      return false
    }

    return Date.now() - timestamp < this.CACHE_TTL
  }
}
