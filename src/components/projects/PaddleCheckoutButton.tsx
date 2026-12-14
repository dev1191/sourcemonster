import * as React from "react";
import { Button } from "@/components/ui/button";

declare global {
  interface Window {
    Paddle?: {
      Environment?: { set: (env: "sandbox" | "production") => void };
      Initialize?: (opts: { token: string }) => void;
      Checkout?: {
        open: (opts: {
          items: Array<{ priceId: string; quantity: number }>;
        }) => void;
      };
    };
  }
}

interface PaddleCheckoutButtonProps {
  priceId?: string | null;
  label: string;
  paddleEnv?: string;
  paddleClientToken?: string;
  variant?: "default" | "secondary" | "outline";
  className?: string;
}

export function PaddleCheckoutButton({
  priceId,
  label,
  paddleEnv,
  paddleClientToken,
  variant = "default",
  className = "",
}: PaddleCheckoutButtonProps) {
  const [loading, setLoading] = React.useState(false);

  const handleCheckout = async () => {
    if (!priceId) {
      window.location.href = "/#contact";
      return;
    }

    setLoading(true);
    try {
      if (!window.Paddle) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
          script.async = true;
          script.onload = () => resolve();
          script.onerror = () => reject(new Error("Failed to load Paddle.js"));
          document.head.appendChild(script);
        });
      }

      const env =
        (paddleEnv || import.meta.env.PUBLIC_PADDLE_ENV) === "production"
          ? "production"
          : "sandbox";
      const token = (paddleClientToken || import.meta.env.PUBLIC_PADDLE_CLIENT_TOKEN || "").trim();
      if (!token) {
        console.warn("PUBLIC_PADDLE_CLIENT_TOKEN is not set in .env");
        window.location.href = "/#contact";
        return;
      }

      if (!(window as any).__paddleInitialized) {
        if (env === "sandbox") {
          window.Paddle?.Environment?.set("sandbox");
        }
        window.Paddle?.Initialize?.({ token });
        (window as any).__paddleInitialized = true;
      }

      console.log("[Paddle] Opening checkout:", { env, priceId: priceId.trim() });
      window.Paddle?.Checkout?.open({
        items: [{ priceId: priceId.trim(), quantity: 1 }],
      });
    } catch (err) {
      console.error("Paddle checkout error:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      type="button"
      variant={variant}
      disabled={loading}
      onClick={handleCheckout}
      className={className}
    >
      {loading ? "Opening Checkout..." : label}
    </Button>
  );
}
