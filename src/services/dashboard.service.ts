import { db } from "../lib/db";
import { products, leads } from "../lib/db/schema";
import { desc, eq, count } from "drizzle-orm";
import { logger } from "../lib/logger";

export interface DashboardMetrics {
  totalProductsCount: number;
  publishedProductsCount: number;
  totalProductsCount: number;
  publishedProductsCount: number;
  totalLeadsCount: number;
  newLeadsCount: number;
  recentProducts: Array<typeof products.$inferSelect>;
  recentProducts: Array<typeof products.$inferSelect>;
  recentLeads: Array<typeof leads.$inferSelect>;
}

export async function getDashboardMetrics(): Promise<DashboardMetrics> {
  try {
    const [productsCountRes] = await db.select({ value: count() }).from(products);
    const totalProjectsCount = productsCountRes?.value ?? 0;

    const [publishedRes] = await db
      .select({ value: count() })
      .from(products)
      .where(eq(products.status, "published"));
    const publishedProjectsCount = publishedRes?.value ?? 0;

    const [leadsCountRes] = await db.select({ value: count() }).from(leads);
    const totalLeadsCount = leadsCountRes?.value ?? 0;

    const [newLeadsRes] = await db
      .select({ value: count() })
      .from(leads)
      .where(eq(leads.status, "new"));
    const newLeadsCount = newLeadsRes?.value ?? 0;

    const recentProjects = await db
      .select()
      .from(products)
      .orderBy(desc(products.updatedAt))
      .limit(5);

    const recentLeads = await db
      .select()
      .from(leads)
      .orderBy(desc(leads.createdAt))
      .limit(5);

    return {
      totalProductsCount,
      publishedProductsCount,
      totalLeadsCount,
      newLeadsCount,
      recentProducts,
      recentLeads,
    };
  } catch (error) {
    logger.error("[DashboardService] Failed to load dashboard metrics", error, {
      service: "dashboard.service",
      action: "getDashboardMetrics",
    });
    return {
      totalProductsCount: 0,
      publishedProductsCount: 0,
      totalLeadsCount: 0,
      newLeadsCount: 0,
      recentProducts: [],
      recentLeads: [],
    };
  }
}

