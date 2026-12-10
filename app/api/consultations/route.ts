import { NextResponse } from "next/server"
import { consultationInputSchema } from "@/lib/consultation/schema"
import { hashIp, memoryRateLimited, MAX_PER_WINDOW, windowStartIso } from "@/lib/consultation/rate-limit"
import { createServiceClient } from "@/lib/supabase/admin"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const MAX_BODY_BYTES = 20_000

function fail(status: number, code: string, message: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ ok: false, code, message, ...extra }, { status, headers: { "Cache-Control": "no-store" } })
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin")
  const host = request.headers.get("host")
  if (origin && host && new URL(origin).host !== host) return fail(403, "forbidden", "Request origin not allowed.")

  const raw = await request.text()
  if (raw.length > MAX_BODY_BYTES) return fail(413, "too_large", "Request is too large.")

  let json: unknown
  try {
    json = JSON.parse(raw)
  } catch {
    return fail(400, "invalid_json", "Invalid request.")
  }

  const parsed = consultationInputSchema.safeParse(json)
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0] ?? "form")] ??= issue.message
    if ("website" in fieldErrors) return fail(400, "rejected", "Unable to process this request.")
    return fail(422, "validation", "Please correct the highlighted fields.", { fieldErrors })
  }
  const input = parsed.data

  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
  let ipHash: string
  try {
    ipHash = hashIp(forwarded || request.headers.get("x-real-ip") || "unknown")
  } catch (err) {
    console.error("[consultations] configuration error:", err instanceof Error ? err.message : err)
    return fail(503, "not_configured", "Consultation requests are temporarily unavailable. Please call us directly.")
  }

  if (memoryRateLimited(ipHash)) {
    return fail(429, "rate_limited", "Too many requests. Please wait a few minutes and try again.")
  }

  try {
    const db = createServiceClient()

    const { count, error: countError } = await db
      .from("consultation_requests")
      .select("id", { count: "exact", head: true })
      .eq("ip_hash", ipHash)
      .gte("created_at", windowStartIso())
    if (countError) throw countError
    if ((count ?? 0) >= MAX_PER_WINDOW) {
      return fail(429, "rate_limited", "Too many requests. Please wait a few minutes and try again.")
    }

    const { data, error } = await db.rpc("submit_consultation_request", {
      p_idempotency_key: input.idempotencyKey,
      p_full_name: input.fullName,
      p_company_name: input.companyName ?? null,
      p_mobile_number: input.mobile,
      p_email: input.email ?? null,
      p_service: input.service,
      p_consultation_method: input.method,
      p_preferred_date: input.preferredDate ?? null,
      p_preferred_time: input.preferredTime ?? null,
      p_requirements: input.requirements ?? null,
      p_privacy_consent: true,
      p_source: input.source,
      p_ip_hash: ipHash,
    })

    const row = Array.isArray(data) ? data[0] : data
    if (error || !row) throw error ?? new Error("RPC returned no row")

    return NextResponse.json(
      { ok: true, duplicate: row.out_duplicate, reference: row.out_ref },
      { status: row.out_duplicate ? 200 : 201, headers: { "Cache-Control": "no-store" } },
    )
  } catch (err) {
    console.error("[consultations] submission failed:", err instanceof Error ? err.message : err)
    return fail(503, "db_error", "We could not save your request right now. Please try again, or call us directly.")
  }
}
