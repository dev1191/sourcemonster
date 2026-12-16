import { desc, eq } from "drizzle-orm";
import { db } from "../lib/db";
import { orders, products, productPricingPlans } from "../lib/db/schema";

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
      projectTitle: products.title,
      projectSlug: products.slug,
      paddleTransactionId: orders.paddleTransactionId,
      emailSent: orders.emailSent,
      createdAt: orders.createdAt,
      completedAt: orders.completedAt,
    })
    .from(orders)
    .innerJoin(products, eq(products.id, orders.projectId))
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
      projectTitle: products.title,
      projectSlug: products.slug,
      paddlePriceId: ProductPricingPlans.paddlePriceId,
      paddleTransactionId: orders.paddleTransactionId,
      downloadUrl: orders.downloadUrl,
      emailSent: orders.emailSent,
      createdAt: orders.createdAt,
      completedAt: orders.completedAt,
    })
    .from(orders)
    .innerJoin(products, eq(products.id, orders.projectId))
    .leftJoin(
      ProductPricingPlans,
      eq(ProductPricingPlans.paddlePriceId, orders.priceId)
    )
    .where(eq(orders.orderNumber, orderNumber))
    .limit(1);

  return result ?? null;
}

export async function deleteOrderById(id: string) {
  await db.delete(orders).where(eq(orders.id, id));
}

