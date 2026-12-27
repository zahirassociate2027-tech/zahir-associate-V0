import { NextResponse } from "next/server"
import { randomUUID } from "crypto"
import { CV_MAX_BYTES, talentPoolPreviewSchema, type TalentArrangement } from "@/lib/careers/mock-data"
import { submitTalentRecord } from "@/lib/careers/repository"
import {
  PRIVATE_CAREER_HEADERS,
  checkMemoryRateLimit,
  hashClientIp,
  verifyCvFileContent,
  verifyOrigin,
} from "@/lib/careers/security"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const MAX_MULTIPART_BYTES = CV_MAX_BYTES + 256 * 1024

function fail(status: number, code: string, message: string, extra?: Record<string, unknown>) {
  return NextResponse.json(
    { ok: false, code, message, ...extra },
    { status, headers: PRIVATE_CAREER_HEADERS },
  )
}

/** Public users may submit only — never read Talent Pool records. */
export async function GET() {
  return fail(405, "method_not_allowed", "Method not allowed.")
}

export async function POST(request: Request) {
  if (!verifyOrigin(request)) {
    return fail(403, "forbidden", "Request origin not allowed.")
  }

  const contentLengthHeader = request.headers.get("content-length")
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader)
    if (Number.isFinite(declared) && declared > MAX_MULTIPART_BYTES) {
      return fail(413, "too_large", "Upload exceeds maximum allowed size (5 MB CV limit).")
    }
  }

  const contentType = request.headers.get("content-type") ?? ""
  if (!contentType.toLowerCase().includes("multipart/form-data")) {
    return fail(415, "unsupported_media_type", "Multipart form data is required.")
  }

  let ipHash: string
  try {
    ipHash = hashClientIp(request)
  } catch {
    return fail(503, "not_configured", "Intake service is temporarily unavailable.")
  }

  const rl = checkMemoryRateLimit("talent", ipHash)
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, code: "rate_limited", message: "Too many submissions. Please wait a few minutes and try again." },
      { status: 429, headers: { ...PRIVATE_CAREER_HEADERS, "Retry-After": String(rl.retryAfterSec) } },
    )
  }

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return fail(400, "invalid_form", "Could not read form submission.")
  }

  const arrangements = form
    .getAll("arrangements")
    .map((v) => String(v))
    .filter(Boolean) as TalentArrangement[]

  const rawIdempotency = String(form.get("idempotencyKey") ?? "").trim()
  const idempotencyKey = rawIdempotency.length >= 16 ? rawIdempotency : `srv-${randomUUID()}`

  const parsed = talentPoolPreviewSchema.safeParse({
    fullName: String(form.get("fullName") ?? ""),
    email: String(form.get("email") ?? ""),
    mobile: String(form.get("mobile") ?? ""),
    profession: String(form.get("profession") ?? ""),
    qualifications: String(form.get("qualifications") ?? ""),
    skills: String(form.get("skills") ?? ""),
    experience: String(form.get("experience") ?? ""),
    arrangements,
    availability: String(form.get("availability") ?? ""),
    consent: form.get("consent") === "on" || form.get("consent") === "true",
    idempotencyKey,
    website: String(form.get("website") ?? ""),
  })

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form")
      fieldErrors[key] ??= issue.message
    }
    if ("website" in fieldErrors) {
      return fail(400, "rejected", "Unable to process this submission.")
    }
    return fail(422, "validation", "Please correct the highlighted fields.", { fieldErrors })
  }

  const cvEntry = form.get("cvFile")
  if (!(cvEntry instanceof File)) {
    return fail(422, "validation", "Please attach a valid PDF, DOC, or DOCX CV file.", {
      fieldErrors: { cvFile: "Please attach a PDF, DOC, or DOCX file (max 5 MB)." },
    })
  }
  if (cvEntry.size > CV_MAX_BYTES) {
    return fail(413, "file_too_large", "CV file size must be 5 MB or smaller.", {
      fieldErrors: { cvFile: "File size must be 5 MB or smaller." },
    })
  }

  const cvBuffer = Buffer.from(await cvEntry.arrayBuffer())
  const verifiedCv = verifyCvFileContent(cvBuffer, cvEntry.name, cvEntry.type)
  if (!verifiedCv.ok) {
    return fail(422, verifiedCv.code, verifiedCv.message, {
      fieldErrors: { cvFile: verifiedCv.message },
    })
  }

  try {
    const result = await submitTalentRecord({
      idempotencyKey,
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      mobile: parsed.data.mobile,
      profession: parsed.data.profession,
      qualifications: parsed.data.qualifications,
      skills: parsed.data.skills,
      experience: parsed.data.experience,
      arrangements: parsed.data.arrangements,
      availability: parsed.data.availability,
      ipHash,
      cv: verifiedCv,
      cvBuffer,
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
        safeFilename: verifiedCv.safeFilename,
        fileSizeBytes: verifiedCv.sizeBytes,
        message: result.duplicate
          ? "A matching submission was already received recently."
          : "Your enlistment has been recorded for review by Zahir & Associate. Enlistment is not a job guarantee.",
      },
      { status: result.duplicate ? 200 : 201, headers: PRIVATE_CAREER_HEADERS },
    )
  } catch {
    return fail(503, "server_error", "We could not process your enlistment right now. Please try again.")
  }
}
