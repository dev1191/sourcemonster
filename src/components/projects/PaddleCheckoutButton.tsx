import * as React from "react";
import { Button } from "@/components/ui/button";

interface PaddleCheckoutButtonProps {
  priceId?: string | null;
  projectSlug?: string | null;
  label: string;
  variant?: "default" | "secondary" | "outline";
  className?: string;
}

export function PaddleCheckoutButton({
  priceId,
  projectSlug,
  label,
  variant = "default",
  className = "",
}: PaddleCheckoutButtonProps) {
  const [loading, setLoading] = React.useState(false);

  const handleCheckout = () => {
    if (!priceId) {
      window.location.href = "/#contact";
      return;
    }

    if (!projectSlug) {
      window.location.href = "/#contact";
      return;
    }

    setLoading(true);

    // Redirect to the pre-checkout page where customer info is collected
    // before proceeding to Paddle payment
    window.location.href = `/checkout/${projectSlug}/${priceId}`;
  };

  return (
    <Button
      type="button"
      variant={variant}
      disabled={loading}
      onClick={handleCheckout}
      className={className}
    >
      {loading ? "Preparing Checkout…" : label}
    </Button>
  );
}
