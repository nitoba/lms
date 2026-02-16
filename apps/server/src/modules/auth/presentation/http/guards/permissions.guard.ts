// src/modules/auth/presentation/http/guards/permissions.guard.ts
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { PermissionsService } from '@/modules/auth/application/services/permissions.service'
import {
  PERMISSIONS_KEY,
  PermissionRequirement,
} from '../decorators/require-permission.decorator'

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly permissionsService: PermissionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requirement = this.reflector.getAllAndOverride(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ])

    // Se não tem requirement, permite acesso
    if (!requirement) {
      return true
    }

    const request = context.switchToHttp().getRequest()
    const user = request.user

    if (!user || !user.id) {
      throw new ForbiddenException('User not authenticated')
    }

    // Handle múltiplas permissões (any - OR)
    if (requirement.any) {
      const checks = requirement.any.map((req: PermissionRequirement) => ({
        resource: req.resource,
        action: req.action,
        data: this.extractData(request, req.dataKey),
      }))

      const hasPermission = await this.permissionsService.checkAny(
        user.id,
        checks,
      )

      if (!hasPermission) {
        throw new ForbiddenException('Insufficient permissions')
      }

      return true
    }

    // Handle múltiplas permissões (all - AND)
    if (requirement.all) {
      const checks = requirement.all.map((req: PermissionRequirement) => ({
        resource: req.resource,
        action: req.action,
        data: this.extractData(request, req.dataKey),
      }))

      const hasPermission = await this.permissionsService.checkAll(
        user.id,
        checks,
      )

      if (!hasPermission) {
        throw new ForbiddenException('Insufficient permissions')
      }

      return true
    }

    // Handle permissão única
    const data = this.extractData(request, requirement.dataKey)
    const hasPermission = await this.permissionsService.check(
      user.id,
      requirement.resource,
      requirement.action,
      data,
    )

    if (!hasPermission) {
      throw new ForbiddenException('Insufficient permissions')
    }

    return true
  }

  /**
   * Extrai dados do request baseado em um caminho
   * Ex: 'params.id', 'body.courseId', 'query.status'
   */
  private extractData(request: any, dataKey?: string): any {
    if (!dataKey) return undefined

    const paths = dataKey.split('.')
    let data = request

    for (const path of paths) {
      if (data && typeof data === 'object') {
        data = data[path]
      } else {
        return undefined
      }
    }

    return data
  }
}
