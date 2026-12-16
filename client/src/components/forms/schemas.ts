import * as z from "zod/mini";
import { LIMITS } from "../../../../shared/constants";

export const categoryOptionSchema = z.object({
  name: z.string().check(z.minLength(1, "Select an activity name")),
  categoryName: z.string(),
  categoryId: z.string(),
  active: z.boolean(),
});

export const dateSchema = z.date({ error: "Date is required" });

export const timeSpentSchema = z.string().check(
  z.refine((value) => {
    const trimmed = value.trim();
    if (trimmed === "") return true;
    const numeric = Number(trimmed);
    return (
      Number.isFinite(numeric) &&
      numeric >= 0 &&
      numeric <= LIMITS.MAX_TIME_SPENT
    );
  }, `Enter minutes between 0 and ${LIMITS.MAX_TIME_SPENT}`)
);

export const descriptionSchema = z
  .string()
  .check(
    z.maxLength(
      LIMITS.DESCRIPTION_MAX,
      `Keep notes under ${LIMITS.DESCRIPTION_MAX} characters`
    )
  );

const activityFormSchema = z.object({
  date: dateSchema,
  category: categoryOptionSchema,
});

export const detailedActivityFormSchema = z.extend(activityFormSchema, {
  intensity: z.enum(["low", "medium", "high", ""]),
  timeSpent: timeSpentSchema,
  description: descriptionSchema,
});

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
