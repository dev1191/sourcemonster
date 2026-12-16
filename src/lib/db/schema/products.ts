import { pgTable, uuid, varchar, text, boolean, integer, numeric, jsonb, timestamp } from "drizzle-orm/pg-core";
import { media } from "./media";

export interface ProductPricingPlan {
  name: string;
  subtitle?: string;
  price: string;
  salePrice?: string;
  paddlePriceId?: string;
  features: string[];
  isPopular?: boolean;
}

export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  slug: varchar("slug", { length: 255 }).notNull().unique(),
  shortDescription: text("short_description").notNull(),
  description: text("description").notNull(),
  thumbnailMediaId: uuid("thumbnail_media_id").references(() => media.id, { onDelete: "set null" }),
  /** Direct website regular price in USD. */
  price: numeric("price", { precision: 10, scale: 2 }),
  /** Optional discounted / sale price in USD (for Paddle checkout). */
  salePrice: numeric("sale_price", { precision: 10, scale: 2 }),
  /** Paddle Price ID (e.g. pri_01...) for direct website checkout. */
  paddlePriceId: varchar("paddle_price_id", { length: 120 }),
  demoUrl: text("demo_url"),
  documentationUrl: text("documentation_url"),
  version: varchar("version", { length: 50 }),
  technologies: jsonb("technologies").$type<string[]>().notNull().default([]),
  features: text("features"),
  status: varchar("status", { length: 20 }).notNull().default("draft"),
  isFeatured: boolean("is_featured").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  seoTitle: text("seo_title"),
  seoDescription: text("seo_description"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const productMedia = pgTable("product_media", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  mediaId: uuid("media_id")
    .notNull()
    .references(() => media.id, { onDelete: "cascade" }),
  caption: text("caption"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const productChangeLog = pgTable("product_change_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  version: varchar("version", { length: 50 }),
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const productPricingPlans = pgTable("product_pricing_plans", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  subtitle: text("subtitle"),
  price: numeric("price", { precision: 10, scale: 2 }).notNull(),
  salePrice: numeric("sale_price", { precision: 10, scale: 2 }),
  paddlePriceId: varchar("paddle_price_id", { length: 120 }),
  features: jsonb("features").$type<string[]>().notNull().default([]),
  isPopular: boolean("is_popular").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;
export type ProductMedia = typeof productMedia.$inferSelect;
export type ProductChangeLog = typeof productChangeLog.$inferSelect;
export type NewProductChangeLog = typeof productChangeLog.$inferInsert;
export type NewProductMedia = typeof productMedia.$inferInsert;

// ── Product Add-ons / Modules ────────────────────────────────────────────────
// Optional separately-purchasable or free modules that belong to a product.
export const productAddons = pgTable("product_addons", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  thumbnailMediaId: uuid("thumbnail_media_id").references(() => media.id, { onDelete: "set null" }),
  /** Decimal price in USD. NULL means free or contact-for-price. */
  price: numeric("price", { precision: 10, scale: 2 }),
  /** If true the addon is free. Overrides price display. */
  isFree: boolean("is_free").notNull().default(false),
  /** External buy link (e.g. CodeCanyon, Gumroad). */
  buyUrl: text("buy_url"),
  /** Live-demo / preview link. */
  demoUrl: text("demo_url"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const productAddonMedia = pgTable("product_addon_media", {
  id: uuid("id").primaryKey().defaultRandom(),
  addonId: uuid("addon_id")
    .notNull()
    .references(() => productAddons.id, { onDelete: "cascade" }),
  mediaId: uuid("media_id")
    .notNull()
    .references(() => media.id, { onDelete: "cascade" }),
  caption: text("caption"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const productAddonChangeLog = pgTable("product_addon_change_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  addonId: uuid("addon_id")
    .notNull()
    .references(() => productAddons.id, { onDelete: "cascade" }),
  version: varchar("version", { length: 50 }),
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type ProductAddon = typeof productAddons.$inferSelect;
export type NewProductAddon = typeof productAddons.$inferInsert;
export type ProductAddonMedia = typeof productAddonMedia.$inferSelect;
export type ProductAddonChangeLog = typeof productAddonChangeLog.$inferSelect;
export type NewProductAddonChangeLog = typeof productAddonChangeLog.$inferInsert;
export type NewProductAddonMedia = typeof productAddonMedia.$inferInsert;

// Aliases for seamless backward compatibility during transition
export const projects = products;
export const projectMedia = productMedia;
export const projectChangeLog = productChangeLog;
export const ProductPricingPlans = productPricingPlans;
export const projectAddons = productAddons;
export const projectAddonMedia = productAddonMedia;
export const projectAddonChangeLog = productAddonChangeLog;

export type Project = Product;
export type NewProject = NewProduct;
export type ProjectMedia = ProductMedia;
export type ProjectChangeLog = ProductChangeLog;
export type NewProjectChangeLog = NewProductChangeLog;
export type NewProjectMedia = NewProductMedia;
export type ProjectAddon = ProductAddon;
export type NewProjectAddon = NewProductAddon;
export type ProjectAddonMedia = ProductAddonMedia;
export type ProjectAddonChangeLog = ProductAddonChangeLog;
export type NewProjectAddonChangeLog = NewProductAddonChangeLog;
export type NewProjectAddonMedia = NewProductAddonMedia;

