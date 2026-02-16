import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  decimal,
  index,
  inet,
  integer,
  jsonb,
  pgSchema,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'

export const assessmentSchema = pgSchema('assessment')

// Tabela de avaliações
export const assessments = assessmentSchema.table(
  'assessments',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => Bun.randomUUIDv7()),
    lessonId: uuid('lesson_id'), // FK lógica para courses.lessons
    createdBy: uuid('created_by').notNull(),
    title: varchar('title', { length: 255 }).notNull(),
    description: text('description'),
    instructions: text('instructions'),
    assessmentType: varchar('assessment_type', { length: 20 }).notNull(),
    // quiz, exam, assignment

    // Configurações
    durationMinutes: integer('duration_minutes'),
    passingScore: decimal('passing_score', { precision: 5, scale: 2 }).default(
      '70.0',
    ),
    maxAttempts: integer('max_attempts'),

    // Comportamento
    randomizeQuestions: boolean('randomize_questions').default(false),
    randomizeOptions: boolean('randomize_options').default(false),
    showCorrectAnswers: boolean('show_correct_answers').default(true),
    showCorrectAnswersAfter: varchar('show_correct_answers_after', {
      length: 20,
    }).default('submission'),
    // submission, grading, never
    showScoreImmediately: boolean('show_score_immediately').default(true),

    // Proctoring
    requireWebcam: boolean('require_webcam').default(false),
    preventCopyPaste: boolean('prevent_copy_paste').default(true),

    // Disponibilidade
    availableFrom: timestamp('available_from'),
    availableUntil: timestamp('available_until'),

    isActive: boolean('is_active').default(true),
    metadata: jsonb('metadata').default({}),

    createdAt: timestamp('created_at').defaultNow(),
    updatedAt: timestamp('updated_at').defaultNow(),
  },
  (table) => [
    index('idx_assessments_lesson').on(table.lessonId),
    index('idx_assessments_active').on(table.isActive),
    check(
      'assessment_type_check',
      sql`${table.assessmentType} IN ('quiz', 'exam', 'assignment')`,
    ),
  ],
)

// Tabela de questões
export const questions = assessmentSchema.table(
  'questions',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => Bun.randomUUIDv7()),
    assessmentId: uuid('assessment_id')
      .references(() => assessments.id, { onDelete: 'cascade' })
      .notNull(),
    questionType: varchar('question_type', { length: 20 }).notNull(),
    // multiple_choice, true_false, essay, fill_blank, matching

    questionText: text('question_text').notNull(),
    explanation: text('explanation'), // Explicação da resposta correta

    points: decimal('points', { precision: 5, scale: 2 }).default('1.0'),
    orderIndex: integer('order_index'),

    // JSONB para configurações específicas
    metadata: jsonb('metadata').default({}),
    // Exemplo para fill_blank: { "blanks": ["word1", "word2"] }
    // Exemplo para matching: { "pairs": [["A", "1"], ["B", "2"]] }

    createdAt: timestamp('created_at').defaultNow(),
  },
  (table) => [
    index('idx_questions_assessment').on(table.assessmentId, table.orderIndex),
    check(
      'question_type_check',
      sql`${table.questionType} IN ('multiple_choice', 'true_false', 'essay', 'fill_blank', 'matching')`,
    ),
  ],
)

// Tabela de opções de questões
export const questionOptions = assessmentSchema.table(
  'question_options',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => Bun.randomUUIDv7()),
    questionId: uuid('question_id')
      .references(() => questions.id, { onDelete: 'cascade' })
      .notNull(),

    optionText: text('option_text').notNull(),
    isCorrect: boolean('is_correct').default(false),
    orderIndex: integer('order_index'),

    feedback: text('feedback'), // Feedback específico para esta opção

    createdAt: timestamp('created_at').defaultNow(),
  },
  (table) => [
    index('idx_options_question').on(table.questionId, table.orderIndex),
  ],
)

// Tabela de tentativas de avaliação
export const attempts = assessmentSchema.table(
  'attempts',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => Bun.randomUUIDv7()),
    assessmentId: uuid('assessment_id')
      .references(() => assessments.id)
      .notNull(),
    userId: uuid('user_id').notNull(),

    startedAt: timestamp('started_at').notNull(),
    submittedAt: timestamp('submitted_at'),

    score: decimal('score', { precision: 5, scale: 2 }),
    maxScore: decimal('max_score', { precision: 5, scale: 2 }),
    passed: boolean('passed'),

    timeSpentSeconds: integer('time_spent_seconds'),

    // Security
    ipAddress: inet('ip_address'),
    userAgent: text('user_agent'),

    // Status
    status: varchar('status', { length: 20 }).default('in_progress'),
    // in_progress, submitted, graded, abandoned

    // Auto-grading vs manual
    requiresGrading: boolean('requires_grading').default(false),
    gradedBy: uuid('graded_by'),
    gradedAt: timestamp('graded_at'),

    feedback: text('feedback'), // Feedback geral do instrutor

    metadata: jsonb('metadata').default({}),

    createdAt: timestamp('created_at').defaultNow(),
    updatedAt: timestamp('updated_at').defaultNow(),
  },
  (table) => [
    index('idx_attempts_user').on(table.userId),
    index('idx_attempts_assessment').on(table.assessmentId),
    index('idx_attempts_status').on(table.status),
    check(
      'status_check',
      sql`${table.status} IN ('in_progress', 'submitted', 'graded', 'abandoned')`,
    ),
  ],
)

// Tabela de respostas
export const answers = assessmentSchema.table(
  'answers',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => Bun.randomUUIDv7()),
    attemptId: uuid('attempt_id')
      .references(() => attempts.id, { onDelete: 'cascade' })
      .notNull(),
    questionId: uuid('question_id')
      .references(() => questions.id)
      .notNull(),

    // Para múltipla escolha - array de UUIDs
    selectedOptionIds: uuid('selected_option_ids').array(),

    // Para dissertativas
    textAnswer: text('text_answer'),

    // Correção
    isCorrect: boolean('is_correct'),
    pointsEarned: decimal('points_earned', { precision: 5, scale: 2 }),

    // Feedback específico
    feedback: text('feedback'),

    gradedAt: timestamp('graded_at'),
    gradedBy: uuid('graded_by'),

    createdAt: timestamp('created_at').defaultNow(),
  },
  (table) => [
    index('idx_answers_attempt').on(table.attemptId),
    index('idx_answers_question').on(table.questionId),
  ],
)

// Tipos TypeScript inferidos
export type Assessment = typeof assessments.$inferSelect
export type NewAssessment = typeof assessments.$inferInsert
export type Question = typeof questions.$inferSelect
export type NewQuestion = typeof questions.$inferInsert
export type QuestionOption = typeof questionOptions.$inferSelect
export type Attempt = typeof attempts.$inferSelect
export type NewAttempt = typeof attempts.$inferInsert
export type Answer = typeof answers.$inferSelect
export type NewAnswer = typeof answers.$inferInsert
