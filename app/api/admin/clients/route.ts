import { NextResponse } from "next/server"
import { z } from "zod"
import { getAdmin } from "@/lib/admin/auth"
import {
  normalizeXlsxClientRows,
  XLSX_CLIENT_COLUMNS,
  xlsxClientRecordSchema,
} from "@/lib/clients/xlsx-schema"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const validateWorkbookSchema = z.object({
  rows: z.array(z.record(z.string(), z.unknown())).max(500, "Maximum 500 rows per batch."),
})

const PRIVATE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  "X-Robots-Tag": "noindex, nofollow",
}

/**
 * Admin-only endpoint describing and validating private `.xlsx` client records.
 * Completely separate from `/api/chat` so client emails/phones are never exposed publicly.
 */
export async function GET() {
  const auth = await getAdmin()
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.reason },
      {
        status: auth.reason === "unauthenticated" ? 401 : auth.reason === "forbidden" ? 403 : 500,
        headers: PRIVATE_HEADERS,
      },
    )
  }

  return NextResponse.json(
    {
      visibility: "admin-only",
      publicChatAccess: false,
      columns: XLSX_CLIENT_COLUMNS,
      admin: { email: auth.admin.email, role: auth.admin.role },
    },
    { headers: PRIVATE_HEADERS },
  )
}

export async function POST(request: Request) {
  const auth = await getAdmin()
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.reason },
      {
        status: auth.reason === "unauthenticated" ? 401 : auth.reason === "forbidden" ? 403 : 500,
        headers: PRIVATE_HEADERS,
      },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400, headers: PRIVATE_HEADERS })
  }

  const parsed = validateWorkbookSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid workbook payload." },
      { status: 400, headers: PRIVATE_HEADERS },
    )
  }

  const result = normalizeXlsxClientRows(parsed.data.rows)
  const sampleValidated = result.valid.every((row) => xlsxClientRecordSchema.safeParse(row).success)

  return NextResponse.json(
    {
      visibility: "admin-only",
      publicChatAccess: false,
      validated: sampleValidated,
      acceptedCount: result.valid.length,
      rejected: result.rejected,
      records: result.valid,
    },
    { headers: PRIVATE_HEADERS },
  )
}
