import { z } from "zod"

/**
 * Canonical column definition for private internal `.xlsx` client workbooks.
 * Strictly isolated from public `/api/chat` — only accessible inside authenticated admin endpoints.
 */
export const XLSX_CLIENT_COLUMNS = [
  "clientName",
  "companyName",
  "email",
  "phone",
  "serviceType",
  "notes",
] as const

export type XlsxClientColumn = (typeof XLSX_CLIENT_COLUMNS)[number]

export const xlsxClientRecordSchema = z.object({
  clientName: z.string().trim().min(1, "Client name is required").max(160),
  companyName: z.string().trim().max(200).default(""),
  email: z
    .string()
    .trim()
    .max(254)
    .refine((val) => !val || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(val), "Invalid email address")
    .default(""),
  phone: z.string().trim().max(40).default(""),
  serviceType: z.string().trim().max(120).default(""),
  notes: z.string().trim().max(2000).default(""),
})

export type XlsxClientRecord = z.infer<typeof xlsxClientRecordSchema>

const HEADER_ALIASES: Record<string, XlsxClientColumn> = {
  clientname: "clientName",
  "client name": "clientName",
  name: "clientName",
  companyname: "companyName",
  "company name": "companyName",
  company: "companyName",
  email: "email",
  gmail: "email",
  "email address": "email",
  phone: "phone",
  mobile: "phone",
  "phone number": "phone",
  "contact number": "phone",
  servicetype: "serviceType",
  "service type": "serviceType",
  service: "serviceType",
  notes: "notes",
  note: "notes",
  remarks: "notes",
}

/** Normalizes raw spreadsheet row objects into validated private client records. */
export function normalizeXlsxClientRows(rawRows: Array<Record<string, unknown>>): {
  valid: XlsxClientRecord[]
  rejected: Array<{ rowIndex: number; reason: string }>
} {
  const valid: XlsxClientRecord[] = []
  const rejected: Array<{ rowIndex: number; reason: string }> = []

  rawRows.forEach((raw, idx) => {
    const mapped: Record<string, string> = {}
    for (const [key, value] of Object.entries(raw)) {
      const canonical = HEADER_ALIASES[key.trim().toLowerCase()]
      if (canonical && value !== null && value !== undefined) {
        mapped[canonical] = String(value).trim()
      }
    }

    const parsed = xlsxClientRecordSchema.safeParse(mapped)
    if (parsed.success) {
      valid.push(parsed.data)
    } else {
      rejected.push({
        rowIndex: idx + 1,
        reason: parsed.error.issues[0]?.message ?? "Invalid client row",
      })
    }
  })

  return { valid, rejected }
}
