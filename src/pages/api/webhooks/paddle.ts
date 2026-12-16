import type { APIRoute } from "astro";
import { EventName } from "@paddle/paddle-node-sdk";
import { Resend } from "resend";
import { and, eq } from "drizzle-orm";
import { db } from "../../../lib/db";
import {
  ProductPricingPlans,
  projects,
  paddleWebhookEvents,
  orders,
} from "../../../lib/db/schema";
import { getPaddleClient } from "../../../lib/paddle";
import { logger } from "../../../lib/logger";

const resendApiKey = process.env.RESEND_API_KEY || "";
const resend = resendApiKey ? new Resend(resendApiKey) : null;
const contactEmail = process.env.CONTACT_EMAIL || "contact@sourcemonster.in";

/** In-memory fixed-window rate limiter for webhook endpoint. */
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 120; // max 120 webhooks per minute per IP
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

function rateLimit(ip: string): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const record = rateLimitStore.get(ip);

  if (!record || now > record.resetAt) {
    rateLimitStore.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - 1 };
  }

  if (record.count >= RATE_LIMIT_MAX_REQUESTS) {
    return { allowed: false, remaining: 0 };
  }

  record.count += 1;
  return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - record.count };
}

export const POST: APIRoute = async ({ request }) => {
  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";

  const { allowed, remaining } = rateLimit(clientIp);
  if (!allowed) {
    logger.warn("Paddle webhook rate limit exceeded", { clientIp });
    return new Response(JSON.stringify({ error: "Rate limit exceeded" }), {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": String(Math.ceil(RATE_LIMIT_WINDOW_MS / 1000)),
      },
    });
  }

  const rawBody = await request.text();
  const signature = request.headers.get("paddle-signature") || "";
  const secret = (process.env.PADDLE_WEBHOOK_SECRET || "").trim();

  if (!secret || !signature) {
    logger.warn("Missing Paddle webhook secret or signature header");
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  let eventData: any;
  const paddle = getPaddleClient();
  try {
    eventData = await paddle.webhooks.unmarshal(rawBody, secret, signature);
  } catch (err) {
    logger.warn("Invalid Paddle webhook signature", {
      error: String(err),
    });
    return new Response(JSON.stringify({ error: "Invalid signature" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  // ── Idempotency: skip already-processed events ──────────────────────
  const eventId = eventData?.eventId || eventData?.id;
  if (!eventId) {
    logger.warn("Paddle webhook event missing ID", {
      eventType: eventData?.eventType,
    });
    return new Response(JSON.stringify({ error: "Invalid event" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const [existing] = await db
    .select({ id: paddleWebhookEvents.id })
    .from(paddleWebhookEvents)
    .where(eq(paddleWebhookEvents.id, eventId))
    .limit(1);

  if (existing) {
    logger.info("Duplicate Paddle webhook event skipped", {
      eventId,
      eventType: eventData.eventType,
    });
    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    if (eventData.eventType === EventName.TransactionCompleted) {
      const tx = eventData.data as any;
      const customOrderNumber = tx.custom_data?.orderNumber || "";
      const customerEmail = tx.customer?.email || "";
      const priceId = tx.items?.[0]?.price?.id || "";

      // ── Find matching pending order ─────────────────────────────────
      let order: typeof orders.$inferSelect | undefined;

      // Strategy 1: Match by custom_data.orderNumber (most reliable)
      if (customOrderNumber) {
        const [byOrderNumber] = await db
          .select()
          .from(orders)
          .where(eq(orders.orderNumber, String(customOrderNumber)))
          .limit(1);
        if (byOrderNumber && byOrderNumber.status === "pending") {
          order = byOrderNumber;
        }
      }

      // Strategy 2: Fallback match by customerEmail + priceId + status=pending
      // Handles cases where Paddle doesn't pass custom_data (race condition, sandbox limitations)
      // Amount validation happens AFTER order is found (Strategy 3 below)
      if (!order && customerEmail && priceId) {
        const [byFallback] = await db
          .select()
          .from(orders)
          .where(
            and(
              eq(orders.customerEmail, customerEmail),
              eq(orders.priceId, priceId),
              eq(orders.status, "pending"),
            )
          )
          .orderBy(orders.createdAt, { descending: true })
          .limit(1);

        if (byFallback) {
          order = byFallback;
          logger.info("Order matched by fallback (email+priceId)", {
            orderNumber: order.orderNumber,
            eventId,
            customerEmail,
            priceId,
          });
        }
      }

      if (!order) {
        logger.warn("No matching pending order found for Paddle transaction", {
          eventId,
          customOrderNumber,
          priceId,
          customerEmail,
          // Diagnostic: log full Paddle transaction structure
          txCustomer: tx.customer ? {
            email: tx.customer.email,
            id: tx.customer.id,
            name: tx.customer.name,
          } : null,
          txItems: tx.items ? tx.items.map((item: any) => ({
            priceId: item.price?.id,
            unitPrice: item.unit_price,
            quantity: item.quantity,
          })) : null,
          txCurrency: tx.currency,
          txStatus: tx.status,
          txCustomData: tx.custom_data,
        });
        // Still record event to prevent retries
        await db.insert(paddleWebhookEvents).values({
          id: eventId,
          eventType: eventData.eventType,
        });
        return new Response(JSON.stringify({ received: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      // ── Amount validation: ensure charged amount matches order ────────
      const txUnitPriceCents =
        tx.items?.[0]?.unit_price ?? tx.items?.[0]?.unitPrice ?? null;
      const txQuantity = tx.items?.[0]?.quantity ?? 1;
      const txCurrency = tx.currency ?? tx.items?.[0]?.price?.currency ?? "";
      const chargedAmountCents =
        txUnitPriceCents !== null
          ? Number(txUnitPriceCents) * Number(txQuantity)
          : null;
      const expectedAmountCents = Number(order.amount) * 100;

      if (
        chargedAmountCents !== null &&
        chargedAmountCents !== expectedAmountCents
      ) {
        logger.warn("Paddle transaction amount mismatch", {
          orderNumber: order.orderNumber,
          eventId,
          priceId,
          expectedAmountCents,
          chargedAmountCents,
          customerEmail,
        });
        // Record event to prevent retries, but do not fulfill
        await db.insert(paddleWebhookEvents).values({
          id: eventId,
          eventType: eventData.eventType,
        });
        return new Response(JSON.stringify({ received: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      // ── Currency validation: ensure charged currency matches order ────
      if (
        txCurrency &&
        order.currency &&
        txCurrency.toUpperCase() !== order.currency.toUpperCase()
      ) {
        logger.warn("Paddle transaction currency mismatch", {
          orderNumber: order.orderNumber,
          eventId,
          priceId,
          expectedCurrency: order.currency,
          chargedCurrency: txCurrency,
          customerEmail,
        });
        // Record event to prevent retries, but do not fulfill
        await db.insert(paddleWebhookEvents).values({
          id: eventId,
          eventType: eventData.eventType,
        });
        return new Response(JSON.stringify({ received: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      const downloadUrl = `${new URL(request.url).origin}/orders/${order.orderNumber}`;

      // ── Update order as completed ───────────────────────────────────
      await db
        .update(orders)
        .set({
          status: "completed",
          paddleTransactionId: tx.id,
          downloadUrl,
          completedAt: new Date(),
        })
        .where(eq(orders.id, order.id));

      // ── Send download email (only if not already sent) ──────────────
      if (resend && customerEmail && !order.emailSent) {
        const [plan] = await db
          .select({
            planName: ProductPricingPlans.name,
            projectTitle: projects.title,
            projectSlug: projects.slug,
          })
          .from(ProductPricingPlans)
          .leftJoin(projects, eq(ProductPricingPlans.projectId, projects.id))
          .where(eq(ProductPricingPlans.paddlePriceId, priceId))
          .limit(1);

        const productTitle = plan
          ? `${plan.projectTitle || "SourceMonster"} — ${plan.planName}`
          : "Your SourceMonster Purchase";
        const planDownloadUrl = plan?.projectSlug
          ? `${new URL(request.url).origin}/projects/${plan.projectSlug}`
          : downloadUrl;

        await resend.emails.send({
          from: `SourceMonster <${contactEmail}>`,
          to: [customerEmail],
          subject: `Your Download & Order Confirmation: ${productTitle}`,
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 24px;">
              <h2 style="color: #111827;">Thank you for your purchase!</h2>
              <p>Your order for <strong>${productTitle}</strong> (Order: <code>${order.orderNumber}</code>) is confirmed.</p>
              <p style="margin: 24px 0;">
                <a href="${planDownloadUrl}" style="background: #FF9E1B; color: #fff; padding: 12px 24px; border-radius: 999px; text-decoration: none; font-weight: bold;">
                  Access Your Download
                </a>
              </p>
              <p style="color: #6b7280; font-size: 13px;">
                You can also access your purchase at: <a href="${downloadUrl}">${downloadUrl}</a><br/>
                Need help? Reply to this email or contact <a href="mailto:${contactEmail}">${contactEmail}</a>.
              </p>
            </div>
          `,
        });

        await db
          .update(orders)
          .set({ emailSent: true })
          .where(eq(orders.id, order.id));

        logger.info("Sent purchase download email", {
          orderId: order.id,
          orderNumber: order.orderNumber,
          customerEmailHash: Buffer.from(customerEmail || "")
            .toString("base64")
            .slice(0, 12),
        });
      }

      // Record processed event for idempotency
      await db.insert(paddleWebhookEvents).values({
        id: eventId,
        eventType: eventData.eventType,
      });

      logger.info("Paddle transaction.completed processed", {
        orderId: order.id,
        orderNumber: order.orderNumber,
        eventId,
        priceId,
        amount: order.amount,
      });
    } else {
      // Record non-transaction events too for idempotency
      await db.insert(paddleWebhookEvents).values({
        id: eventId,
        eventType: eventData.eventType,
      });
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    logger.error("Failed to process Paddle webhook event", err, {
      eventType: eventData?.eventType,
    });
    return new Response(JSON.stringify({ error: "Webhook processing failed" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

