ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "pricing_plans" jsonb DEFAULT '[]'::jsonb NOT NULL;
