CREATE TYPE "public"."corporate_travel_type" AS ENUM('domestic', 'international', 'group', 'event', 'custom');--> statement-breakpoint
CREATE TYPE "public"."enquiry_status" AS ENUM('new', 'in_progress', 'quoted', 'closed');--> statement-breakpoint
CREATE TYPE "public"."organisation_type" AS ENUM('company', 'government', 'ngo', 'education', 'other');--> statement-breakpoint
CREATE TABLE "enquiries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reference" text NOT NULL,
	"status" "enquiry_status" DEFAULT 'new' NOT NULL,
	"organisation_name" text NOT NULL,
	"organisation_type" "organisation_type" NOT NULL,
	"contact_name" text NOT NULL,
	"job_title" text,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"travel_type" "corporate_travel_type" NOT NULL,
	"destination" text NOT NULL,
	"depart_on" date,
	"return_on" date,
	"travellers" integer NOT NULL,
	"details" text NOT NULL,
	"locale" text DEFAULT 'en' NOT NULL,
	"user_id" uuid,
	"handled_by_id" uuid,
	"staff_note" text,
	"submission_key" uuid NOT NULL,
	"ip" "inet",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "enquiries_reference_unique" UNIQUE("reference"),
	CONSTRAINT "enquiries_submissionKey_unique" UNIQUE("submission_key"),
	CONSTRAINT "enquiries_travellers_check" CHECK ("enquiries"."travellers" between 1 and 9999),
	CONSTRAINT "enquiries_dates_check" CHECK ("enquiries"."depart_on" is null or "enquiries"."return_on" is null or "enquiries"."return_on" >= "enquiries"."depart_on")
);
--> statement-breakpoint
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_handled_by_id_users_id_fk" FOREIGN KEY ("handled_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "enquiries_status_created_at_index" ON "enquiries" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "enquiries_ip_created_at_index" ON "enquiries" USING btree ("ip","created_at");