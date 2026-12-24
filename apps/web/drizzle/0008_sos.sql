CREATE TYPE "public"."sos_service" AS ENUM('general', 'police', 'ambulance', 'fire', 'tourist_police', 'other');--> statement-breakpoint
CREATE TABLE "embassies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"country_code" text NOT NULL,
	"name" text NOT NULL,
	"city" text NOT NULL,
	"address" text,
	"phone" text,
	"emergency_phone" text,
	"email" text,
	"website" text,
	"source_name" text,
	"source_url" text,
	"verified_on" date,
	"is_published" boolean DEFAULT false NOT NULL,
	"updated_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "embassies_verified_check" CHECK (not "embassies"."is_published" or ("embassies"."source_name" is not null and "embassies"."source_url" is not null and "embassies"."verified_on" is not null))
);
--> statement-breakpoint
CREATE TABLE "emergency_contacts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"country_code" text NOT NULL,
	"service" "sos_service" NOT NULL,
	"label" text NOT NULL,
	"number" text NOT NULL,
	"note" text,
	"source_name" text,
	"source_url" text,
	"verified_on" date,
	"is_published" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"updated_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "emergency_contacts_verified_check" CHECK (not "emergency_contacts"."is_published" or ("emergency_contacts"."source_name" is not null and "emergency_contacts"."source_url" is not null and "emergency_contacts"."verified_on" is not null))
);
--> statement-breakpoint
CREATE TABLE "sos_countries" (
	"code" text PRIMARY KEY NOT NULL,
	"safety_info" text DEFAULT '' NOT NULL,
	"safety_info_ms" text DEFAULT '' NOT NULL,
	"is_published" boolean DEFAULT false NOT NULL,
	"updated_by_id" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sos_countries_code_check" CHECK ("sos_countries"."code" ~ '^[A-Z]{2}$')
);
--> statement-breakpoint
ALTER TABLE "embassies" ADD CONSTRAINT "embassies_country_code_sos_countries_code_fk" FOREIGN KEY ("country_code") REFERENCES "public"."sos_countries"("code") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "embassies" ADD CONSTRAINT "embassies_updated_by_id_users_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "emergency_contacts" ADD CONSTRAINT "emergency_contacts_country_code_sos_countries_code_fk" FOREIGN KEY ("country_code") REFERENCES "public"."sos_countries"("code") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "emergency_contacts" ADD CONSTRAINT "emergency_contacts_updated_by_id_users_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sos_countries" ADD CONSTRAINT "sos_countries_updated_by_id_users_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "embassies_country_code_index" ON "embassies" USING btree ("country_code");--> statement-breakpoint
CREATE INDEX "emergency_contacts_country_code_sort_order_index" ON "emergency_contacts" USING btree ("country_code","sort_order");