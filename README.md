# Sistema de Permissões Type-Safe para NestJS com Drizzle ORM

## 3. Schema do Banco de Dados

```typescript
// src/database/schema/permissions.schema.ts
import { pgTable, uuid, varchar, text, timestamp } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const roles = pgTable("roles", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 255 }).notNull().unique(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const permissions = pgTable("permissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  roleId: uuid("role_id")
    .notNull()
    .references(() => roles.id, { onDelete: "cascade" }),
  resource: varchar("resource", { length: 255 }).notNull(),
  action: varchar("action", { length: 255 }).notNull(),
  condition: text("condition"), // JSON string para condições dinâmicas
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const userRoles = pgTable("user_roles", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  roleId: uuid("role_id")
    .notNull()
    .references(() => roles.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Relations
export const rolesRelations = relations(roles, ({ many }) => ({
  permissions: many(permissions),
  userRoles: many(userRoles),
}));

export const permissionsRelations = relations(permissions, ({ one }) => ({
  role: one(roles, {
    fields: [permissions.roleId],
    references: [roles.id],
  }),
}));

export const userRolesRelations = relations(userRoles, ({ one }) => ({
  role: one(roles, {
    fields: [userRoles.roleId],
    references: [roles.id],
  }),
}));

// Types inferidos do schema
export type Role = typeof roles.$inferSelect;
export type NewRole = typeof roles.$inferInsert;
export type Permission = typeof permissions.$inferSelect;
export type NewPermission = typeof permissions.$inferInsert;
export type UserRole = typeof userRoles.$inferSelect;
export type NewUserRole = typeof userRoles.$inferInsert;
```

## 5. Types de Permissões

```typescript
// src/permissions/types/permissions.types.ts
export type PermissionAction = "create" | "read" | "update" | "delete";

export interface PermissionDefinition<T = any> {
  dataType?: T;
  action: PermissionAction | string;
}

export interface PermissionsDefinition {
  [resource: string]: PermissionDefinition;
}

export type AppPermissionsDefinition = {
  post: {
    dataType: Post;
    action: "create" | "read" | "update" | "delete";
  };
  comment: {
    dataType: Comment;
    action: "create" | "read" | "update";
  };
};

export type PermissionCheck<T = any> = boolean | ((data?: T) => boolean);

export interface PermissionTemplate {
  [resource: string]: {
    [action: string]: PermissionCheck;
  };
}
```

## 6. Serviço de Permissões

