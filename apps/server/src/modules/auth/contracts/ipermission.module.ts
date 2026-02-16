import { Result } from 'better-result'
import { AppPermissionsDefinition } from './types/permissions.types'

export interface IPermissionsModule {
  /**
   * Verifica se o usuário tem permissão
   */
  check<
    Resource extends keyof AppPermissionsDefinition,
    Action extends AppPermissionsDefinition[Resource]['action'],
  >(
    userId: string,
    resource: Resource,
    action: Action,
    data?: AppPermissionsDefinition[Resource]['dataType'],
  ): Promise<boolean>

  /**
   * Atribui role a um usuário
   */
  assignRole(userId: string, roleName: string): Promise<Result<void, string>>

  /**
   * Remove role de um usuário
   */
  revokeRole(userId: string, roleName: string): Promise<Result<void, string>>

  /**
   * Retorna roles do usuário
   */
  getUserRoles(userId: string): Promise<string[]>
}
