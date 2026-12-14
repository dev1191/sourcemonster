import type { APIRoute } from "astro";
import { EventName } from "@paddle/paddle-node-sdk";
import { Resend } from "resend";
import { eq } from "drizzle-orm";
import { db } from "../../../lib/db";
import { projectPricingPlans, projects } from "../../../lib/db/schema";
import { getPaddleClient } from "../../../lib/paddle";
import { logger } from "../../../lib/logger";

const resendApiKey = process.env.RESEND_API_KEY || "";
const resend = resendApiKey ? new Resend(resendApiKey) : null;
const contactEmail = process.env.CONTACT_EMAIL || "contact@sourcemonster.in";

export const POST: APIRoute = async ({ request }) => {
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
    logger.warn("Invalid Paddle webhook signature", { error: String(err) });
    return new Response(JSON.stringify({ error: "Invalid signature" }), {
      status: 401,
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

      if (priceId) {
        const [plan] = await db
          .select({
            planName: projectPricingPlans.name,
            projectTitle: projects.title,
            projectSlug: projects.slug,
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
        }
      }

      if (resend && customerEmail) {
        await resend.emails.send({
          from: `SourceMonster <${contactEmail}>`,
          to: [customerEmail],
          subject: `Your Download & Order Confirmation: ${productTitle}`,
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 24px;">
              <h2 style="color: #111827;">Thank you for your purchase!</h2>
              <p>Your order for <strong>${productTitle}</strong> (Transaction: <code>${tx.id}</code>) is confirmed.</p>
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
        logger.info("Sent purchase download email", { transactionId: tx.id, customerEmail });
      }

      logger.info("Paddle transaction.completed", {
        transactionId: tx.id,
        customerId: tx.customerId,
        priceId,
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
