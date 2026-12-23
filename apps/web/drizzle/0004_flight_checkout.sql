CREATE TYPE "public"."discount_kind" AS ENUM('percent', 'amount');--> statement-breakpoint
CREATE TYPE "public"."traveller_type" AS ENUM('adult', 'child', 'infant');--> statement-breakpoint
CREATE TABLE "promotions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"description" text NOT NULL,
	"kind" "discount_kind" NOT NULL,
	"value" integer NOT NULL,
	"product_type" "product_type",
	"min_spend" bigint,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"max_uses" integer,
	"used_count" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "promotions_code_unique" UNIQUE("code"),
	CONSTRAINT "promotions_value_check" CHECK ("promotions"."value" > 0 and ("promotions"."kind" = 'amount' or "promotions"."value" <= 100)),
	CONSTRAINT "promotions_uses_check" CHECK ("promotions"."used_count" >= 0 and ("promotions"."max_uses" is null or "promotions"."used_count" <= "promotions"."max_uses")),
	CONSTRAINT "promotions_dates_check" CHECK ("promotions"."ends_on" >= "promotions"."starts_on")
);
--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "promotion_id" uuid;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "discount_amount" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "travellers" ADD COLUMN "title" text;--> statement-breakpoint
ALTER TABLE "travellers" ADD COLUMN "given_names" text;--> statement-breakpoint
ALTER TABLE "travellers" ADD COLUMN "surname" text;--> statement-breakpoint
ALTER TABLE "travellers" ADD COLUMN "type" "traveller_type";--> statement-breakpoint
ALTER TABLE "travellers" ADD COLUMN "gender" text;--> statement-breakpoint
ALTER TABLE "travellers" ADD COLUMN "ticket_number" text;--> statement-breakpoint
ALTER TABLE "promotions" ADD CONSTRAINT "promotions_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_promotion_id_promotions_id_fk" FOREIGN KEY ("promotion_id") REFERENCES "public"."promotions"("id") ON DELETE no action ON UPDATE no action;