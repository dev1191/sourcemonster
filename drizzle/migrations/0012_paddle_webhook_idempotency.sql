CREATE TABLE IF NOT EXISTS "paddle_webhook_events" (
	"id" varchar(120) PRIMARY KEY NOT NULL,
	"event_type" varchar(80) NOT NULL,
	"processed_at" timestamp with time zone DEFAULT now() NOT NULL
);
