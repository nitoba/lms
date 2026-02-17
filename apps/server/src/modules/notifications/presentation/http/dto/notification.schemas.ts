import z from 'zod'

export const listNotificationsQuerySchema = z.object({
  status: z.enum(['pending', 'sent', 'failed', 'read']).optional(),
  type: z.string().trim().min(1).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
})

export const updateNotificationPreferencesSchema = z.object({
  emailEnabled: z.coerce.boolean().optional(),
  pushEnabled: z.coerce.boolean().optional(),
  smsEnabled: z.coerce.boolean().optional(),
  preferences: z.record(z.string(), z.unknown()).optional(),
})

export type ListNotificationsQueryDto = z.infer<
  typeof listNotificationsQuerySchema
>
export type UpdateNotificationPreferencesDto = z.infer<
  typeof updateNotificationPreferencesSchema
>
