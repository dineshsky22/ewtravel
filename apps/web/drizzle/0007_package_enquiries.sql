CREATE TYPE "public"."enquiry_kind" AS ENUM('corporate', 'package');--> statement-breakpoint
ALTER TABLE "enquiries" ALTER COLUMN "organisation_name" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "enquiries" ALTER COLUMN "organisation_type" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "enquiries" ALTER COLUMN "travel_type" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "enquiries" ADD COLUMN "kind" "enquiry_kind" DEFAULT 'corporate' NOT NULL;--> statement-breakpoint
ALTER TABLE "enquiries" ADD COLUMN "product_id" uuid;--> statement-breakpoint
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_corporate_check" CHECK ("enquiries"."kind" <> 'corporate' or ("enquiries"."organisation_name" is not null and "enquiries"."organisation_type" is not null and "enquiries"."travel_type" is not null));--> statement-breakpoint
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_package_check" CHECK ("enquiries"."kind" <> 'package' or "enquiries"."product_id" is not null);