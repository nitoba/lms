export type EnrollmentStatus =
  | 'enrolled'
  | 'in_progress'
  | 'completed'
  | 'dropped'
  | 'expired'

export type LessonProgressStatus = 'not_started' | 'in_progress' | 'completed'

export type ProgressEventType =
  | 'started'
  | 'heartbeat'
  | 'paused'
  | 'resumed'
  | 'completed'
  | 'bookmarked'

export interface EnrollmentDto {
  id: string
  userId: string
  courseId: string
  enrolledAt: Date | null
  startedAt: Date | null
  completedAt: Date | null
  lastAccessedAt: Date | null
  status: EnrollmentStatus
  progressPercentage: number
  timeSpentSeconds: number
  certificateIssued: boolean
  certificateUrl: string | null
  certificateIssuedAt: Date | null
  paymentStatus: string | null
  paymentId: string | null
  amountPaid: number | null
  metadata: Record<string, unknown>
  createdAt: Date | null
  updatedAt: Date | null
}

export interface LessonProgressDto {
  id: string
  enrollmentId: string | null
  userId: string
  lessonId: string
  status: LessonProgressStatus
  progressPercentage: number
  lastPositionSeconds: number
  timeSpentSeconds: number
  attempts: number
  startedAt: Date | null
  completedAt: Date | null
  metadata: Record<string, unknown>
  createdAt: Date | null
  updatedAt: Date | null
}

export interface CourseProgressLessonDto {
  lessonId: string
  moduleId: string
  lessonTitle: string
  moduleOrderIndex: number
  lessonOrderIndex: number
  status: LessonProgressStatus
  progressPercentage: number
  lastPositionSeconds: number
  timeSpentSeconds: number
  startedAt: Date | null
  completedAt: Date | null
}

export interface CourseProgressDto {
  courseId: string
  enrollmentId: string
  status: EnrollmentStatus
  progressPercentage: number
  totalLessons: number
  completedLessons: number
  timeSpentSeconds: number
  enrolledAt: Date | null
  startedAt: Date | null
  completedAt: Date | null
  lastAccessedAt: Date | null
}

export interface CourseProgressDetailedDto extends CourseProgressDto {
  lessons: CourseProgressLessonDto[]
}

export interface CertificateDto {
  id: string
  enrollmentId: string | null
  userId: string
  courseId: string
  certificateNumber: string
  issuedAt: Date | null
  pdfUrl: string | null
  verificationCode: string | null
  metadata: Record<string, unknown>
}
