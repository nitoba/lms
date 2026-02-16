// src/modules/auth/presentation/http/decorators/require-permission.decorator.ts

import { SetMetadata } from '@nestjs/common'
import { AppPermissionsDefinition } from '@/modules/auth/contracts/types/permissions.types'

export interface PermissionRequirement {
  resource: keyof AppPermissionsDefinition
  action: string
  dataKey?: string // Caminho para extrair dados do request (ex: 'params.id', 'body.courseId')
}

export const PERMISSIONS_KEY = 'permissions'

/**
 * Requer uma permissão específica
 */
export const RequirePermission = <
  Resource extends keyof AppPermissionsDefinition,
>(
  resource: Resource,
  action: AppPermissionsDefinition[Resource]['action'],
  dataKey?: string,
) =>
  SetMetadata(PERMISSIONS_KEY, {
    resource,
    action,
    dataKey,
  } as PermissionRequirement)

/**
 * Requer pelo menos uma das permissões (OR)
 */
export const RequireAnyPermission = (...permissions: PermissionRequirement[]) =>
  SetMetadata(PERMISSIONS_KEY, { any: permissions })

/**
 * Requer todas as permissões (AND)
 */
export const RequireAllPermissions = (
  ...permissions: PermissionRequirement[]
) => SetMetadata(PERMISSIONS_KEY, { all: permissions })