```typescript
// src/permissions/services/permissions.service.ts
import { Injectable, NotFoundException, Inject } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '../../database/database.module';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import * as schema from '../../database/schema/permissions.schema';
import { PermissionTemplate, AppPermissionsDefinition } from '../types/permissions.types';

@Injectable()
export class PermissionsService {
  private permissionsCache: Map<string, PermissionTemplate> = new Map();

  constructor(
    @Inject(DRIZZLE) private db: PostgresJsDatabase<typeof schema>,
  ) {}

  /**
   * Carrega as permissões do usuário do banco de dados
   */
  async loadUserPermissions(userId: string): Promise<PermissionTemplate> {
    const cacheKey = `user:${userId}`;

    if (this.permissionsCache.has(cacheKey)) {
      return this.permissionsCache.get(cacheKey)!;
    }

    // Busca roles do usuário com suas permissões
    const userRolesData = await this.db.query.userRoles.findMany({
      where: eq(schema.userRoles.userId, userId),
      with: {
        role: {
          with: {
            permissions: true,
          },
        },
      },
    });

    if (!userRolesData.length) {
      throw new NotFoundException('User has no roles assigned');
    }

    const template: PermissionTemplate = {};

    // Combina todas as permissões de todos os roles do usuário
    for (const userRole of userRolesData) {
      for (const permission of userRole.role.permissions) {
        if (!template[permission.resource]) {
          template[permission.resource] = {};
        }

        // Se tem condição, cria uma função
        if (permission.condition) {
          try {
            const conditionFn = new Function('data', 'userId', permission.condition);
            template[permission.resource][permission.action] = (data?: any) =>
              conditionFn(data, userId);
          } catch (error) {
            console.error(`Error parsing condition for ${permission.resource}:${permission.action}`, error);
            template[permission.resource][permission.action] = false;
          }
        } else {
          template[permission.resource][permission.action] = true;
        }
      }
    }

    this.permissionsCache.set(cacheKey, template);
    return template;
  }

  /**
   * Verifica se o usuário tem permissão
   */
  async check
    Resource extends keyof AppPermissionsDefinition,
    Action extends AppPermissionsDefinition[Resource]['action']
  >(
    userId: string,
    resource: Resource,
    action: Action,
    data?: AppPermissionsDefinition[Resource]['dataType']
  ): Promise<boolean> {
    const permissions = await this.loadUserPermissions(userId);

    if (!permissions[resource as string]) {
      return false;
    }

    const permission = permissions[resource as string][action as string];

    if (typeof permission === 'boolean') {
      return permission;
    }

    if (typeof permission === 'function') {
      return permission(data);
    }

    return false;
  }

  /**
   * Verifica múltiplas permissões (OR)
   */
  async checkAny(
    userId: string,
    checks: Array<{ resource: string; action: string; data?: any }>
  ): Promise<boolean> {
    for (const check of checks) {
      const hasPermission = await this.check(
        userId,
        check.resource as any,
        check.action as any,
        check.data
      );
      if (hasPermission) return true;
    }
    return false;
  }

  /**
   * Verifica se tem todas as permissões (AND)
   */
  async checkAll(
    userId: string,
    checks: Array<{ resource: string; action: string; data?: any }>
  ): Promise<boolean> {
    for (const check of checks) {
      const hasPermission = await this.check(
        userId,
        check.resource as any,
        check.action as any,
        check.data
      );
      if (!hasPermission) return false;
    }
    return true;
  }

  /**
   * Retorna todas as permissões do usuário
   */
  async getUserPermissions(userId: string): Promise<PermissionTemplate> {
    return this.loadUserPermissions(userId);
  }

  /**
   * Limpa o cache de permissões do usuário
   */
  clearUserCache(userId: string): void {
    this.permissionsCache.delete(`user:${userId}`);
  }

  /**
   * Limpa todo o cache
   */
  clearCache(): void {
    this.permissionsCache.clear();
  }
}
```

## 7. Serviço de Roles

