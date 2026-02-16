import { EnrollmentDto } from '@/modules/progress/contracts/dto/progress.dto'

export type CreateEnrollmentInput = {
  userId: string
  courseId: string
  paymentStatus?: string
  paymentId?: string
  amountPaid?: number
  metadata?: Record<string, unknown>
}

export type UpdateEnrollmentInput = Partial<{
  startedAt: Date | null
  completedAt: Date | null
  lastAccessedAt: Date | null
  status: EnrollmentDto['status']
  progressPercentage: number
  timeSpentSeconds: number
  certificateIssued: boolean
  certificateUrl: string | null
  certificateIssuedAt: Date | null
  paymentStatus: string | null
  paymentId: string | null
  amountPaid: number | null
  metadata: Record<string, unknown>
}>

export abstract class IEnrollmentRepository {
  abstract create(input: CreateEnrollmentInput): Promise<EnrollmentDto>
  abstract listByUser(userId: string): Promise<EnrollmentDto[]>
  abstract findById(enrollmentId: string): Promise<EnrollmentDto | null>
  abstract findByUserAndCourse(
    userId: string,
    courseId: string,
  ): Promise<EnrollmentDto | null>
  abstract updateById(
    enrollmentId: string,
    input: UpdateEnrollmentInput,
  ): Promise<EnrollmentDto>
  abstract updateByUserAndCourse(
    userId: string,
    courseId: string,
    input: UpdateEnrollmentInput,
  ): Promise<EnrollmentDto | null>
  abstract deleteById(enrollmentId: string): Promise<void>
}
