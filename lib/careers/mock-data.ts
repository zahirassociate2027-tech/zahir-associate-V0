import { z } from "zod"

export const ROLE_CATEGORY_KEYS = [
  "accounting",
  "internal-audit",
  "tax-vat",
  "corporate-compliance",
  "other",
] as const

export type RoleCategoryKey = (typeof ROLE_CATEGORY_KEYS)[number]

export type RoleCategory = {
  key: RoleCategoryKey
  title: string
  summary: string
  typicalAreas: string[]
  accent: "teal" | "navy" | "gold" | "emerald" | "slate"
}

export const TALENT_ARRANGEMENTS = [
  "Full-time",
  "Part-time",
  "Short-term / Project",
  "Remote",
  "Client-site",
] as const

export type TalentArrangement = (typeof TALENT_ARRANGEMENTS)[number]

export const EXPERIENCE_LEVELS = [
  "0–1 years",
  "1–3 years",
  "3–5 years",
  "5–8 years",
  "8+ years",
] as const

export const AVAILABILITY_OPTIONS = [
  "Immediate",
  "Within 2 weeks",
  "Within 1 month",
  "By project / flexible",
] as const

export const WORK_DURATIONS = [
  "Short-term / Project",
  "1–3 months",
  "3–6 months",
  "6–12 months",
  "Ongoing / Full-time",
] as const

export const TALENT_STATUSES = [
  "Received",
  "Shortlisted",
  "Interview",
  "Offered",
  "Assigned",
  "Closed",
] as const

export type TalentStatus = (typeof TALENT_STATUSES)[number]

export const REQUIREMENT_STATUSES = [
  "New",
  "Reviewing",
  "Matching",
  "Proposed",
  "Assigned",
  "Closed",
] as const

export type RequirementStatus = (typeof REQUIREMENT_STATUSES)[number]

export const CV_ALLOWED_EXTENSIONS = [".pdf", ".doc", ".docx"] as const
export const CV_ALLOWED_MIME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const
export const CV_MAX_BYTES = 5 * 1024 * 1024 // 5 MB preview limit

/**
 * Public role categories only — zero client names, client logos,
 * applicant profiles, or private contact information.
 */
export const ROLE_CATEGORIES: RoleCategory[] = [
  {
    key: "accounting",
    title: "Accounting",
    summary:
      "Bookkeeping, general ledger maintenance, reconciliations, payroll documentation, and financial reporting support.",
    typicalAreas: ["Accounts Officer", "Bookkeeper", "Management Reporting"],
    accent: "teal",
  },
  {
    key: "internal-audit",
    title: "Internal Audit",
    summary:
      "Control reviews, voucher verification, inventory checks, and internal audit documentation support.",
    typicalAreas: ["Internal Audit Executive", "Process Reviewer", "Control Testing"],
    accent: "navy",
  },
  {
    key: "tax-vat",
    title: "Tax & VAT",
    summary:
      "Routine income tax documentation, TDS/VDS tracking, VAT register maintenance, and filing preparation support.",
    typicalAreas: ["Tax Executive", "VAT Officer", "Compliance Coordinator"],
    accent: "gold",
  },
  {
    key: "corporate-compliance",
    title: "Corporate Compliance",
    summary:
      "Statutory records, meeting minutes, routine RJSC filing documentation, and governance tracking support.",
    typicalAreas: ["Corporate Associate", "Company Secretarial Support", "Documentation Officer"],
    accent: "emerald",
  },
  {
    key: "other",
    title: "Others",
    summary:
      "Related finance, administrative, ERP data entry, and project-based business support roles coordinated under Zahir & Associate.",
    typicalAreas: ["Finance Coordinator", "Payroll Support", "Project Support"],
    accent: "slate",
  },
]

export const ROLE_CATEGORY_LABELS: Record<RoleCategoryKey, string> = {
  accounting: "Accounting",
  "internal-audit": "Internal Audit",
  "tax-vat": "Tax & VAT",
  "corporate-compliance": "Corporate Compliance",
  other: "Others",
}

export const ASSIGNMENT_STATUSES = [
  "Shortlisted",
  "Interview",
  "Proposed",
  "Offered",
  "Assigned",
  "Released",
  "Closed",
] as const

export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number]

export const CONSENT_VERSION = "2026-12-27.v1"
export const DEFAULT_RETENTION_DAYS = 365

export function categoryKeyFromLabel(label: string): RoleCategoryKey {
  const normalized = label.trim().toLowerCase()
  const match = ROLE_CATEGORIES.find(
    (c) => c.key === normalized || c.title.toLowerCase() === normalized,
  )
  return match?.key ?? "other"
}

