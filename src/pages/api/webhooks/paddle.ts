import type { APIRoute } from "astro";
import { EventName } from "@paddle/paddle-node-sdk";
import { Resend } from "resend";
import { eq } from "drizzle-orm";
import { db } from "../../../lib/db";
import {
  projectPricingPlans,
  projects,
  paddleWebhookEvents,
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
  const eventId = eventData?.id;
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
      const tx = eventData.data;
      let customerEmail = tx.customer?.email || "";
      if (!customerEmail && tx.customerId) {
        try {
          const customer = await paddle.customers.get(tx.customerId);
          customerEmail = customer.email || "";
        } catch (custErr) {
          logger.warn("Could not fetch Paddle customer email", {
            customerId: tx.customerId,
            error: String(custErr),
          });
        }
      }
      const priceId = tx.items?.[0]?.price?.id || "";

      let productTitle = "Your SourceMonster Purchase";
      let downloadUrl = `${new URL(request.url).origin}/projects`;
      let expectedPriceCents: number | null = null;

      if (priceId) {
        const [plan] = await db
          .select({
            planName: projectPricingPlans.name,
            projectTitle: projects.title,
            projectSlug: projects.slug,
            planPrice: projectPricingPlans.price,
          })
          .from(projectPricingPlans)
          .leftJoin(projects, eq(projectPricingPlans.projectId, projects.id))
          .where(eq(projectPricingPlans.paddlePriceId, priceId))
          .limit(1);

        if (plan) {
          productTitle = `${plan.projectTitle || "SourceMonster"} — ${plan.planName}`;
          if (plan.projectSlug) {
            downloadUrl = `${new URL(request.url).origin}/projects/${plan.projectSlug}`;
          }
          // Convert numeric price (e.g. 199.00) to cents for comparison
          expectedPriceCents =
            plan.planPrice !== null && plan.planPrice !== undefined
              ? Number(plan.planPrice) * 100
              : null;
        }
      }

      // ── Amount validation: ensure charged amount matches our price ────
      const unitPriceCents =
        tx.items?.[0]?.unit_price ?? tx.items?.[0]?.unitPrice ?? null;
      const quantity = tx.items?.[0]?.quantity ?? 1;

      if (
        expectedPriceCents !== null &&
        unitPriceCents !== null &&
        Number(unitPriceCents) * Number(quantity) !== expectedPriceCents
      ) {
        logger.warn("Paddle transaction amount mismatch", {
          eventId,
          priceId,
          expectedPriceCents,
          unitPriceCents,
          quantity,
        });
        // Still record the event as processed to avoid retries, but do not fulfill
        await db.insert(paddleWebhookEvents).values({
          id: eventId,
          eventType: eventData.eventType,
        });
        return new Response(JSON.stringify({ received: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      if (resend && customerEmail) {
        await resend.emails.send({
          from: `SourceMonster <${contactEmail}>`,
          to: [customerEmail],
          subject: `Your Download & Order Confirmation: ${productTitle}`,
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 24px;">
              <h2 style="color: #111827;">Thank you for your purchase!</h2>
              <p>Your order for <strong>${productTitle}</strong> is confirmed.</p>
              <p style="margin: 24px 0;">
                <a href="${downloadUrl}" style="background: #FF9E1B; color: #fff; padding: 12px 24px; border-radius: 999px; text-decoration: none; font-weight: bold;">
                  Access Your Download
                </a>
              </p>
              <p style="color: #6b7280; font-size: 13px;">
                Need help? Reply to this email or contact <a href="mailto:${contactEmail}">${contactEmail}</a>.
              </p>
            </div>
          `,
        });
        logger.info("Sent purchase download email", {
          eventId,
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
        eventId,
        priceId,
        amountCents: unitPriceCents ? Number(unitPriceCents) * Number(quantity) : null,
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
