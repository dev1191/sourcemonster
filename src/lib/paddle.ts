import { Environment, Paddle } from "@paddle/paddle-node-sdk";

export function getPaddleClient(): Paddle {
  const apiKey = process.env.PADDLE_API_KEY || "";
  if (!apiKey) {
    throw new Error("PADDLE_API_KEY is not configured in environment variables.");
  }

  const env =
    process.env.PUBLIC_PADDLE_ENV === "production"
      ? Environment.production
      : Environment.sandbox;

  return new Paddle(apiKey, { environment: env });
}
