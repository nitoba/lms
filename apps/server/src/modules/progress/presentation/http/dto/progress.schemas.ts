import z from 'zod'

export const createEnrollmentSchema = z.object({
  courseId: z.string().uuid(),
  paymentStatus: z.string().trim().max(20).optional(),
  paymentId: z.string().uuid().optional(),
  amountPaid: z.coerce.number().min(0).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
})

const nonNegativeInt = z.coerce.number().int().min(0)

export const startLessonSchema = z.object({
  positionSeconds: nonNegativeInt.optional(),
  sessionId: z.string().uuid().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
})

export const completeLessonSchema = z.object({
  positionSeconds: nonNegativeInt.optional(),
  incrementSeconds: nonNegativeInt.optional(),
  sessionId: z.string().uuid().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
})

export const updateLessonPositionSchema = z.object({
  positionSeconds: nonNegativeInt,
  progressPercentage: z.coerce.number().min(0).max(100).optional(),
  incrementSeconds: nonNegativeInt.optional(),
  sessionId: z.string().uuid().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
})

export const heartbeatSchema = z.object({
  positionSeconds: nonNegativeInt.optional(),
  incrementSeconds: nonNegativeInt.optional(),
  sessionId: z.string().uuid().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
})

export type CreateEnrollmentDto = z.infer<typeof createEnrollmentSchema>
export type StartLessonDto = z.infer<typeof startLessonSchema>
export type CompleteLessonDto = z.infer<typeof completeLessonSchema>
export type UpdateLessonPositionDto = z.infer<typeof updateLessonPositionSchema>
export type HeartbeatDto = z.infer<typeof heartbeatSchema>
