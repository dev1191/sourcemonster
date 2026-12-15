import { desc, eq } from "drizzle-orm";
import { db } from "../lib/db";
import { orders, projects, projectPricingPlans } from "../lib/db/schema";

export async function getOrders() {
  return db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      status: orders.status,
      customerName: orders.customerName,
      customerEmail: orders.customerEmail,
      amount: orders.amount,
      currency: orders.currency,
      projectTitle: projects.title,
      projectSlug: projects.slug,
      paddleTransactionId: orders.paddleTransactionId,
      emailSent: orders.emailSent,
      createdAt: orders.createdAt,
      completedAt: orders.completedAt,
    })
    .from(orders)
    .innerJoin(projects, eq(projects.id, orders.projectId))
    .orderBy(desc(orders.createdAt));
}

export async function getOrderByNumber(orderNumber: string) {
  const [result] = await db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      status: orders.status,
      customerName: orders.customerName,
      customerEmail: orders.customerEmail,
      customerWhatsApp: orders.customerWhatsApp,
      customerCountry: orders.customerCountry,
      customerAddress: orders.customerAddress,
      amount: orders.amount,
      currency: orders.currency,
      projectTitle: projects.title,
      projectSlug: projects.slug,
      paddlePriceId: projectPricingPlans.paddlePriceId,
      paddleTransactionId: orders.paddleTransactionId,
      downloadUrl: orders.downloadUrl,
      emailSent: orders.emailSent,
      createdAt: orders.createdAt,
      completedAt: orders.completedAt,
    })
    .from(orders)
    .innerJoin(projects, eq(projects.id, orders.projectId))
    .leftJoin(
      projectPricingPlans,
      eq(projectPricingPlans.paddlePriceId, orders.priceId)
    )
    .where(eq(orders.orderNumber, orderNumber))
    .limit(1);

  return result ?? null;
}

export async function deleteOrderById(id: string) {
  await db.delete(orders).where(eq(orders.id, id));
}
