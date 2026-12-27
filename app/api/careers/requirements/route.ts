import { NextResponse } from "next/server"
import { randomUUID } from "crypto"
import { clientRequirementPreviewSchema } from "@/lib/careers/mock-data"
import { submitRequirementRecord } from "@/lib/careers/repository"
import {
  PRIVATE_CAREER_HEADERS,
  checkMemoryRateLimit,
  hashClientIp,
  verifyOrigin,
} from "@/lib/careers/security"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const MAX_BODY_BYTES = 24_000

function fail(status: number, code: string, message: string, extra?: Record<string, unknown>) {
  return NextResponse.json(
    { ok: false, code, message, ...extra },
    { status, headers: PRIVATE_CAREER_HEADERS },
  )
}

/** Public users may submit only — never read Client Requirement records. */
export async function GET() {
  return fail(405, "method_not_allowed", "Method not allowed.")
}

export async function POST(request: Request) {
  if (!verifyOrigin(request)) {
    return fail(403, "forbidden", "Request origin not allowed.")
  }

  let ipHash: string
  try {
    ipHash = hashClientIp(request)
  } catch {
    return fail(503, "not_configured", "Intake service is temporarily unavailable.")
  }

  const rl = checkMemoryRateLimit("requirement", ipHash)
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, code: "rate_limited", message: "Too many submissions. Please wait a few minutes and try again." },
      { status: 429, headers: { ...PRIVATE_CAREER_HEADERS, "Retry-After": String(rl.retryAfterSec) } },
    )
  }

  const raw = await request.text()
  if (raw.length > MAX_BODY_BYTES) {
    return fail(413, "too_large", "Request payload is too large.")
  }

  let json: unknown
  try {
    json = JSON.parse(raw)
  } catch {
    return fail(400, "invalid_json", "Invalid request body.")
  }

  const bodyObj = (json && typeof json === "object" ? json : {}) as Record<string, unknown>
  const rawIdempotency = typeof bodyObj.idempotencyKey === "string" ? bodyObj.idempotencyKey.trim() : ""
  const idempotencyKey = rawIdempotency.length >= 16 ? rawIdempotency : `srv-${randomUUID()}`

  const parsed = clientRequirementPreviewSchema.safeParse({
    ...bodyObj,
    headcount: Number(bodyObj.headcount),
    idempotencyKey,
  })

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form")
      fieldErrors[key] ??= issue.message
    }
    if ("website" in fieldErrors) {
      return fail(400, "rejected", "Unable to process this request.")
    }
    return fail(422, "validation", "Please correct the highlighted fields.", { fieldErrors })
  }

  try {
    const result = await submitRequirementRecord({
      idempotencyKey,
      companyName: parsed.data.companyName,
      contactPerson: parsed.data.contactPerson,
      email: parsed.data.email,
      mobile: parsed.data.mobile,
      requiredRole: parsed.data.requiredRole,
      headcount: parsed.data.headcount,
      duration: parsed.data.duration,
      location: parsed.data.location,
      skills: parsed.data.skills,
      scope: parsed.data.scope,
      ipHash,
    })

    if (!result.ok) {
      return fail(result.code === "rate_limited" ? 429 : 503, result.code, result.message)
    }

    return NextResponse.json(
      {
        ok: true,
        duplicate: result.duplicate,
        reference: result.reference,
        mode: result.mode,
        consentAt: result.consentAt,
        message: result.duplicate
          ? "A matching requirement was already received recently."
          : "Your requirement has been received privately by Zahir & Associate.",
      },
      { status: result.duplicate ? 200 : 201, headers: PRIVATE_CAREER_HEADERS },
    )
  } catch {
    return fail(503, "server_error", "We could not save your request right now. Please try again.")
  }
}
