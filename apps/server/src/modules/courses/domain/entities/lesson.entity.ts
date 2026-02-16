export interface LessonEntity {
  id: string
  moduleId: string
  title: string
  description: string | null
  contentType: string | null
  contentUrl: string | null
  durationMinutes: number | null
  orderIndex: number
  isPreview: boolean
  metadata: Record<string, unknown>
  createdAt: Date | null
  updatedAt: Date | null
}
