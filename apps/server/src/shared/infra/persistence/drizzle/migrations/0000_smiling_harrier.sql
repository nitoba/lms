CREATE SCHEMA "assessment";
--> statement-breakpoint
CREATE SCHEMA "auth";
--> statement-breakpoint
CREATE SCHEMA "content";
--> statement-breakpoint
CREATE SCHEMA "courses";
--> statement-breakpoint
CREATE SCHEMA "notifications";
--> statement-breakpoint
CREATE SCHEMA "progress";
--> statement-breakpoint
CREATE TABLE "assessment"."answers" (
	"id" uuid PRIMARY KEY NOT NULL,
	"attempt_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"selected_option_ids" uuid[],
	"text_answer" text,
	"is_correct" boolean,
	"points_earned" numeric(5, 2),
	"feedback" text,
	"graded_at" timestamp,
	"graded_by" uuid,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "assessment"."assessments" (
	"id" uuid PRIMARY KEY NOT NULL,
	"lesson_id" uuid,
	"created_by" uuid NOT NULL,
	"title" varchar(255) NOT NULL,
	"description" text,
	"instructions" text,
	"assessment_type" varchar(20) NOT NULL,
	"duration_minutes" integer,
	"passing_score" numeric(5, 2) DEFAULT '70.0',
	"max_attempts" integer,
	"randomize_questions" boolean DEFAULT false,
	"randomize_options" boolean DEFAULT false,
	"show_correct_answers" boolean DEFAULT true,
	"show_correct_answers_after" varchar(20) DEFAULT 'submission',
	"show_score_immediately" boolean DEFAULT true,
	"require_webcam" boolean DEFAULT false,
	"prevent_copy_paste" boolean DEFAULT true,
	"available_from" timestamp,
	"available_until" timestamp,
	"is_active" boolean DEFAULT true,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "assessment_type_check" CHECK ("assessment"."assessments"."assessment_type" IN ('quiz', 'exam', 'assignment'))
);
--> statement-breakpoint
CREATE TABLE "assessment"."attempts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"assessment_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"started_at" timestamp NOT NULL,
	"submitted_at" timestamp,
	"score" numeric(5, 2),
	"max_score" numeric(5, 2),
	"passed" boolean,
	"time_spent_seconds" integer,
	"ip_address" "inet",
	"user_agent" text,
	"status" varchar(20) DEFAULT 'in_progress',
	"requires_grading" boolean DEFAULT false,
	"graded_by" uuid,
	"graded_at" timestamp,
	"feedback" text,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "status_check" CHECK ("assessment"."attempts"."status" IN ('in_progress', 'submitted', 'graded', 'abandoned'))
);
--> statement-breakpoint
CREATE TABLE "assessment"."question_options" (
	"id" uuid PRIMARY KEY NOT NULL,
	"question_id" uuid NOT NULL,
	"option_text" text NOT NULL,
	"is_correct" boolean DEFAULT false,
	"order_index" integer,
	"feedback" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "assessment"."questions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"assessment_id" uuid NOT NULL,
	"question_type" varchar(20) NOT NULL,
	"question_text" text NOT NULL,
	"explanation" text,
	"points" numeric(5, 2) DEFAULT '1.0',
	"order_index" integer,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "question_type_check" CHECK ("assessment"."questions"."question_type" IN ('multiple_choice', 'true_false', 'essay', 'fill_blank', 'matching'))
);
--> statement-breakpoint
CREATE TABLE "auth"."accounts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"account_id" uuid NOT NULL,
	"provider_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"password" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auth"."permissions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"role_id" uuid NOT NULL,
	"resource" varchar(255) NOT NULL,
	"action" varchar(255) NOT NULL,
	"condition" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auth"."roles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" varchar(255) NOT NULL,
	"description" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "roles_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "auth"."sessions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"expires_at" timestamp NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" uuid NOT NULL,
	CONSTRAINT "sessions_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "auth"."user_profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"first_name" varchar(100),
	"last_name" varchar(100),
	"bio" text,
	"avatar_url" varchar(500),
	"phone" varchar(20),
	"date_of_birth" timestamp,
	"country" varchar(2),
	"timezone" varchar(50) DEFAULT 'America/Sao_Paulo',
	"language" varchar(10) DEFAULT 'pt-BR',
	"preferences" jsonb DEFAULT '{}'::jsonb,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "auth"."user_roles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"role_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auth"."users" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "auth"."verifications" (
	"id" uuid PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "content"."files" (
	"id" uuid PRIMARY KEY NOT NULL,
	"uploaded_by" uuid NOT NULL,
	"entity_type" varchar(50),
	"entity_id" uuid,
	"original_filename" varchar(255) NOT NULL,
	"mime_type" varchar(100),
	"file_size" bigint,
	"storage_provider" varchar(20) DEFAULT 's3',
	"storage_path" varchar(500) NOT NULL,
	"storage_bucket" varchar(100),
	"public_url" varchar(1000),
	"cdn_url" varchar(1000),
	"is_video" boolean DEFAULT false,
	"duration_seconds" integer,
	"processing_status" varchar(20) DEFAULT 'uploaded',
	"processing_progress" integer DEFAULT 0,
	"checksum" varchar(64),
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "processing_status_check" CHECK ("content"."files"."processing_status" IN ('uploaded', 'processing', 'completed', 'failed'))
);
--> statement-breakpoint
CREATE TABLE "content"."processing_jobs" (
	"id" uuid PRIMARY KEY NOT NULL,
	"file_id" uuid NOT NULL,
	"job_type" varchar(50) NOT NULL,
	"status" varchar(20) DEFAULT 'queued',
	"progress" integer DEFAULT 0,
	"started_at" timestamp,
	"completed_at" timestamp,
	"worker_id" varchar(100),
	"result" jsonb DEFAULT '{}'::jsonb,
	"error" text,
	"attempts" integer DEFAULT 0,
	"max_attempts" integer DEFAULT 3,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "content"."storage_usage" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"period" varchar(7) NOT NULL,
	"total_files" integer DEFAULT 0,
	"total_size_bytes" bigint DEFAULT 0,
	"video_size_bytes" bigint DEFAULT 0,
	"document_size_bytes" bigint DEFAULT 0,
	"image_size_bytes" bigint DEFAULT 0,
	"other_size_bytes" bigint DEFAULT 0,
	"bandwidth_bytes" bigint DEFAULT 0,
	"last_calculated_at" timestamp,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "content"."subtitles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"file_id" uuid NOT NULL,
	"language" varchar(10) NOT NULL,
	"format" varchar(20) DEFAULT 'vtt',
	"storage_path" varchar(500),
	"cdn_url" varchar(1000),
	"is_auto_generated" boolean DEFAULT false,
	"is_default" boolean DEFAULT false,
	"label" varchar(100),
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "content"."thumbnails" (
	"id" uuid PRIMARY KEY NOT NULL,
	"file_id" uuid NOT NULL,
	"size" varchar(20) NOT NULL,
	"width" integer,
	"height" integer,
	"storage_path" varchar(500),
	"cdn_url" varchar(1000),
	"timestamp_seconds" integer,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "content"."video_versions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"file_id" uuid NOT NULL,
	"resolution" varchar(20) NOT NULL,
	"bitrate" integer,
	"codec" varchar(20),
	"file_size" bigint,
	"storage_path" varchar(500),
	"cdn_url" varchar(1000),
	"playlist_url" varchar(1000),
	"processing_status" varchar(20) DEFAULT 'pending',
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "courses"."categories" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" varchar(100) NOT NULL,
	"slug" varchar(100) NOT NULL,
	"parent_id" uuid,
	"description" text,
	"icon" varchar(50),
	"order_index" integer DEFAULT 0,
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "categories_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "courses"."courses" (
	"id" uuid PRIMARY KEY NOT NULL,
	"instructor_id" uuid NOT NULL,
	"category_id" uuid,
	"title" varchar(255) NOT NULL,
	"slug" varchar(255) NOT NULL,
	"short_description" text,
	"description" text,
	"thumbnail_url" varchar(500),
	"preview_video_url" varchar(500),
	"level" varchar(20),
	"language" varchar(10) DEFAULT 'pt-BR',
	"price" numeric(10, 2) DEFAULT '0',
	"currency" varchar(3) DEFAULT 'BRL',
	"discount_price" numeric(10, 2),
	"status" varchar(20) DEFAULT 'draft',
	"is_published" boolean DEFAULT false,
	"published_at" timestamp,
	"duration_minutes" integer,
	"total_lessons" integer DEFAULT 0,
	"rating" numeric(3, 2) DEFAULT '0',
	"total_reviews" integer DEFAULT 0,
	"total_enrollments" integer DEFAULT 0,
	"max_students" integer,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "courses_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "courses"."lessons" (
	"id" uuid PRIMARY KEY NOT NULL,
	"module_id" uuid,
	"title" varchar(255) NOT NULL,
	"description" text,
	"content_type" varchar(50),
	"content_url" varchar(500),
	"duration_minutes" integer,
	"order_index" integer NOT NULL,
	"is_preview" boolean DEFAULT false,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "courses"."modules" (
	"id" uuid PRIMARY KEY NOT NULL,
	"course_id" uuid,
	"title" varchar(255) NOT NULL,
	"description" text,
	"order_index" integer NOT NULL,
	"duration_minutes" integer,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "notifications"."notification_queue" (
	"id" uuid PRIMARY KEY NOT NULL,
	"batch_id" uuid,
	"priority" integer DEFAULT 0,
	"user_id" uuid NOT NULL,
	"channel" varchar(20) NOT NULL,
	"template_id" uuid,
	"data" jsonb DEFAULT '{}'::jsonb,
	"status" varchar(20) DEFAULT 'queued',
	"attempts" integer DEFAULT 0,
	"max_attempts" integer DEFAULT 3,
	"next_retry_at" timestamp,
	"processed_at" timestamp,
	"error" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "notifications"."notifications" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"type" varchar(50) NOT NULL,
	"channel" varchar(20) NOT NULL,
	"title" varchar(255),
	"message" text,
	"data" jsonb DEFAULT '{}'::jsonb,
	"status" varchar(20) DEFAULT 'pending',
	"sent_at" timestamp,
	"read_at" timestamp,
	"clicked_at" timestamp,
	"attempts" integer DEFAULT 0,
	"last_error" text,
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "channel_check" CHECK ("notifications"."notifications"."channel" IN ('email', 'push', 'in_app', 'sms')),
	CONSTRAINT "status_check" CHECK ("notifications"."notifications"."status" IN ('pending', 'sent', 'failed', 'read'))
);
--> statement-breakpoint
CREATE TABLE "notifications"."preferences" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"email_enabled" boolean DEFAULT true,
	"push_enabled" boolean DEFAULT true,
	"sms_enabled" boolean DEFAULT false,
	"preferences" jsonb DEFAULT '{}'::jsonb,
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "notifications"."scheduled" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"notification_type" varchar(50),
	"scheduled_for" timestamp NOT NULL,
	"template_id" uuid,
	"data" jsonb DEFAULT '{}'::jsonb,
	"status" varchar(20) DEFAULT 'pending',
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "status_check" CHECK ("notifications"."scheduled"."status" IN ('pending', 'sent', 'cancelled'))
);
--> statement-breakpoint
CREATE TABLE "notifications"."templates" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" varchar(100) NOT NULL,
	"description" text,
	"channel" varchar(20),
	"subject" varchar(255),
	"body_html" text,
	"body_text" text,
	"push_title" varchar(100),
	"push_body" varchar(255),
	"variables" jsonb DEFAULT '[]'::jsonb,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "templates_name_unique" UNIQUE("name"),
	CONSTRAINT "channel_check" CHECK ("notifications"."templates"."channel" IN ('email', 'push', 'in_app', 'sms'))
);
--> statement-breakpoint
CREATE TABLE "progress"."enrollments" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"course_id" uuid NOT NULL,
	"enrolled_at" timestamp DEFAULT now(),
	"started_at" timestamp,
	"completed_at" timestamp,
	"last_accessed_at" timestamp,
	"status" varchar(20) DEFAULT 'enrolled',
	"progress_percentage" numeric(5, 2) DEFAULT '0',
	"time_spent_seconds" integer DEFAULT 0,
	"certificate_issued" boolean DEFAULT false,
	"certificate_url" varchar(500),
	"certificate_issued_at" timestamp,
	"payment_status" varchar(20),
	"payment_id" uuid,
	"amount_paid" numeric(10, 2),
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "progress"."lesson_progress" (
	"id" uuid PRIMARY KEY NOT NULL,
	"enrollment_id" uuid,
	"user_id" uuid NOT NULL,
	"lesson_id" uuid NOT NULL,
	"status" varchar(20) DEFAULT 'not_started',
	"progress_percentage" numeric(5, 2) DEFAULT '0',
	"last_position_seconds" integer DEFAULT 0,
	"time_spent_seconds" integer DEFAULT 0,
	"attempts" integer DEFAULT 0,
	"started_at" timestamp,
	"completed_at" timestamp,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "assessment"."answers" ADD CONSTRAINT "answers_attempt_id_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "assessment"."attempts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment"."answers" ADD CONSTRAINT "answers_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "assessment"."questions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment"."attempts" ADD CONSTRAINT "attempts_assessment_id_assessments_id_fk" FOREIGN KEY ("assessment_id") REFERENCES "assessment"."assessments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment"."question_options" ADD CONSTRAINT "question_options_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "assessment"."questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment"."questions" ADD CONSTRAINT "questions_assessment_id_assessments_id_fk" FOREIGN KEY ("assessment_id") REFERENCES "assessment"."assessments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth"."accounts" ADD CONSTRAINT "accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth"."permissions" ADD CONSTRAINT "permissions_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "auth"."roles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth"."sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth"."user_profiles" ADD CONSTRAINT "user_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth"."user_roles" ADD CONSTRAINT "user_roles_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "auth"."roles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content"."processing_jobs" ADD CONSTRAINT "processing_jobs_file_id_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "content"."files"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content"."subtitles" ADD CONSTRAINT "subtitles_file_id_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "content"."files"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content"."thumbnails" ADD CONSTRAINT "thumbnails_file_id_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "content"."files"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content"."video_versions" ADD CONSTRAINT "video_versions_file_id_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "content"."files"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "courses"."courses" ADD CONSTRAINT "courses_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "courses"."categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "courses"."lessons" ADD CONSTRAINT "lessons_module_id_modules_id_fk" FOREIGN KEY ("module_id") REFERENCES "courses"."modules"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "courses"."modules" ADD CONSTRAINT "modules_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "courses"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications"."notification_queue" ADD CONSTRAINT "notification_queue_template_id_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "notifications"."templates"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications"."scheduled" ADD CONSTRAINT "scheduled_template_id_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "notifications"."templates"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progress"."lesson_progress" ADD CONSTRAINT "lesson_progress_enrollment_id_enrollments_id_fk" FOREIGN KEY ("enrollment_id") REFERENCES "progress"."enrollments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_answers_attempt" ON "assessment"."answers" USING btree ("attempt_id");--> statement-breakpoint
CREATE INDEX "idx_answers_question" ON "assessment"."answers" USING btree ("question_id");--> statement-breakpoint
CREATE INDEX "idx_assessments_lesson" ON "assessment"."assessments" USING btree ("lesson_id");--> statement-breakpoint
CREATE INDEX "idx_assessments_active" ON "assessment"."assessments" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "idx_attempts_user" ON "assessment"."attempts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_attempts_assessment" ON "assessment"."attempts" USING btree ("assessment_id");--> statement-breakpoint
CREATE INDEX "idx_attempts_status" ON "assessment"."attempts" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_options_question" ON "assessment"."question_options" USING btree ("question_id","order_index");--> statement-breakpoint
CREATE INDEX "idx_questions_assessment" ON "assessment"."questions" USING btree ("assessment_id","order_index");--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "auth"."accounts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "auth"."sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "auth"."verifications" USING btree ("identifier");--> statement-breakpoint
CREATE INDEX "idx_files_entity" ON "content"."files" USING btree ("entity_type","entity_id");--> statement-breakpoint
CREATE INDEX "idx_files_uploaded_by" ON "content"."files" USING btree ("uploaded_by");--> statement-breakpoint
CREATE INDEX "idx_files_status" ON "content"."files" USING btree ("processing_status");--> statement-breakpoint
CREATE INDEX "idx_files_video" ON "content"."files" USING btree ("is_video") WHERE "content"."files"."is_video" = true;--> statement-breakpoint
CREATE INDEX "idx_jobs_file" ON "content"."processing_jobs" USING btree ("file_id");--> statement-breakpoint
CREATE INDEX "idx_jobs_status" ON "content"."processing_jobs" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_jobs_type" ON "content"."processing_jobs" USING btree ("job_type","status");--> statement-breakpoint
CREATE INDEX "idx_storage_usage_user_period" ON "content"."storage_usage" USING btree ("user_id","period");--> statement-breakpoint
CREATE INDEX "idx_subtitles_file" ON "content"."subtitles" USING btree ("file_id");--> statement-breakpoint
CREATE INDEX "idx_subtitles_language" ON "content"."subtitles" USING btree ("file_id","language");--> statement-breakpoint
CREATE INDEX "idx_subtitles_default" ON "content"."subtitles" USING btree ("file_id") WHERE "content"."subtitles"."is_default" = true;--> statement-breakpoint
CREATE INDEX "idx_thumbnails_file" ON "content"."thumbnails" USING btree ("file_id");--> statement-breakpoint
CREATE INDEX "idx_thumbnails_size" ON "content"."thumbnails" USING btree ("file_id","size");--> statement-breakpoint
CREATE INDEX "idx_video_versions_file" ON "content"."video_versions" USING btree ("file_id");--> statement-breakpoint
CREATE INDEX "idx_video_versions_resolution" ON "content"."video_versions" USING btree ("file_id","resolution");--> statement-breakpoint
CREATE INDEX "idx_courses_instructor" ON "courses"."courses" USING btree ("instructor_id");--> statement-breakpoint
CREATE INDEX "idx_courses_category" ON "courses"."courses" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "idx_courses_published" ON "courses"."courses" USING btree ("is_published","published_at");--> statement-breakpoint
CREATE INDEX "idx_courses_slug" ON "courses"."courses" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "idx_lessons_module" ON "courses"."lessons" USING btree ("module_id","order_index");--> statement-breakpoint
CREATE INDEX "idx_modules_course" ON "courses"."modules" USING btree ("course_id","order_index");--> statement-breakpoint
CREATE INDEX "idx_queue_status" ON "notifications"."notification_queue" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_queue_priority" ON "notifications"."notification_queue" USING btree ("priority","created_at");--> statement-breakpoint
CREATE INDEX "idx_queue_retry" ON "notifications"."notification_queue" USING btree ("next_retry_at") WHERE "notifications"."notification_queue"."status" = 'queued' AND "notifications"."notification_queue"."next_retry_at" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_notifications_user" ON "notifications"."notifications" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_notifications_status" ON "notifications"."notifications" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_notifications_type" ON "notifications"."notifications" USING btree ("type");--> statement-breakpoint
CREATE INDEX "idx_scheduled_time" ON "notifications"."scheduled" USING btree ("scheduled_for") WHERE "notifications"."scheduled"."status" = 'pending';--> statement-breakpoint
CREATE INDEX "idx_scheduled_user" ON "notifications"."scheduled" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_templates_name" ON "notifications"."templates" USING btree ("name");--> statement-breakpoint
CREATE INDEX "idx_templates_active" ON "notifications"."templates" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "idx_enrollments_user" ON "progress"."enrollments" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_enrollments_course" ON "progress"."enrollments" USING btree ("course_id");--> statement-breakpoint
CREATE INDEX "idx_enrollments_status" ON "progress"."enrollments" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_enrollments_unique" ON "progress"."enrollments" USING btree ("user_id","course_id");--> statement-breakpoint
CREATE INDEX "idx_lesson_progress_user" ON "progress"."lesson_progress" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_lesson_progress_enrollment" ON "progress"."lesson_progress" USING btree ("enrollment_id");--> statement-breakpoint
CREATE INDEX "idx_lesson_progress_unique" ON "progress"."lesson_progress" USING btree ("user_id","lesson_id");