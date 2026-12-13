import { z } from "zod";

export const projectSchema = z.object({
  title: z.string().min(2, "Title must be at least 2 characters long"),
  slug: z
    .string()
    .min(2, "Slug must be at least 2 characters")
    .regex(/^[a-z0-9-]+$/, "Slug must only contain lowercase letters, numbers, and hyphens"),
  shortDescription: z.string().min(5, "Short description is required"),
  description: z.string().min(10, "Full description must be at least 10 characters"),
  thumbnailMediaId: z.string().uuid().optional().nullable(),
  price: z.string().optional().nullable().or(z.literal("")),
  salePrice: z.string().optional().nullable().or(z.literal("")),
  paddlePriceId: z.string().optional().nullable().or(z.literal("")),
  pricingPlans: z
    .array(
      z.object({
        name: z.string().min(1),
        subtitle: z.string().optional(),
        price: z.string().min(1),
        salePrice: z.string().optional(),
        paddlePriceId: z.string().optional(),
        features: z.array(z.string()).default([]),
        isPopular: z.boolean().optional(),
      })
    )
    .default([]),
  codecanyonUrl: z.string().url("Must be a valid URL").optional().or(z.literal("")),
  demoUrl: z.string().url("Must be a valid URL").optional().or(z.literal("")),
  documentationUrl: z.string().url("Must be a valid URL").optional().or(z.literal("")),
  version: z.string().optional().or(z.literal("")),
  technologies: z.array(z.string()).default([]),
  features: z
    .union([
      z.string(),
      z.array(z.string()).transform((arr) =>
        arr.length > 0 ? `<ul>${arr.map((item) => `<li>${item}</li>`).join("")}</ul>` : ""
      ),
    ])
    .optional()
    .default(""),
  status: z.enum(["draft", "published"]).default("draft"),
  isFeatured: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
  seoTitle: z.string().optional().or(z.literal("")),
  seoDescription: z.string().optional().or(z.literal("")),
});

export type ProjectInput = z.infer<typeof projectSchema>;

// Aliases for seamless backward compatibility
export const productSchema = projectSchema;
export type ProductInput = ProjectInput;


export function parseProjectFormData(formData: FormData) {
  const title = formData.get("title")?.toString().trim() || "";
  const slug = formData.get("slug")?.toString().trim().toLowerCase() || "";
  const shortDescription = formData.get("shortDescription")?.toString().trim() || "";
  const description = formData.get("description")?.toString().trim() || "";
  const price = formData.get("price")?.toString().trim() || "";
  const salePrice = formData.get("salePrice")?.toString().trim() || "";
  const paddlePriceId = formData.get("paddlePriceId")?.toString().trim() || "";
  const pricingPlans = [0, 1, 2]
    .map((idx) => {
      const name = formData.get(`plan_${idx}_name`)?.toString().trim() || "";
      const planPrice = formData.get(`plan_${idx}_price`)?.toString().trim() || "";
      if (!name || !planPrice) return null;
      return {
        name,
        subtitle: formData.get(`plan_${idx}_subtitle`)?.toString().trim() || undefined,
        price: planPrice,
        salePrice: formData.get(`plan_${idx}_sale_price`)?.toString().trim() || undefined,
        paddlePriceId: formData.get(`plan_${idx}_paddle_id`)?.toString().trim() || undefined,
        features: (formData.get(`plan_${idx}_features`)?.toString() || "")
          .split(/\r?\n/)
          .map((f) => f.trim())
          .filter(Boolean),
        isPopular: formData.get(`plan_${idx}_popular`) === "on",
      };
    })
    .filter((p): p is NonNullable<typeof p> => p !== null);

  const codecanyonUrl = formData.get("codecanyonUrl")?.toString().trim() || "";
  const demoUrl = formData.get("demoUrl")?.toString().trim() || "";
  const documentationUrl = formData.get("documentationUrl")?.toString().trim() || "";
  const version = formData.get("version")?.toString().trim() || "";
  const status = (formData.get("status")?.toString() || "draft") as "draft" | "published";
  const isFeatured = formData.get("isFeatured") === "on";
  const sortOrder = parseInt(formData.get("sortOrder")?.toString() || "0", 10);
  const seoTitle = formData.get("seoTitle")?.toString().trim() || "";
  const seoDescription = formData.get("seoDescription")?.toString().trim() || "";

  const rawTech = formData.get("technologies")?.toString() || "";
  const technologies = rawTech
    .split(/[,\n]/)
    .map((t) => t.trim())
    .filter(Boolean);

  const features = formData.get("features")?.toString().trim() || "";

  return {
    title,
    slug,
    shortDescription,
    description,
    price,
    salePrice,
    paddlePriceId,
    pricingPlans,
    codecanyonUrl,
    demoUrl,
    documentationUrl,
    version,
    technologies,
    features,
    status,
    isFeatured,
    sortOrder,
    seoTitle,
    seoDescription,
  };
}
