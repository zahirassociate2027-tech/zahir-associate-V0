import { NextResponse } from "next/server"
import { z } from "zod"
import { getAdmin } from "@/lib/admin/auth"
import { issueSignedCvLink, resolveSignedCvBlob } from "@/lib/careers/repository"
import {
  PRIVATE_CAREER_HEADERS,
  checkMemoryRateLimit,
  hashActorKey,
  verifyOrigin,
} from "@/lib/careers/security"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const issueSchema = z.object({
  talentId: z.string().trim().min(3).max(80),
})

function denied(reason: "unauthenticated" | "forbidden" | "error") {
  return NextResponse.json(
    { ok: false, error: reason },
    {
      status: reason === "unauthenticated" ? 401 : reason === "forbidden" ? 403 : 500,
      headers: PRIVATE_CAREER_HEADERS,
    },
  )
}

/** Issue a short-lived (60s) signed CV download URL — admin-only and rate-limited. */
export async function POST(request: Request) {
  const auth = await getAdmin()
  if (!auth.ok) return denied(auth.reason)
  if (!verifyOrigin(request)) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403, headers: PRIVATE_CAREER_HEADERS })
  }

  const rl = checkMemoryRateLimit("cv_signed_url", hashActorKey(auth.admin.userId))
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: "rate_limited" },
      { status: 429, headers: { ...PRIVATE_CAREER_HEADERS, "Retry-After": String(rl.retryAfterSec) } },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400, headers: PRIVATE_CAREER_HEADERS })
  }

  const parsed = issueSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "validation" }, { status: 422, headers: PRIVATE_CAREER_HEADERS })
  }

  const res = await issueSignedCvLink(parsed.data.talentId, auth.admin, 60)
  if (!res.ok) {
    return NextResponse.json(
      { ok: false, error: res.code },
      {
        status: res.code === "not_found" || res.code === "cv_deleted" ? 404 : 503,
        headers: PRIVATE_CAREER_HEADERS,
      },
    )
  }

  return NextResponse.json(
    {
      ok: true,
      signedUrl: res.url,
      expiresAt: res.expiresAt,
      ttlSeconds: 60,
      safeFilename: res.safeFilename,
      mode: res.mode,
    },
    { headers: PRIVATE_CAREER_HEADERS },
  )
}

/**
 * Serve sandbox private CV blob only when BOTH:
 *  1) caller is an authenticated active admin (getAdmin()), AND
 *  2) HMAC-SHA256 token is valid, untampered, and unexpired (60s TTL).
 */
export async function GET(request: Request) {
  const auth = await getAdmin()
  if (!auth.ok) return denied(auth.reason)

  const token = new URL(request.url).searchParams.get("token") ?? ""
  if (!token) {
    return NextResponse.json({ ok: false, error: "missing_token" }, { status: 400, headers: PRIVATE_CAREER_HEADERS })
  }

  const resolved = await resolveSignedCvBlob(token)
  if (!resolved.ok) {
    return NextResponse.json(
      { ok: false, error: resolved.code },
      { status: resolved.code === "expired" ? 410 : resolved.code === "not_found" ? 404 : 403, headers: PRIVATE_CAREER_HEADERS },
    )
  }

  return new Response(new Uint8Array(resolved.bytes), {
    status: 200,
    headers: {
      ...PRIVATE_CAREER_HEADERS,
      "Content-Type": resolved.mime,
      "Content-Disposition": `attachment; filename="${resolved.safeFilename}"`,
      "Content-Length": String(resolved.bytes.length),
    },
  })
}