```typescript
// src/permissions/services/role.service.ts
import {
  Injectable,
  ConflictException,
  NotFoundException,
  Inject,
} from "@nestjs/common";
import { eq, and } from "drizzle-orm";
import { DRIZZLE } from "../../database/database.module";
import { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "../../database/schema/permissions.schema";
import { PermissionsService } from "./permissions.service";

interface CreateRoleDto {
  name: string;
  description?: string;
  permissions: Array<{
    resource: string;
    action: string;
    condition?: string;
  }>;
}

interface UpdateRoleDto {
  name?: string;
  description?: string;
  permissions?: Array<{
    resource: string;
    action: string;
    condition?: string;
  }>;
}

@Injectable()
export class RoleService {
  constructor(
    @Inject(DRIZZLE) private db: PostgresJsDatabase<typeof schema>,
    private permissionsService: PermissionsService,
  ) {}

  /**
   * Cria um novo role com permissões
   */
  async createRole(dto: CreateRoleDto): Promise<schema.Role> {
    const existing = await this.db.query.roles.findFirst({
      where: eq(schema.roles.name, dto.name),
    });

    if (existing) {
      throw new ConflictException("Role already exists");
    }

    // Inicia transação
    return await this.db.transaction(async (tx) => {
      // Cria o role
      const [role] = await tx
        .insert(schema.roles)
        .values({
          name: dto.name,
          description: dto.description,
        })
        .returning();

      // Cria as permissões
      if (dto.permissions.length > 0) {
        await tx.insert(schema.permissions).values(
          dto.permissions.map((p) => ({
            roleId: role.id,
            resource: p.resource,
            action: p.action,
            condition: p.condition,
          })),
        );
      }

      return role;
    });
  }

  /**
   * Busca role por ID com permissões
   */
  async findRoleById(
    roleId: string,
  ): Promise<schema.Role & { permissions: schema.Permission[] }> {
    const role = await this.db.query.roles.findFirst({
      where: eq(schema.roles.id, roleId),
      with: {
        permissions: true,
      },
    });

    if (!role) {
      throw new NotFoundException("Role not found");
    }

    return role as any;
  }

  /**
   * Busca role por nome com permissões
   */
  async findRoleByName(
    name: string,
  ): Promise<schema.Role & { permissions: schema.Permission[] }> {
    const role = await this.db.query.roles.findFirst({
      where: eq(schema.roles.name, name),
      with: {
        permissions: true,
      },
    });

    if (!role) {
      throw new NotFoundException("Role not found");
    }

    return role as any;
  }

  /**
   * Lista todos os roles
   */
  async findAllRoles(): Promise<
    Array<schema.Role & { permissions: schema.Permission[] }>
  > {
    return (await this.db.query.roles.findMany({
      with: {
        permissions: true,
      },
    })) as any;
  }

  /**
   * Atualiza um role
   */
  async updateRole(roleId: string, dto: UpdateRoleDto): Promise<schema.Role> {
    const role = await this.findRoleById(roleId);

    return await this.db.transaction(async (tx) => {
      // Atualiza o role
      if (dto.name || dto.description) {
        const [updated] = await tx
          .update(schema.roles)
          .set({
            name: dto.name,
            description: dto.description,
            updatedAt: new Date(),
          })
          .where(eq(schema.roles.id, roleId))
          .returning();

        if (!updated) {
          throw new NotFoundException("Role not found");
        }
      }

      // Atualiza permissões se fornecidas
      if (dto.permissions) {
        // Remove permissões antigas
        await tx
          .delete(schema.permissions)
          .where(eq(schema.permissions.roleId, roleId));

        // Adiciona novas permissões
        if (dto.permissions.length > 0) {
          await tx.insert(schema.permissions).values(
            dto.permissions.map((p) => ({
              roleId: roleId,
              resource: p.resource,
              action: p.action,
              condition: p.condition,
            })),
          );
        }
      }

      // Limpa cache de todos os usuários com este role
      this.permissionsService.clearCache();

      return role;
    });
  }

  /**
   * Deleta um role
   */
  async deleteRole(roleId: string): Promise<void> {
    const result = await this.db
      .delete(schema.roles)
      .where(eq(schema.roles.id, roleId))
      .returning();

    if (!result.length) {
      throw new NotFoundException("Role not found");
    }

    this.permissionsService.clearCache();
  }

  /**
   * Atribui role a um usuário
   */
  async assignRoleToUser(
    userId: string,
    roleName: string,
  ): Promise<schema.UserRole> {
    const role = await this.findRoleByName(roleName);

    // Verifica se já existe
    const existing = await this.db.query.userRoles.findFirst({
      where: and(
        eq(schema.userRoles.userId, userId),
        eq(schema.userRoles.roleId, role.id),
      ),
    });

    if (existing) {
      return existing;
    }

    const [userRole] = await this.db
      .insert(schema.userRoles)
      .values({
        userId,
        roleId: role.id,
      })
      .returning();

    // Limpa o cache do usuário
    this.permissionsService.clearUserCache(userId);

    return userRole;
  }

  /**
   * Remove role de um usuário
   */
  async removeRoleFromUser(userId: string, roleName: string): Promise<void> {
    const role = await this.findRoleByName(roleName);

    await this.db
      .delete(schema.userRoles)
      .where(
        and(
          eq(schema.userRoles.userId, userId),
          eq(schema.userRoles.roleId, role.id),
        ),
      );

    this.permissionsService.clearUserCache(userId);
  }

  /**
   * Busca todos os roles de um usuário
   */
  async getUserRoles(
    userId: string,
  ): Promise<Array<schema.Role & { permissions: schema.Permission[] }>> {
    const userRolesData = await this.db.query.userRoles.findMany({
      where: eq(schema.userRoles.userId, userId),
      with: {
        role: {
          with: {
            permissions: true,
          },
        },
      },
    });

    return userRolesData.map((ur) => ur.role) as any;
  }

  /**
   * Verifica se usuário tem um role específico
   */
  async userHasRole(userId: string, roleName: string): Promise<boolean> {
    const role = await this.db.query.roles.findFirst({
      where: eq(schema.roles.name, roleName),
    });

    if (!role) return false;

    const userRole = await this.db.query.userRoles.findFirst({
      where: and(
        eq(schema.userRoles.userId, userId),
        eq(schema.userRoles.roleId, role.id),
      ),
    });

    return !!userRole;
  }

  /**
   * Lista todos os usuários com um role específico
   */
  async getUsersWithRole(roleName: string): Promise<string[]> {
    const role = await this.findRoleByName(roleName);

    const userRolesData = await this.db.query.userRoles.findMany({
      where: eq(schema.userRoles.roleId, role.id),
    });

    return userRolesData.map((ur) => ur.userId);
  }
}
```

