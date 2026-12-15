import { pgTable, varchar, timestamp } from "drizzle-orm/pg-core";

/**
 * Tracks processed Paddle webhook events to ensure idempotency.
 * Prevents duplicate fulfillment when Paddle retries webhook delivery.
 */
export const paddleWebhookEvents = pgTable("paddle_webhook_events", {
  id: varchar("id", { length: 120 }).primaryKey(), // Paddle event ID (e.g. evt_01...)
  eventType: varchar("event_type", { length: 80 }).notNull(),
  processedAt: timestamp("processed_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type PaddleWebhookEvent = typeof paddleWebhookEvents.$inferSelect;
export type NewPaddleWebhookEvent = typeof paddleWebhookEvents.$inferInsert;
