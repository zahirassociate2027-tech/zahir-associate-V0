import { z } from "zod"

export const CONSULTATION_SERVICES = [
  "Tax Compliance",
  "VAT Compliance",
  "Accounts Preparation",
  "RJSC Services",
  "SME 360°",
  "Other Consultation",
] as const

export const CONSULTATION_METHODS = ["Phone Call", "Online Meeting", "In-person Meeting"] as const

export const CONSULTATION_STATUSES = ["New", "Contacted", "Scheduled", "Completed", "Converted", "Cancelled"] as const

export type ConsultationService = (typeof CONSULTATION_SERVICES)[number]
export type ConsultationMethod = (typeof CONSULTATION_METHODS)[number]
export type ConsultationStatus = (typeof CONSULTATION_STATUSES)[number]
export type ConsultationSource = "website" | "chatbot"

export const BD_TIME_ZONE = "Asia/Dhaka"

/** Normalises 01XXXXXXXXX, 8801XXXXXXXXX, +8801XXXXXXXXX to +8801XXXXXXXXX. Returns null when invalid. */
export function normalizeBdMobile(input: string): string | null {
  const digits = input.replace(/[\s\-().]/g, "")
  const match = digits.match(/^(?:\+?880|0)(1[3-9]\d{8})$/)
  return match ? `+880${match[1]}` : null
}

/** Today's date (YYYY-MM-DD) in Asia/Dhaka. */
export function todayInDhaka(offsetDays = 0): string {
  const base = new Date(Date.now() + offsetDays * 86_400_000)
  return new Intl.DateTimeFormat("en-CA", { timeZone: BD_TIME_ZONE }).format(base)
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be ${max} characters or fewer`)
    .optional()
    .transform((v) => (v ? v : undefined))

export const consultationInputSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your full name").max(120, "Name is too long"),
  companyName: optionalText(160),
  mobile: z
    .string()
    .trim()
    .min(1, "Mobile number is required")
    .transform((v, ctx) => {
      const normalized = normalizeBdMobile(v)
      if (!normalized) {
        ctx.addIssue({ code: "custom", message: "Enter a valid Bangladesh mobile number, e.g. 01712345678" })
        return z.NEVER
      }
      return normalized
    }),
  email: z
    .string()
    .trim()
    .max(254)
    .optional()
    .transform((v) => (v ? v : undefined))
    .refine((v) => !v || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), "Enter a valid email address"),
  service: z.enum(CONSULTATION_SERVICES, { errorMap: () => ({ message: "Please select a service" }) }),
  method: z.enum(CONSULTATION_METHODS, { errorMap: () => ({ message: "Please select a consultation method" }) }),
  preferredDate: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined))
    .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), "Invalid date")
    .refine((v) => !v || v >= todayInDhaka(), "Preferred date cannot be in the past (Bangladesh time)")
    .refine((v) => !v || v <= todayInDhaka(120), "Please choose a date within the next 120 days"),
  preferredTime: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined))
    .refine((v) => !v || /^([01]\d|2[0-3]):[0-5]\d$/.test(v), "Invalid time"),
  requirements: optionalText(1500),
  privacyConsent: z.literal(true, { errorMap: () => ({ message: "You must agree to the privacy statement" }) }),
  source: z.enum(["website", "chatbot"]).default("website"),
  idempotencyKey: z.string().uuid().optional(),
  website: z.string().max(0).optional(), // honeypot
})

export type ConsultationInput = z.infer<typeof consultationInputSchema>

export const adminUpdateSchema = z.object({
  status: z.enum(CONSULTATION_STATUSES).optional(),
  assignedStaff: z
    .string()
    .trim()
    .max(120)
    .nullish()
    .transform((v) => (v ? v : null)),
  internalRemarks: z
    .string()
    .trim()
    .max(4000)
    .nullish()
    .transform((v) => (v ? v : null)),
})