## 8. Decorators (Mesmo código anterior)

```typescript
// src/permissions/decorators/permissions.decorator.ts
import { SetMetadata } from "@nestjs/common";

export interface PermissionRequirement {
  resource: string;
  action: string;
  dataKey?: string;
}

export const PERMISSIONS_KEY = "permissions";

export const RequirePermission = (
  resource: string,
  action: string,
  dataKey?: string,
) =>
  SetMetadata(PERMISSIONS_KEY, {
    resource,
    action,
    dataKey,
  } as PermissionRequirement);

export const RequireAnyPermission = (...permissions: PermissionRequirement[]) =>
  SetMetadata(PERMISSIONS_KEY, { any: permissions });

export const RequireAllPermissions = (
  ...permissions: PermissionRequirement[]
) => SetMetadata(PERMISSIONS_KEY, { all: permissions });
```

## 9. Guard

```typescript
// src/permissions/guards/permissions.guard.ts
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { PermissionsService } from "../services/permissions.service";
import {
  PERMISSIONS_KEY,
  PermissionRequirement,
} from "../decorators/permissions.decorator";

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private permissionsService: PermissionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requirement = this.reflector.getAllAndOverride(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requirement) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user || !user.id) {
      throw new ForbiddenException("User not authenticated");
    }

    // Handle multiple permissions (any)
    if (requirement.any) {
      const checks = requirement.any.map((req: PermissionRequirement) => ({
        resource: req.resource,
        action: req.action,
        data: this.extractData(request, req.dataKey),
      }));

      const hasPermission = await this.permissionsService.checkAny(
        user.id,
        checks,
      );

      if (!hasPermission) {
        throw new ForbiddenException("Insufficient permissions");
      }

      return true;
    }

    // Handle multiple permissions (all)
    if (requirement.all) {
      const checks = requirement.all.map((req: PermissionRequirement) => ({
        resource: req.resource,
        action: req.action,
        data: this.extractData(request, req.dataKey),
      }));

      const hasPermission = await this.permissionsService.checkAll(
        user.id,
        checks,
      );

      if (!hasPermission) {
        throw new ForbiddenException("Insufficient permissions");
      }

      return true;
    }

    // Handle single permission
    const data = this.extractData(request, requirement.dataKey);
    const hasPermission = await this.permissionsService.check(
      user.id,
      requirement.resource,
      requirement.action,
      data,
    );

    if (!hasPermission) {
      throw new ForbiddenException("Insufficient permissions");
    }

    return true;
  }

  private extractData(request: any, dataKey?: string): any {
    if (!dataKey) return undefined;

    const paths = dataKey.split(".");
    let data = request;

    for (const path of paths) {
      if (data && typeof data === "object") {
        data = data[path];
      } else {
        return undefined;
      }
    }

    return data;
  }
}
```

