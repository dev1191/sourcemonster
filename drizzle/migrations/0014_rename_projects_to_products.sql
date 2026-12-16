-- Rename projects table and related tables to products
ALTER TABLE "projects" RENAME TO "products";
ALTER TABLE "project_media" RENAME TO "product_media";
ALTER TABLE "project_change_logs" RENAME TO "product_change_logs";
ALTER TABLE "project_pricing_plans" RENAME TO "product_pricing_plans";
ALTER TABLE "project_addons" RENAME TO "product_addons";
ALTER TABLE "project_addon_media" RENAME TO "product_addon_media";
ALTER TABLE "project_addon_change_logs" RENAME TO "product_addon_change_logs";

-- Rename foreign key constraints if needed (PostgreSQL auto-handles most, but explicit is safer)
-- Foreign keys referencing products.id will be automatically updated by the table rename
