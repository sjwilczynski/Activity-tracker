import * as z from "zod/mini";

export const categoryOptionSchema = z.object({
  name: z.string().check(z.minLength(1, "Category is required")),
  categoryName: z.string(),
  categoryId: z.string().check(z.minLength(1, "Category ID is required")),
  active: z.boolean(),
});

export const dateSchema = z.date({ error: "Date is required" });

export const activityFormSchema = z.object({
  date: dateSchema,
  category: categoryOptionSchema,
});

export const detailedActivityFormSchema = z.extend(activityFormSchema, {
  intensity: z.enum(["low", "medium", "high", ""]),
  timeSpent: z
    .string()
    .check(
      z.refine(
        (v) => v === "" || (!isNaN(Number(v)) && Number(v) >= 0),
        "Must be a non-negative number"
      )
    ),
  description: z.string().check(z.maxLength(500)),
});

export type ActivityFormValues = z.infer<typeof activityFormSchema>;
export type DetailedActivityFormValues = z.infer<
  typeof detailedActivityFormSchema
>;

const FILE_SIZE = 1000 * 1024; // 1MB
const SUPPORTED_FORMATS = ["application/json"];

export const fileSchema = z
  .nullable(
    z.instanceof(File, { error: "File is required" }).check(
      z.refine((file) => file.size <= FILE_SIZE, "File too large"),
      z.refine(
        (file) => SUPPORTED_FORMATS.includes(file.type),
        "Unsupported format"
      )
    )
  )
  .check(z.refine((file): file is File => file !== null, "File is required"));
