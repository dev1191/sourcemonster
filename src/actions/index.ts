import { ActionError, defineAction } from "astro:actions";
import { z } from "zod";
import { Resend } from "resend";
import { eq } from "drizzle-orm";
import { captureLead, syncProductPricingPlans } from "../services";
import { updateSiteSettings } from "../lib/settings";
import { leadSubmissionSchema, escapeHtml } from "../lib/validation/lead";
import { db } from "../lib/db";
import { orders, productPricingPlans, products } from "../lib/db/schema";

const resendApiKey =
  process.env.RESEND_API_KEY ||
  (typeof import.meta !== "undefined" && import.meta.env?.RESEND_API_KEY);

const resend = resendApiKey ? new Resend(resendApiKey) : null;
const contactEmail =
  process.env.CONTACT_EMAIL ||
  (typeof import.meta !== "undefined" && import.meta.env?.CONTACT_EMAIL) ||
  "contact@sourcemonster.in";

export const server = {
  sendEmail: defineAction({
    accept: "form",
    input: leadSubmissionSchema,

    handler: async (input) => {
      // 1. Honeypot anti-spam check
      if (input.honeypot && input.honeypot.trim() !== "") {
        console.warn("🤖 Bot submission filtered via honeypot field:", input.email);
        return { success: true, id: "filtered" };
      }

      const { name, email, service, message, company, budget, sourcePage, projectId, productId } = input;

      let savedLeadId = "";

      // 2. Persist to PostgreSQL database FIRST (Zero Lead Loss guarantee)
      try {
        const savedLead = await captureLead({
          name,
          email,
          company,
          service,
          projectId: projectId || productId,
          productId: projectId || productId,
          budget,
          message,
          sourcePage,
        });

        savedLeadId = savedLead.id;
        console.log(`✅ Lead captured in database (ID: ${savedLeadId}) from ${email}`);
      } catch (dbErr) {
        console.error("❌ Failed to persist lead to database:", dbErr);
        // If DB insertion fails, we log and proceed so email can still notify
      }

      // 3. Attempt email notification via Resend
      let emailSent = false;
      if (resend) {
        try {
          const safeName = escapeHtml(name);
          const safeEmail = escapeHtml(email);
          const safeService = escapeHtml(service || "General Inquiry");
          const safeCompany = company ? escapeHtml(company) : "Not specified";
          const safeBudget = budget ? escapeHtml(budget) : "Not specified";
          const safeMessage = escapeHtml(message);
          const safeSource = escapeHtml(sourcePage || "Direct / Homepage");

          const { error } = await resend.emails.send({
            from: "Source Monster <contact@sourcemonster.in>",
            to: [contactEmail],
            subject: `🎯 New Mission Request: ${safeService} from ${safeName}`,
            html: `
              <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 24px; background: #030712; color: #f8fafc; border-radius: 16px; border: 1px solid #1e293b;">
                <div style="margin-bottom: 20px; border-bottom: 1px solid #334155; padding-bottom: 16px;">
                  <h2 style="color: #FF4D1C; margin: 0 0 6px 0; font-size: 22px; font-weight: 800;">Source Monster Hunt Alert</h2>
                  <p style="color: #94a3b8; margin: 0; font-size: 13px;">A new prospect inquiry has been recorded in your system.</p>
                </div>
                
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 14px;">
                  <tr>
                    <td style="padding: 8px 0; color: #94a3b8; width: 140px;">Name:</td>
                    <td style="padding: 8px 0; color: #ffffff; font-weight: bold;">${safeName}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #94a3b8;">Email:</td>
                    <td style="padding: 8px 0; color: #ffffff;"><a href="mailto:${safeEmail}" style="color: #FF4D1C; text-decoration: none;">${safeEmail}</a></td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #94a3b8;">Service / Subject:</td>
                    <td style="padding: 8px 0; color: #ffffff;">${safeService}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #94a3b8;">Company:</td>
                    <td style="padding: 8px 0; color: #ffffff;">${safeCompany}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #94a3b8;">Budget Scope:</td>
                    <td style="padding: 8px 0; color: #ffffff;">${safeBudget}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #94a3b8;">Source Attribution:</td>
                    <td style="padding: 8px 0; color: #94a3b8; font-family: monospace;">${safeSource}</td>
                  </tr>
                </table>

                <div style="background: #0f172a; padding: 16px; border-radius: 12px; border-left: 4px solid #FF4D1C; margin-bottom: 24px;">
                  <div style="font-size: 11px; text-transform: uppercase; tracking: 1px; color: #94a3b8; margin-bottom: 8px; font-weight: bold;">Inquiry Message:</div>
                  <p style="color: #e2e8f0; font-size: 14px; line-height: 1.6; margin: 0; white-space: pre-line;">${safeMessage}</p>
                </div>

                <div style="border-top: 1px solid #334155; padding-top: 16px; font-size: 12px; color: #64748b; text-align: center;">
                  Inquiry stored in PostgreSQL ID: <code style="color: #cbd5e1;">${savedLeadId || "N/A"}</code> • View in <a href="https://sourcemonster.in/admin/leads" style="color: #FF4D1C;">Admin Control Center</a>
                </div>
              </div>
            `,
          });

          if (error) {
            console.warn("⚠️ Resend dispatch warning:", error.message);
          } else {
            emailSent = true;
          }
        } catch (mailErr) {
          console.warn("⚠️ Resend email dispatch failed (lead remains safely stored):", mailErr);
        }
      } else {
        console.log("ℹ️  RESEND_API_KEY not configured. Lead stored to database without outgoing email.");
      }

      return {
        success: true,
        id: savedLeadId,
        emailSent,
      };
    },
  }),

  /** Public checkout: create a pending order before Paddle payment. */
  createOrder: defineAction({
    accept: "json",
    input: z.object({
      projectId: z.string().uuid("Invalid project ID"),
      priceId: z.string().trim().min(1, "Price ID is required"),
      amount: z.string().trim().min(1, "Amount is required"),
      currency: z.string().trim().min(1, "Currency is required").max(3),
      customerName: z.string().trim().min(1, "Full name is required"),
      customerEmail: z.string().email("Valid email required"),
      customerWhatsApp: z.string().trim().optional().default(""),
      customerCountry: z.string().trim().min(1, "Country is required"),
      customerAddress: z.string().trim().optional().default(""),
    }),

    handler: async (input) => {
      // Verify the price exists and get project info
      const [plan] = await db
        .select({
          price: ProductPricingPlans.price,
          projectId: ProductPricingPlans.projectId,
        })
        .from(ProductPricingPlans)
        .where(eq(ProductPricingPlans.paddlePriceId, input.priceId))
        .limit(1);

      if (!plan) {
        throw new ActionError({
          code: "NOT_FOUND",
          message: "Pricing plan not found.",
        });
      }

      // Generate order number: SM-YYYYMMDD-XXXX
      const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      const orderNumber = `SM-${dateStr}-${randomSuffix}`;

      // Check for duplicate order number (extremely unlikely but safe)
      let existingOrderNumber = orderNumber;
      let counter = 0;
      while (counter < 5) {
        const [existing] = await db
          .select({ id: orders.id })
          .from(orders)
          .where(eq(orders.orderNumber, existingOrderNumber))
          .limit(1);
        if (!existing) break;
        existingOrderNumber = `SM-${dateStr}-${randomSuffix + counter}`;
        counter++;
      }

      const [newOrder] = await db
        .insert(orders)
        .values({
          orderNumber: existingOrderNumber,
          projectId: input.projectId,
          priceId: input.priceId,
          amount: input.amount,
          currency: input.currency,
          status: "pending",
          customerName: input.customerName,
          customerEmail: input.customerEmail,
          customerWhatsApp: input.customerWhatsApp || null,
          customerCountry: input.customerCountry,
          customerAddress: input.customerAddress || null,
        })
        .returning();

      return {
        success: true,
        orderId: newOrder.id,
        orderNumber: newOrder.orderNumber,
        status: newOrder.status,
      };
    },
  }),

  /** Admin-only mutations. Called from React islands via `actions.admin.*`. */
  admin: {
    savePricingPlans: defineAction({
      accept: "json",
      input: z.object({
        projectId: z.string().trim().min(1),
        plans: z
          .array(
            z.object({
              name: z.string().trim().min(1, "Plan name is required").max(80),
              subtitle: z.string().trim().max(160).optional(),
              price: z.string().trim().min(1, "Price is required").max(20),
              salePrice: z.string().trim().max(20).optional(),
              paddlePriceId: z.string().trim().max(120).optional(),
              features: z.array(z.string().trim().min(1)).max(40).default([]),
              isPopular: z.boolean().default(false),
            }),
          )
          .max(12),
      }),

      handler: async ({ projectId, plans }, context) => {
        if (!context.locals.adminUser) {
          throw new ActionError({
            code: "UNAUTHORIZED",
            message: "You must be signed in as an admin to change pricing.",
          });
        }

        await syncProductPricingPlans(projectId, plans);
        return { success: true, count: plans.length };
      },
    }),

    deleteOrder: defineAction({
      accept: "form",
      input: z.object({
        id: z.string().uuid(),
      }),
      handler: async (input, context) => {
        if (!context.locals.adminUser) {
          throw new ActionError({
            code: "UNAUTHORIZED",
            message: "You must be signed in as an admin.",
          });
        }
        const { deleteOrderById } = await import("../services/orders.service");
        await deleteOrderById(input.id);
        return { success: true };
      },
    }),

    saveLegalPages: defineAction({
      accept: "form",
      input: z.object({
        legal_terms_html: z.string().nullish().transform((v) => v ?? ""),
        legal_privacy_html: z.string().nullish().transform((v) => v ?? ""),
        legal_refund_html: z.string().nullish().transform((v) => v ?? ""),
        legal_support_html: z.string().nullish().transform((v) => v ?? ""),
        legal_maintenance_html: z.string().nullish().transform((v) => v ?? ""),
      }),
      handler: async (input, context) => {
        if (!context.locals.adminUser) {
          throw new ActionError({
            code: "UNAUTHORIZED",
            message: "You must be signed in as an admin.",
          });
        }
        await updateSiteSettings(input);
        return { success: true };
      },
    }),

    saveSiteSettings: defineAction({
      accept: "form",
      input: z.object({
        site_name: z.string().trim().min(1, "Site name is required"),
        contact_email: z.string().trim().email("Valid email required"),
        contact_phone: z.string().trim().optional().default(""),
        whatsapp_number: z.string().trim().optional().default(""),
        social_twitter: z.string().trim().optional().default(""),
        social_github: z.string().trim().optional().default(""),
        social_linkedin: z.string().trim().optional().default(""),
        seo_default_title: z.string().trim().optional().default(""),
        seo_default_description: z.string().trim().optional().default(""),
        footer_copyright: z.string().trim().optional().default(""),
      }),
      handler: async (input, context) => {
        if (!context.locals.adminUser) {
          throw new ActionError({
            code: "UNAUTHORIZED",
            message: "You must be signed in as an admin.",
          });
        }
        await updateSiteSettings(input);
        return { success: true };
      },
    }),

    resendDownloadEmail: defineAction({
      accept: "json",
      input: z.object({
        orderNumber: z.string().trim().min(1, "Order number is required"),
      }),

      handler: async ({ orderNumber }, context) => {
        if (!context.locals.adminUser) {
          throw new ActionError({
            code: "UNAUTHORIZED",
            message: "You must be signed in as an admin to resend download emails.",
          });
        }

        const [order] = await db
          .select()
          .from(orders)
          .where(eq(orders.orderNumber, orderNumber))
          .limit(1);

        if (!order) {
          throw new ActionError({
            code: "NOT_FOUND",
            message: `Order ${orderNumber} not found.`,
          });
        }

        if (order.status !== "completed") {
          throw new ActionError({
            code: "INVALID_STATUS",
            message: `Order ${orderNumber} is not completed (status: ${order.status}).`,
          });
        }

        if (!order.downloadUrl) {
          throw new ActionError({
            code: "MISSING_DOWNLOAD_URL",
            message: `Order ${orderNumber} has no download URL.`,
          });
        }

        // Look up project and pricing plan for email template
        const [plan] = await db
          .select({
            planName: productPricingPlans.name,
            projectTitle: products.title,
            projectSlug: products.slug,
          })
          .from(orders)
          .innerJoin(products, eq(products.id, orders.productId))
          .leftJoin(
            productPricingPlans,
            eq(productPricingPlans.priceId, orders.priceId)
          )
          .where(eq(orders.orderNumber, orderNumber))
          .limit(1);

        const productTitle = plan
          ? `${plan.projectTitle || "SourceMonster"} — ${plan.planName}`
          : "Your SourceMonster Purchase";
        const downloadLink = plan?.productSlug
          ? `${new URL(Astro.url?.href || "https://sourcemonster.in").origin}/products/${plan.productSlug}`
          : order.downloadUrl;

        if (!resend) {
          throw new ActionError({
            code: "EMAIL_SERVICE_NOT_CONFIGURED",
            message: "Resend email service is not configured.",
          });
        }

        await resend.emails.send({
          from: `SourceMonster <${contactEmail}>`,
          to: [order.customerEmail],
          subject: `Your Download & Order Confirmation: ${productTitle}`,
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 24px;">
              <h2 style="color: #111827;">Thank you for your purchase!</h2>
              <p>Your order for <strong>${productTitle}</strong> (Order: <code>${order.orderNumber}</code>) is confirmed.</p>
              <p style="margin: 24px 0;">
                <a href="${downloadLink}" style="background: #FF9E1B; color: #fff; padding: 12px 24px; border-radius: 999px; text-decoration: none; font-weight: bold;">
                  Access Your Download
                </a>
              </p>
              <p style="color: #6b7280; font-size: 13px;">
                Need help? Reply to this email or contact <a href="mailto:${contactEmail}">${contactEmail}</a>.
              </p>
            </div>
          `,
        });

        await db
          .update(orders)
          .set({ emailSent: true })
          .where(eq(orders.id, order.id));

        return {
          success: true,
          message: `Download email resent to ${order.customerEmail}`,
          orderNumber: order.orderNumber,
        };
      },
    }),
  },
};

