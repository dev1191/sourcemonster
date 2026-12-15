"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import countries from "@/data/countries.json";
import { actions } from "astro:actions";
import { useEffect, useState } from "react";

interface CheckoutFormProps {
  projectId: string;
  priceId: string;
  amount: string;
  currency?: string;
  paddleClientToken: string;
  paddleEnv: string;
}

export function CheckoutForm({
  projectId,
  priceId,
  amount,
  currency = "USD",
  paddleClientToken,
  paddleEnv,
}: CheckoutFormProps) {
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [orderNumber, setOrderNumber] = useState<string | null>(null);
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerCountry, setCustomerCountry] = useState("");
  const [isPending, setIsPending] = useState(false);

  useEffect(() => {
    if (orderNumber && paddleClientToken) {
      openPaddleCheckout(
        orderNumber,
        priceId,
        paddleClientToken,
        paddleEnv,
        customerEmail,
        customerCountry,
      );
    }
  }, [
    orderNumber,
    paddleClientToken,
    priceId,
    paddleEnv,
    customerEmail,
    customerCountry,
  ]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setIsPending(true);

    const formData = new FormData(event.currentTarget);

    try {
      const result = await actions.createOrder({
        projectId,
        priceId,
        amount,
        currency,
        customerName: formData.get("customerName") || "",
        customerEmail: formData.get("customerEmail") || "",
        customerWhatsApp: String(formData.get("customerWhatsApp") || ""),
        customerCountry: formData.get("customerCountry") || "",
        customerAddress: String(formData.get("customerAddress") || ""),
      });

      if (result.data && !result.error) {
        setCustomerEmail(String(formData.get("customerEmail") || ""));
        setCustomerCountry(String(formData.get("customerCountry") || ""));
        setSubmitted(true);
        setOrderNumber(result.data.orderNumber);
      } else {
        setError(
          result.error?.message ?? "Failed to create order. Please try again.",
        );
        setIsPending(false);
      }
    } catch (err: any) {
      setError(err.message ?? "Failed to create order. Please try again.");
      setIsPending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div className="rounded-lg bg-rose-50 p-4 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}

      {!submitted && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1">
              <Label>Full Name</Label>
              <Input
                name="customerName"
                type="text"
                placeholder="John Doe"
                required
                className="w-full bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] focus:border-primary dark:focus:border-primary p-3.5 rounded-2xl outline-none transition text-sm text-slate-900 dark:text-white h-auto"
              />
            </div>
            <div className="space-y-1">
              <Label>Email Address</Label>
              <Input
                name="customerEmail"
                type="email"
                placeholder="john@example.com"
                required
                className="w-full bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] focus:border-primary dark:focus:border-primary p-3.5 rounded-2xl outline-none transition text-sm text-slate-900 dark:text-white h-auto"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1">
              <Label>WhatsApp Contact (optional)</Label>
              <Input
                name="customerWhatsApp"
                type="tel"
                placeholder="+1 234 567 8900"
                className="w-full bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] focus:border-primary dark:focus:border-primary p-3.5 rounded-2xl outline-none transition text-sm text-slate-900 dark:text-white h-auto"
              />
            </div>
            <div className="space-y-1">
              <Label>Country</Label>
              <NativeSelect
                name="customerCountry"
                defaultValue="US"
                required
                className="w-full bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] focus:border-primary dark:focus:border-primary p-3.5 rounded-2xl outline-none transition text-sm text-slate-900 dark:text-white h-auto"
              >
                {countries.map((c) => (
                  <NativeSelectOption key={c.code} value={c.code}>
                    {c.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          </div>

          <div className="space-y-1">
            <Label>Billing Address (optional)</Label>
            <Input
              name="customerAddress"
              type="text"
              placeholder="Street address, city, postal code"
              className="w-full bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] focus:border-primary dark:focus:border-primary p-3.5 rounded-2xl outline-none transition text-sm text-slate-900 dark:text-white h-auto"
            />
            <p className="text-xs text-slate-500">
              Used for invoicing and tax calculation only.
            </p>
          </div>

          <div className="flex items-start gap-2">
            <Checkbox name="terms" defaultChecked={false} required />
            <Label className="text-sm text-slate-600 dark:text-slate-400">
              I agree to the{" "}
              <a href="/terms" className="text-primary hover:underline">
                Terms of Service
              </a>{" "}
              and{" "}
              <a href="/privacy" className="text-primary hover:underline">
                Privacy Policy
              </a>
              .
            </Label>
          </div>

          <div className="pt-4">
            <Button
              type="submit"
              disabled={isPending}
              className="w-full bg-primary hover:bg-orange-600 active:scale-95 text-white py-3.5 sm:py-4 rounded-full font-semibold text-sm sm:text-base shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all flex items-center justify-center gap-2 cursor-pointer h-auto"
            >
              {isPending ? "Creating Order…" : "Continue to Payment"}
            </Button>
          </div>
        </>
      )}

      {submitted && (
        <div className="text-center py-10">
          <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-4">
            <span className="text-emerald-600 font-bold text-xl">✓</span>
          </div>
          <h3 className="text-xl font-bold text-slate-900 dark:text-white">
            Order Created
          </h3>
          <p className="text-slate-600 dark:text-slate-400 mt-2">
            Redirecting to secure payment…
          </p>
        </div>
      )}
    </form>
  );
}

function openPaddleCheckout(
  orderNumber: string,
  priceId: string,
  clientToken: string,
  env: string,
  customerEmail?: string,
  customerCountry?: string,
) {
  if (!(window as any).Paddle) return;

  const paddleEnv = env === "production" ? "production" : "sandbox";

  const thankYouUrl = `${window.location.origin}/thank-you?order=${encodeURIComponent(orderNumber)}`;
  (window as any).__paddleThankYouUrl = thankYouUrl;

  if (!(window as any).__paddleInitialized) {
    if (paddleEnv === "sandbox") {
      window.Paddle.Environment?.set("sandbox");
    }
    window.Paddle.Initialize({
      token: clientToken,
      eventCallback: (event: any) => {
        if (event?.name === "checkout.completed") {
          (window as any).__paddleCompleted = true;
        }
        if (event?.name === "checkout.closed" && (window as any).__paddleCompleted) {
          window.location.href = (window as any).__paddleThankYouUrl || "/thank-you";
        }
      },
    });
    (window as any).__paddleInitialized = true;
  }

  window.Paddle.Checkout?.open({
    items: [{ priceId: priceId.trim(), quantity: 1 }],
    settings: {
      successUrl: thankYouUrl,
    },
    ...(customerEmail
      ? {
          customer: {
            email: customerEmail,
            ...(customerCountry && customerCountry.trim().length === 2
              ? {
                  address: {
                    countryCode: customerCountry.trim().toUpperCase(),
                  },
                }
              : {}),
          },
        }
      : {}),
    customData: {
      orderNumber,
    },
  });
}
