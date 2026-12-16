import * as React from "react";
import { actions } from "astro:actions";
import { AppDrawer } from "@/components/ui/app-drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import type { ProductPricingPlan } from "@/lib/db/schema/products";

interface PricingPlansDrawerProps {
  projectId: string;
  projectTitle: string;
  initialPlans: ProductPricingPlan[];
}

interface PlanDraft {
  name: string;
  subtitle: string;
  price: string;
  salePrice: string;
  paddlePriceId: string;
  featuresText: string;
  isPopular: boolean;
}

const emptyPlan = (): PlanDraft => ({
  name: "",
  subtitle: "",
  price: "",
  salePrice: "",
  paddlePriceId: "",
  featuresText: "",
  isPopular: false,
});

export function PricingPlansDrawer({
  projectId,
  projectTitle,
  initialPlans = [],
}: PricingPlansDrawerProps) {
  const [open, setOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [plans, setPlans] = React.useState<PlanDraft[]>(() =>
    initialPlans.length > 0
      ? initialPlans.map((p) => ({
          name: p.name || "",
          subtitle: p.subtitle || "",
          price: p.price || "",
          salePrice: p.salePrice || "",
          paddlePriceId: p.paddlePriceId || "",
          featuresText: Array.isArray(p.features) ? p.features.join("\n") : "",
          isPopular: Boolean(p.isPopular),
        }))
      : [emptyPlan()],
  );

  const formId = `pricing-drawer-form-${projectId}`;

  const addPlan = () => {
    setPlans((prev) => [...prev, emptyPlan()]);
  };

  const removePlan = (idx: number) => {
    setPlans((prev) => prev.filter((_, i) => i !== idx));
  };

  const updatePlan = (idx: number, patch: Partial<PlanDraft>) => {
    setPlans((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    );
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const payload = plans.map((plan) => ({
      name: plan.name.trim(),
      subtitle: plan.subtitle.trim() || undefined,
      price: plan.price.trim(),
      salePrice: plan.salePrice.trim() || undefined,
      paddlePriceId: plan.paddlePriceId.trim() || undefined,
      features: plan.featuresText
        .split(/\r?\n/)
        .map((feature) => feature.trim())
        .filter(Boolean),
      isPopular: plan.isPopular,
    }));

    const invalid = payload.find((plan) => !plan.name || !plan.price);
    if (invalid) {
      setError("Every plan needs a name and a price before saving.");
      return;
    }

    setSaving(true);
    const { error: actionError } = await actions.admin.savePricingPlans({
      projectId,
      plans: payload,
    });
    setSaving(false);

    if (actionError) {
      setError(actionError.message ?? "Failed to save pricing plans.");
      return;
    }

    window.location.href = "/admin/projects?pricing_saved=1";
  };

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => setOpen(true)}
        className="cursor-pointer"
      >
        Pricing ({initialPlans.length})
      </Button>

      <AppDrawer
        open={open}
        onOpenChange={setOpen}
        title="Pricing Plans"
        description={projectTitle}
        swipeDirection="right"
        contentClassName="sm:max-w-4xl w-full"
        footer={
          <div className="flex w-full flex-col gap-2">
            {error && (
              <p className="text-xs font-medium text-rose-500" role="alert">
                {error}
              </p>
            )}
            <div className="flex items-center justify-between gap-2 w-full">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={addPlan}
              >
                + Add Plan
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setOpen(false)}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button type="submit" form={formId} size="sm" disabled={saving}>
                  {saving ? "Saving…" : "Save Pricing Plans"}
                </Button>
              </div>
            </div>
          </div>
        }
      >
        <form id={formId} className="space-y-4 py-2" onSubmit={handleSubmit}>

          {plans.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              No pricing plans yet. Click <strong>+ Add Plan</strong> below to
              create one.
            </div>
          ) : (
            plans.map((plan, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-muted/40 border border-border space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-primary">
                    Tier #{idx + 1}
                  </span>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        name={`plan_${idx}_popular`}
                        checked={plan.isPopular}
                        onChange={(e) =>
                          updatePlan(idx, { isPopular: e.target.checked })
                        }
                        className="rounded border-input text-primary focus:ring-primary"
                      />
                      <span>Popular</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => removePlan(idx)}
                      className="text-xs text-rose-500 hover:text-rose-600 font-medium cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Plan Name</Label>
                    <Input
                      type="text"
                      name={`plan_${idx}_name`}
                      value={plan.name}
                      onChange={(e) =>
                        updatePlan(idx, { name: e.target.value })
                      }
                      placeholder="e.g. Quick Launch"
                      className="text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Subtitle</Label>
                    <Input
                      type="text"
                      name={`plan_${idx}_subtitle`}
                      value={plan.subtitle}
                      onChange={(e) =>
                        updatePlan(idx, { subtitle: e.target.value })
                      }
                      placeholder="e.g. For solo founders"
                      className="text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Regular Price ($)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      name={`plan_${idx}_price`}
                      value={plan.price}
                      onChange={(e) =>
                        updatePlan(idx, { price: e.target.value })
                      }
                      placeholder="199"
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Sale Price ($)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      name={`plan_${idx}_sale_price`}
                      value={plan.salePrice}
                      onChange={(e) =>
                        updatePlan(idx, { salePrice: e.target.value })
                      }
                      placeholder="149"
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Paddle Price ID</Label>
                    <Input
                      type="text"
                      name={`plan_${idx}_paddle_id`}
                      value={plan.paddlePriceId}
                      onChange={(e) =>
                        updatePlan(idx, { paddlePriceId: e.target.value })
                      }
                      placeholder="pri_01..."
                      className="font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Features (one per line)</Label>
                  <Textarea
                    name={`plan_${idx}_features`}
                    value={plan.featuresText}
                    onChange={(e) =>
                      updatePlan(idx, { featuresText: e.target.value })
                    }
                    rows={4}
                    placeholder={"Full source code\nServer setup"}
                    className="text-xs font-mono"
                  />
                </div>
              </div>
            ))
          )}
        </form>
      </AppDrawer>
    </>
  );
}

