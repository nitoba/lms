export interface CourseModuleEntity {
  id: string
  courseId: string
  title: string
  description: string | null
  orderIndex: number
  durationMinutes: number | null
  createdAt: Date | null
}
