CREATE TABLE "progress"."certificates" (
	"id" uuid PRIMARY KEY NOT NULL,
	"enrollment_id" uuid,
	"user_id" uuid NOT NULL,
	"course_id" uuid NOT NULL,
	"certificate_number" varchar(50) NOT NULL,
	"issued_at" timestamp DEFAULT now(),
	"pdf_url" varchar(500),
	"verification_code" varchar(100),
	"metadata" jsonb DEFAULT '{}'::jsonb
);
--> statement-breakpoint
CREATE TABLE "progress"."progress_events" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"lesson_id" uuid NOT NULL,
	"enrollment_id" uuid,
	"event_type" varchar(50),
	"position_seconds" integer,
	"session_id" uuid,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "progress_events_event_type_check" CHECK ("progress"."progress_events"."event_type" IS NULL OR "progress"."progress_events"."event_type" IN ('started', 'heartbeat', 'paused', 'resumed', 'completed', 'bookmarked'))
);
--> statement-breakpoint
DROP INDEX "progress"."idx_enrollments_unique";--> statement-breakpoint
DROP INDEX "progress"."idx_lesson_progress_unique";--> statement-breakpoint
ALTER TABLE "progress"."certificates" ADD CONSTRAINT "certificates_enrollment_id_enrollments_id_fk" FOREIGN KEY ("enrollment_id") REFERENCES "progress"."enrollments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progress"."progress_events" ADD CONSTRAINT "progress_events_enrollment_id_enrollments_id_fk" FOREIGN KEY ("enrollment_id") REFERENCES "progress"."enrollments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "idx_certificates_user_course" ON "progress"."certificates" USING btree ("user_id","course_id");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_certificates_number" ON "progress"."certificates" USING btree ("certificate_number");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_certificates_verification" ON "progress"."certificates" USING btree ("verification_code");--> statement-breakpoint
CREATE INDEX "idx_progress_events_user" ON "progress"."progress_events" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_progress_events_lesson" ON "progress"."progress_events" USING btree ("lesson_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_enrollments_unique" ON "progress"."enrollments" USING btree ("user_id","course_id");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_lesson_progress_unique" ON "progress"."lesson_progress" USING btree ("user_id","lesson_id");--> statement-breakpoint
ALTER TABLE "progress"."enrollments" ADD CONSTRAINT "enrollments_status_check" CHECK ("progress"."enrollments"."status" IS NULL OR "progress"."enrollments"."status" IN ('enrolled', 'in_progress', 'completed', 'dropped', 'expired'));--> statement-breakpoint
ALTER TABLE "progress"."enrollments" ADD CONSTRAINT "enrollments_progress_percentage_check" CHECK ("progress"."enrollments"."progress_percentage" >= 0 AND "progress"."enrollments"."progress_percentage" <= 100);--> statement-breakpoint
ALTER TABLE "progress"."lesson_progress" ADD CONSTRAINT "lesson_progress_status_check" CHECK ("progress"."lesson_progress"."status" IS NULL OR "progress"."lesson_progress"."status" IN ('not_started', 'in_progress', 'completed'));--> statement-breakpoint
ALTER TABLE "progress"."lesson_progress" ADD CONSTRAINT "lesson_progress_progress_percentage_check" CHECK ("progress"."lesson_progress"."progress_percentage" >= 0 AND "progress"."lesson_progress"."progress_percentage" <= 100);