export const talentPoolPreviewSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your full name.").max(120, "Name is too long."),
  email: z.string().trim().max(254).refine((v) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), {
    error: "Please enter a valid email address.",
  }),
  mobile: z
    .string()
    .trim()
    .min(7, "Please enter a valid mobile number.")
    .max(24, "Mobile number is too long.")
    .refine((v) => /^[+\d\s\-()]{7,24}$/.test(v), {
      error: "Mobile number may contain digits, spaces, +, -, and parentheses only.",
    }),
  profession: z.string().trim().min(2, "Please select or enter your profession.").max(120),
  qualifications: z
    .string()
    .trim()
    .min(2, "Please enter your academic or professional qualifications.")
    .max(500, "Qualifications text is too long."),
  skills: z.string().trim().min(3, "Please list at least one key skill.").max(500),
  experience: z.enum(EXPERIENCE_LEVELS, { error: "Please select your experience level." }),
  arrangements: z
    .array(z.enum(TALENT_ARRANGEMENTS))
    .min(1, "Please select at least one preferred working arrangement."),
  availability: z.enum(AVAILABILITY_OPTIONS, { error: "Please select your availability." }),
  consent: z.literal(true, {
    error: "Please confirm consent and acknowledge that enlistment is not a job guarantee.",
  }),
  idempotencyKey: z.string().trim().min(16).max(100).optional(),
  website: z.string().max(0, "Invalid submission.").optional(),
})

export const clientRequirementPreviewSchema = z.object({
  companyName: z.string().trim().min(2, "Please enter the company name.").max(160),
  contactPerson: z.string().trim().min(2, "Please enter the contact person's name.").max(120),
  email: z.string().trim().max(254).refine((v) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), {
    error: "Please enter a valid email address.",
  }),
  mobile: z
    .string()
    .trim()
    .min(7, "Please enter a valid mobile number.")
    .max(24, "Mobile number is too long.")
    .refine((v) => /^[+\d\s\-()]{7,24}$/.test(v), {
      error: "Mobile number may contain digits, spaces, +, -, and parentheses only.",
    }),
  requiredRole: z.string().trim().min(2, "Please specify the required role.").max(120),
  headcount: z
    .number({ error: "Please enter a valid number of professionals." })
    .int("Must be a whole number.")
    .min(1, "At least 1 professional is required.")
    .max(50, "Maximum 50 professionals per request."),
  duration: z.enum(WORK_DURATIONS, { error: "Please select expected work duration." }),
  location: z.string().trim().min(2, "Please enter the work location or Remote.").max(120),
  skills: z.string().trim().min(3, "Please list key required skills.").max(500),
  scope: z.string().trim().min(10, "Please provide a brief scope (at least 10 characters).").max(1500),
  consent: z.literal(true, {
    error: "Please confirm consent for this inquiry.",
  }),
  idempotencyKey: z.string().trim().min(16).max(100).optional(),
  website: z.string().max(0, "Invalid submission.").optional(),
})

export const adminTalentPatchSchema = z.object({
  status: z.enum(TALENT_STATUSES).optional(),
  internalNotes: z.string().trim().max(4000).nullable().optional(),
})

export const adminRequirementPatchSchema = z.object({
  status: z.enum(REQUIREMENT_STATUSES).optional(),
  internalNotes: z.string().trim().max(4000).nullable().optional(),
})

export const adminAssignmentSchema = z.object({
  talentId: z.string().trim().min(3).max(80),
  requirementId: z.string().trim().min(3).max(80),
  status: z.enum(ASSIGNMENT_STATUSES),
  notes: z.string().trim().max(2000).nullable().optional(),
})

export function validateCvFile(file: File | null): string | null {
  if (!file) return "Please attach a dummy PDF, DOC, or DOCX file to preview validation."
  const lowerName = file.name.toLowerCase()
  const hasAllowedExtension = CV_ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))
  if (!hasAllowedExtension) {
    return "Only PDF, DOC, or DOCX files are accepted."
  }
  if (file.type && !CV_ALLOWED_MIME_TYPES.includes(file.type as (typeof CV_ALLOWED_MIME_TYPES)[number])) {
    return "Unsupported file type. Please choose a valid PDF, DOC, or DOCX document."
  }
  if (file.size <= 0) {
    return "The selected file appears to be empty."
  }
  if (file.size > CV_MAX_BYTES) {
    return "File size must be 5 MB or smaller."
  }
  return null
}
