// src/modules/auth/contracts/types/permissions.types.ts

export type PermissionAction = 'create' | 'read' | 'update' | 'delete'

export interface PermissionDefinition<T = any> {
  dataType?: T
  action: PermissionAction | string
}

export interface PermissionsDefinition {
  [resource: string]: PermissionDefinition
}

// Definição global de permissões do LMS
export type AppPermissionsDefinition = {
  // Auth & Users
  user: {
    dataType: any
    action: 'create' | 'read' | 'update' | 'delete' | 'suspend'
  }
  role: {
    dataType: any
    action: 'create' | 'read' | 'update' | 'delete' | 'assign'
  }

  // Courses
  course: {
    dataType: any
    action: 'create' | 'read' | 'update' | 'delete' | 'publish' | 'unpublish'
  }
  module: {
    dataType: any
    action: 'create' | 'read' | 'update' | 'delete' | 'reorder'
  }
  lesson: {
    dataType: any
    action: 'create' | 'read' | 'update' | 'delete' | 'reorder'
  }
  review: {
    dataType: any
    action: 'create' | 'read' | 'update' | 'delete'
  }

  // Enrollments & Progress
  enrollment: {
    dataType: any
    action: 'create' | 'read' | 'cancel' | 'refund'
  }
  progress: {
    dataType: any
    action: 'read' | 'update' | 'reset'
  }
  certificate: {
    dataType: any
    action: 'read' | 'issue' | 'revoke'
  }

  // Assessments
  assessment: {
    dataType: any
    action: 'create' | 'read' | 'update' | 'delete' | 'grade'
  }

  // Notifications
  notification: {
    dataType: any
    action: 'send' | 'read' | 'delete' | 'mark_read' | 'update_preferences'
  }

  // Content
  content: {
    dataType: any
    action: 'upload' | 'read' | 'delete'
  }

  // Analytics & Reports
  analytics: {
    dataType: any
    action: 'view' | 'export'
  }

  // System
  system: {
    dataType: any
    action: 'configure' | 'audit' | 'backup'
  }
}

export type PermissionCheck<T = any> = boolean | ((data?: T) => boolean)

export interface PermissionTemplate {
  [resource: string]: {
    [action: string]: PermissionCheck
  }
}
