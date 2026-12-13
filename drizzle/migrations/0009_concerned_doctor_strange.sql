ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "price" numeric(10, 2);
--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "sale_price" numeric(10, 2);
--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "paddle_price_id" varchar(120);