## 14. Controller de Exemplo

```typescript
// src/permissions/permissions.controller.ts
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
} from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import { PermissionsGuard } from "./guards/permissions.guard";
import { RequirePermission } from "./decorators/permissions.decorator";
import { RoleService } from "./services/role.service";
import { PermissionsService } from "./services/permissions.service";
import { User } from "../decorators/user.decorator";

@Controller("roles")
@UseGuards(AuthGuard("jwt"), PermissionsGuard)
export class PermissionsController {
  constructor(
    private roleService: RoleService,
    private permissionsService: PermissionsService,
  ) {}

  @Get()
  @RequirePermission("role", "read")
  async findAll() {
    return this.roleService.findAllRoles();
  }

  @Get(":id")
  @RequirePermission("role", "read")
  async findOne(@Param("id") id: string) {
    return this.roleService.findRoleById(id);
  }

  @Post()
  @RequirePermission("role", "create")
  async create(@Body() createRoleDto: any) {
    return this.roleService.createRole(createRoleDto);
  }

  @Put(":id")
  @RequirePermission("role", "update")
  async update(@Param("id") id: string, @Body() updateRoleDto: any) {
    return this.roleService.updateRole(id, updateRoleDto);
  }

  @Delete(":id")
  @RequirePermission("role", "delete")
  async remove(@Param("id") id: string) {
    return this.roleService.deleteRole(id);
  }

  @Post("assign")
  @RequirePermission("role", "assign")
  async assignRole(@Body() body: { userId: string; roleName: string }) {
    return this.roleService.assignRoleToUser(body.userId, body.roleName);
  }

  @Delete("unassign")
  @RequirePermission("role", "assign")
  async unassignRole(@Body() body: { userId: string; roleName: string }) {
    return this.roleService.removeRoleFromUser(body.userId, body.roleName);
  }

  @Get("user/me")
  async getMyRoles(@User("id") userId: string) {
    return this.roleService.getUserRoles(userId);
  }

  @Get("user/me/permissions")
  async getMyPermissions(@User("id") userId: string) {
    return this.permissionsService.getUserPermissions(userId);
  }
}
```

## 15. Posts Controller de Exemplo

```typescript
// src/posts/posts.controller.ts
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  UseGuards,
} from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import { PermissionsGuard } from "../permissions/guards/permissions.guard";
import { RequirePermission } from "../permissions/decorators/permissions.decorator";
import { PostsService } from "./posts.service";

@Controller("posts")
@UseGuards(AuthGuard("jwt"), PermissionsGuard)
export class PostsController {
  constructor(private postsService: PostsService) {}

  @Get()
  @RequirePermission("post", "read")
  async findAll() {
    return this.postsService.findAll();
  }

  @Get(":id")
  @RequirePermission("post", "read", "params.id")
  async findOne(@Param("id") id: string) {
    return this.postsService.findOne(id);
  }

  @Post()
  @RequirePermission("post", "create")
  async create(@Body() createPostDto: any) {
    return this.postsService.create(createPostDto);
  }

  @Put(":id")
  @RequirePermission("post", "update", "params")
  async update(@Param("id") id: string, @Body() updatePostDto: any) {
    return this.postsService.update(id, updatePostDto);
  }

  @Delete(":id")
  @RequirePermission("post", "delete", "params")
  async remove(@Param("id") id: string) {
    return this.postsService.remove(id);
  }
}
```
