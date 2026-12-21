CREATE TYPE "public"."content_kind" AS ENUM('banner', 'destination', 'offer', 'reason', 'testimonial', 'article');--> statement-breakpoint
CREATE TABLE "content_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "content_kind" NOT NULL,
	"status" "product_status" DEFAULT 'draft' NOT NULL,
	"title_en" text NOT NULL,
	"title_ms" text,
	"summary_en" text,
	"summary_ms" text,
	"body_en" text,
	"body_ms" text,
	"slug" text,
	"image_file_id" uuid,
	"link_url" text,
	"position" integer DEFAULT 0 NOT NULL,
	"publish_at" timestamp with time zone,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "content_items_slug_unique" UNIQUE("slug"),
	CONSTRAINT "content_items_dates_check" CHECK ("content_items"."publish_at" is null or "content_items"."expires_at" is null or "content_items"."expires_at" > "content_items"."publish_at"),
	CONSTRAINT "content_items_article_slug_check" CHECK ("content_items"."kind" <> 'article' or "content_items"."slug" is not null)
);
--> statement-breakpoint
CREATE TABLE "site_settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_by_id" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "booking_cases" ADD COLUMN "requested_by_id" uuid;--> statement-breakpoint
ALTER TABLE "booking_cases" ADD COLUMN "resolution" text;--> statement-breakpoint
ALTER TABLE "booking_cases" ADD COLUMN "closed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "submission_key" text;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "customer_note" text;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "image_file_id" uuid;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "is_featured" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "featured_position" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "content_items" ADD CONSTRAINT "content_items_image_file_id_files_id_fk" FOREIGN KEY ("image_file_id") REFERENCES "public"."files"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_updated_by_id_users_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "content_items_kind_status_position_index" ON "content_items" USING btree ("kind","status","position");--> statement-breakpoint
ALTER TABLE "booking_cases" ADD CONSTRAINT "booking_cases_requested_by_id_users_id_fk" FOREIGN KEY ("requested_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_image_file_id_files_id_fk" FOREIGN KEY ("image_file_id") REFERENCES "public"."files"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "booking_cases_one_active_key" ON "booking_cases" USING btree ("booking_id","kind") WHERE "booking_cases"."status" in ('open', 'in_progress');--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_submissionKey_unique" UNIQUE("submission_key");--> statement-breakpoint
-- The three "Why book with us" cards that were fixed in the code. Staff can now edit or remove them.
INSERT INTO "content_items" ("kind", "status", "title_en", "title_ms", "summary_en", "summary_ms", "position") VALUES
	('reason', 'published', 'Pay your way', 'Bayar cara anda', 'Pay by card, FPX online banking or GrabPay. Payments are processed securely by Stripe.', 'Bayar dengan kad, perbankan dalam talian FPX atau GrabPay. Pembayaran diproses dengan selamat oleh Stripe.', 1),
	('reason', 'published', 'Deposits for holidays', 'Deposit untuk percutian', 'Hold a package with a deposit and pay the balance later, all from your account.', 'Tempah pakej dengan deposit dan bayar bakinya kemudian, semuanya dari akaun anda.', 2),
	('reason', 'published', 'Everything in one account', 'Semua dalam satu akaun', 'See your bookings, download vouchers and ask for changes in one place.', 'Lihat tempahan, muat turun baucar dan minta perubahan di satu tempat.', 3);
