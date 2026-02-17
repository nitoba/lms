import z from 'zod'

const assessmentTypeSchema = z.enum(['quiz', 'exam', 'assignment'])
const questionTypeSchema = z.enum([
  'multiple_choice',
  'true_false',
  'essay',
  'fill_blank',
  'matching',
])

const optionSchema = z.object({
  optionText: z.string().trim().min(1),
  isCorrect: z.boolean().optional(),
  orderIndex: z.coerce.number().int().positive().optional(),
  feedback: z.string().trim().optional(),
})

export const createAssessmentSchema = z.object({
  lessonId: z.string().uuid().optional(),
  title: z.string().trim().min(3).max(255),
  description: z.string().trim().optional(),
  instructions: z.string().trim().optional(),
  assessmentType: assessmentTypeSchema,
  durationMinutes: z.coerce.number().int().positive().optional(),
  passingScore: z.coerce.number().min(0).max(100).default(70),
  maxAttempts: z.coerce.number().int().positive().optional(),
  randomizeQuestions: z.coerce.boolean().optional(),
  randomizeOptions: z.coerce.boolean().optional(),
  showCorrectAnswers: z.coerce.boolean().optional(),
  showCorrectAnswersAfter: z.string().trim().max(20).optional(),
  showScoreImmediately: z.coerce.boolean().optional(),
  requireWebcam: z.coerce.boolean().optional(),
  preventCopyPaste: z.coerce.boolean().optional(),
  availableFrom: z.coerce.date().optional(),
  availableUntil: z.coerce.date().optional(),
  isActive: z.coerce.boolean().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
})

export const updateAssessmentSchema = createAssessmentSchema.partial()

const questionBaseSchema = z.object({
  questionType: questionTypeSchema,
  questionText: z.string().trim().min(3),
  explanation: z.string().trim().optional(),
  points: z.coerce.number().min(0).default(1),
  orderIndex: z.coerce.number().int().positive().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  options: z.array(optionSchema).optional(),
})

const questionValidationRefinement = (value: any, ctx: z.RefinementCtx) => {
  if (
    value.questionType === 'multiple_choice' ||
    value.questionType === 'true_false'
  ) {
    if (!value.options || value.options.length < 2) {
      ctx.addIssue({
        code: 'custom',
        message: 'Choice questions require at least 2 options',
        path: ['options'],
      })
    }

    const correctCount =
      value.options?.filter((option: any) => option.isCorrect).length ?? 0

    if (correctCount < 1) {
      ctx.addIssue({
        code: 'custom',
        message: 'At least one option must be marked as correct',
        path: ['options'],
      })
    }
  }
}

export const createQuestionSchema = questionBaseSchema.superRefine(
  questionValidationRefinement,
)

export const updateQuestionSchema = questionBaseSchema
  .partial()
  .superRefine((value, ctx) => {
    if (
      (value.questionType === 'multiple_choice' ||
        value.questionType === 'true_false') &&
      value.options
    ) {
      if (value.options.length < 2) {
        ctx.addIssue({
          code: 'custom',
          message: 'Choice questions require at least 2 options',
          path: ['options'],
        })
      }

      const correctCount =
        value.options.filter((option: any) => option.isCorrect).length ?? 0

      if (correctCount < 1) {
        ctx.addIssue({
          code: 'custom',
          message: 'At least one option must be marked as correct',
          path: ['options'],
        })
      }
    }
  })

export const startAttemptSchema = z
  .object({
    metadata: z.record(z.string(), z.unknown()).optional(),
  })
  .default({})

export const submitAttemptSchema = z.object({
  answers: z.array(
    z.object({
      questionId: z.string().uuid(),
      selectedOptionIds: z.array(z.string().uuid()).optional(),
      textAnswer: z.string().trim().optional(),
    }),
  ),
  feedback: z.string().trim().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
})

export const gradeAttemptSchema = z.object({
  feedback: z.string().trim().optional(),
  answers: z.array(
    z.object({
      answerId: z.string().uuid(),
      pointsEarned: z.coerce.number().min(0),
      isCorrect: z.boolean().optional(),
      feedback: z.string().trim().optional(),
    }),
  ),
})

export type CreateAssessmentDto = z.infer<typeof createAssessmentSchema>
export type UpdateAssessmentDto = z.infer<typeof updateAssessmentSchema>
export type CreateQuestionDto = z.infer<typeof createQuestionSchema>
export type UpdateQuestionDto = z.infer<typeof updateQuestionSchema>
export type StartAttemptDto = z.infer<typeof startAttemptSchema>
export type SubmitAttemptDto = z.infer<typeof submitAttemptSchema>
export type GradeAttemptDto = z.infer<typeof gradeAttemptSchema>
