CREATE TABLE "courses"."prerequisites" (
	"course_id" uuid NOT NULL,
	"prerequisite_course_id" uuid NOT NULL,
	"is_required" boolean DEFAULT true,
	CONSTRAINT "prerequisites_course_id_prerequisite_course_id_pk" PRIMARY KEY("course_id","prerequisite_course_id"),
	CONSTRAINT "prerequisites_different_course_check" CHECK ("courses"."prerequisites"."course_id" != "courses"."prerequisites"."prerequisite_course_id")
);
--> statement-breakpoint
CREATE TABLE "courses"."reviews" (
	"id" uuid PRIMARY KEY NOT NULL,
	"course_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"rating" integer NOT NULL,
	"comment" text,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "reviews_rating_check" CHECK ("courses"."reviews"."rating" >= 1 AND "courses"."reviews"."rating" <= 5)
);
--> statement-breakpoint
CREATE TABLE "courses"."tags" (
	"course_id" uuid NOT NULL,
	"tag" varchar(50) NOT NULL,
	CONSTRAINT "tags_course_id_tag_pk" PRIMARY KEY("course_id","tag")
);
--> statement-breakpoint
ALTER TABLE "courses"."lessons" ALTER COLUMN "module_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "courses"."modules" ALTER COLUMN "course_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "courses"."prerequisites" ADD CONSTRAINT "prerequisites_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "courses"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "courses"."prerequisites" ADD CONSTRAINT "prerequisites_prerequisite_course_id_courses_id_fk" FOREIGN KEY ("prerequisite_course_id") REFERENCES "courses"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "courses"."reviews" ADD CONSTRAINT "reviews_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "courses"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "courses"."tags" ADD CONSTRAINT "tags_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "courses"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_reviews_course" ON "courses"."reviews" USING btree ("course_id");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_reviews_course_user" ON "courses"."reviews" USING btree ("course_id","user_id");--> statement-breakpoint
ALTER TABLE "courses"."courses" ADD CONSTRAINT "courses_level_check" CHECK ("courses"."courses"."level" IS NULL OR "courses"."courses"."level" IN ('beginner', 'intermediate', 'advanced'));--> statement-breakpoint
ALTER TABLE "courses"."courses" ADD CONSTRAINT "courses_status_check" CHECK ("courses"."courses"."status" IS NULL OR "courses"."courses"."status" IN ('draft', 'published', 'archived'));