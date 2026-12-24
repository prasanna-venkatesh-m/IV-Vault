import { z } from "zod";

export const categoryInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Category name is required.")
    .max(80, "Category name must be at most 80 characters."),
  description: z
    .string()
    .trim()
    .max(500, "Description must be at most 500 characters.")
    .default(""),
  sortOrder: z.coerce
    .number()
    .int()
    .min(0, "Sort order must be 0 or greater.")
    .max(9999)
    .default(0),
});

export const subcategoryInputSchema = categoryInputSchema.extend({
  categoryId: z.string().uuid("Select a valid parent category."),
});

export const roleInputSchema = categoryInputSchema;

export type CategoryFormInput = z.input<typeof categoryInputSchema>;
export type CategoryFormValues = z.output<typeof categoryInputSchema>;
export type SubcategoryFormInput = z.input<typeof subcategoryInputSchema>;
export type SubcategoryFormValues = z.output<typeof subcategoryInputSchema>;
export type RoleFormInput = z.input<typeof roleInputSchema>;
export type RoleFormValues = z.output<typeof roleInputSchema>;

export function slugifyTaxonomyName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/c#/g, "csharp")
    .replace(/\.net/g, "dotnet")
    .replace(/\+\+/g, "plusplus")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return (slug || "item").slice(0, 100);
}
