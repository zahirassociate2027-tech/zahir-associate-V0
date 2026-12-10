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
  const ipHash = hashIp(forwarded || request.headers.get("x-real-ip") || "unknown")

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

    if (input.idempotencyKey) {
      const { data: existing } = await db
        .from("consultation_requests")
        .select("request_ref")
        .eq("idempotency_key", input.idempotencyKey)
        .maybeSingle()
      if (existing) return NextResponse.json({ ok: true, duplicate: true, reference: existing.request_ref })
    }

    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString()
    const { data: recent } = await db
      .from("consultation_requests")
      .select("request_ref")
      .eq("mobile_number", input.mobile)
      .eq("service", input.service)
      .neq("status", "Cancelled")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
    if (recent) return NextResponse.json({ ok: true, duplicate: true, reference: recent.request_ref })

    const { data, error } = await db
      .from("consultation_requests")
      .insert({
        full_name: input.fullName,
        company_name: input.companyName ?? null,
        mobile_number: input.mobile,
        email: input.email ?? null,
        service: input.service,
        consultation_method: input.method,
        preferred_date: input.preferredDate ?? null,
        preferred_time: input.preferredTime ?? null,
        requirements: input.requirements ?? null,
        privacy_consent: true,
        status: "New",
        source: input.source,
        idempotency_key: input.idempotencyKey ?? null,
        ip_hash: ipHash,
      })
      .select("request_ref")
      .single()

    if (error || !data) throw error ?? new Error("Insert returned no row")

    return NextResponse.json({ ok: true, duplicate: false, reference: data.request_ref }, { status: 201, headers: { "Cache-Control": "no-store" } })
  } catch (err) {
    console.error("[consultations] submission failed:", err instanceof Error ? err.message : err)
    return fail(503, "db_error", "We could not save your request right now. Please try again, or call us directly.")
  }
}
