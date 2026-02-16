// src/modules/auth/presentation/http/controllers/RolesController.ts
import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common'
import {
  AllowAnonymous,
  Session,
  type UserSession,
} from '@thallesp/nestjs-better-auth'
import { RequirePermission } from '../decorators/require-permission.decorator'
import { PermissionsGuard } from '../guards/permissions.guard'

@Controller('roles')
@UseGuards(PermissionsGuard)
export class RolesController {
  @Post()
  @RequirePermission('role', 'create')
  async create(@Body() _: any) {
    // Implementar criação de role
    const result = { success: true, value: 'new-role-id' } // Simulação de resultado

    return { id: result.value }
  }

  @Get()
  // @RequirePermission('role', 'read')
  @AllowAnonymous()
  async findAll() {
    // Implementar
    return { roles: [] }
  }

  @Get('me')
  async getMyRoles(@Session() session: UserSession) {
    // Retorna roles do usuário logado
    return { userId: session.user.id }
  }
}
