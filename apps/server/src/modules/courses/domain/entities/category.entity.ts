export interface CategoryEntity {
  id: string
  name: string
  slug: string
  parentId: string | null
  description: string | null
  icon: string | null
  orderIndex: number | null
  createdAt: Date | null
}
