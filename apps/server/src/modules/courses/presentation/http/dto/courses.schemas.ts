import z from 'zod'

const courseLevelSchema = z.enum(['beginner', 'intermediate', 'advanced'])

const positiveIntSchema = z.coerce.number().int().positive()

export const listCoursesQuerySchema = z.object({
  categoryId: z.string().uuid().optional(),
  level: courseLevelSchema.optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  page: positiveIntSchema.default(1),
  limit: positiveIntSchema.max(100).default(20),
})

export const searchCoursesQuerySchema = z.object({
  searchTerm: z.string().trim().min(1),
  categoryId: z.string().uuid().optional(),
  level: courseLevelSchema.optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  page: positiveIntSchema.default(1),
  limit: positiveIntSchema.max(100).default(20),
})

export const createCourseSchema = z.object({
  categoryId: z.string().uuid().optional(),
  title: z.string().trim().min(3).max(255),
  slug: z.string().trim().min(3).max(255).optional(),
  shortDescription: z.string().trim().max(500).optional(),
  description: z.string().trim().optional(),
  thumbnailUrl: z.string().url().optional(),
  previewVideoUrl: z.string().url().optional(),
  level: courseLevelSchema.optional(),
  language: z.string().trim().min(2).max(10).optional(),
  price: z.coerce.number().min(0).default(0),
  currency: z.string().trim().length(3).toUpperCase().default('BRL'),
  discountPrice: z.coerce.number().min(0).optional(),
  durationMinutes: z.coerce.number().int().min(0).optional(),
  maxStudents: z.coerce.number().int().positive().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
})

export const updateCourseSchema = createCourseSchema.partial().refine(
  (value) => {
    if (
      typeof value.price === 'number' &&
      typeof value.discountPrice === 'number'
    ) {
      return value.discountPrice <= value.price
    }

    return true
  },
  {
    message: 'discountPrice must be lower than or equal to price',
    path: ['discountPrice'],
  },
)

export const createModuleSchema = z.object({
  title: z.string().trim().min(3).max(255),
  description: z.string().trim().optional(),
  orderIndex: z.coerce.number().int().positive().optional(),
  durationMinutes: z.coerce.number().int().min(0).optional(),
})

export const updateModuleSchema = createModuleSchema.partial()

export const createLessonSchema = z.object({
  title: z.string().trim().min(3).max(255),
  description: z.string().trim().optional(),
  contentType: z
    .enum(['video', 'text', 'quiz', 'assignment', 'scorm', 'pdf'])
    .optional(),
  contentUrl: z.string().url().optional(),
  durationMinutes: z.coerce.number().int().min(0).optional(),
  orderIndex: z.coerce.number().int().positive().optional(),
  isPreview: z.coerce.boolean().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
})

export const updateLessonSchema = createLessonSchema.partial()

export const upsertReviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(2000).optional(),
})

export type ListCoursesQueryDto = z.infer<typeof listCoursesQuerySchema>
export type SearchCoursesQueryDto = z.infer<typeof searchCoursesQuerySchema>
export type CreateCourseDto = z.infer<typeof createCourseSchema>
export type UpdateCourseDto = z.infer<typeof updateCourseSchema>
export type CreateModuleDto = z.infer<typeof createModuleSchema>
export type UpdateModuleDto = z.infer<typeof updateModuleSchema>
export type CreateLessonDto = z.infer<typeof createLessonSchema>
export type UpdateLessonDto = z.infer<typeof updateLessonSchema>
export type UpsertReviewDto = z.infer<typeof upsertReviewSchema>
