import "server-only"
import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto"
import { CV_MAX_BYTES } from "./mock-data"

export const PRIVATE_CAREER_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
}

// Ephemeral in-memory fallbacks (never written to disk, never exposed to client).
const EPHEMERAL_RATE_SALT = randomBytes(32).toString("hex")
const EPHEMERAL_SIGNING_KEY = randomBytes(32)

function getSigningKey(): Buffer {
  const configured = process.env.CAREERS_SIGNING_SECRET
  if (configured && configured.length >= 32) {
    return Buffer.from(configured, "utf8")
  }
  return EPHEMERAL_SIGNING_KEY
}

function getRateSalt(): string {
  const salt = process.env.RATE_LIMIT_SALT
  if (salt && salt.length >= 32) return salt
  // In Supabase production mode, fail closed if RATE_LIMIT_SALT is unset.
  if (process.env.CAREERS_BACKEND === "supabase") {
    throw new Error("RATE_LIMIT_SALT must be configured (min 32 chars) in supabase mode.")
  }
  return EPHEMERAL_RATE_SALT
}

export function hashClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
  const ip = forwarded || request.headers.get("x-real-ip") || "unknown"
  const salt = getRateSalt()
  return createHash("sha256").update(`${salt}:careers:${ip}`).digest("hex").slice(0, 40)
}

export function hashActorKey(actor: string): string {
  const salt = getRateSalt()
  return createHash("sha256").update(`${salt}:actor:${actor}`).digest("hex").slice(0, 40)
}

export function verifyOrigin(request: Request): boolean {
  const origin = request.headers.get("origin")
  if (!origin) return true
  const host = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || request.headers.get("host")
  if (!host) return false
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

type RateScope = "talent" | "requirement" | "cv_signed_url"

const RATE_RULES: Record<RateScope, { windowMs: number; max: number }> = {
  talent: { windowMs: 10 * 60 * 1000, max: 3 },
  requirement: { windowMs: 10 * 60 * 1000, max: 5 },
  cv_signed_url: { windowMs: 10 * 60 * 1000, max: 30 },
}

const rateBuckets = new Map<string, number[]>()

export function checkMemoryRateLimit(scope: RateScope, key: string): { allowed: boolean; retryAfterSec: number } {
  const rule = RATE_RULES[scope]
  const now = Date.now()
  const bucketKey = `${scope}:${key}`
  const recent = (rateBuckets.get(bucketKey) ?? []).filter((t) => now - t < rule.windowMs)

  if (recent.length >= rule.max) {
    const oldest = recent[0] ?? now
    const retryAfterSec = Math.max(1, Math.ceil((rule.windowMs - (now - oldest)) / 1000))
    return { allowed: false, retryAfterSec }
  }

  recent.push(now)
  rateBuckets.set(bucketKey, recent)

  if (rateBuckets.size > 5000) {
    for (const [k, timestamps] of rateBuckets) {
      if (timestamps.every((t) => now - t >= rule.windowMs)) rateBuckets.delete(k)
    }
  }

  return { allowed: true, retryAfterSec: 0 }
}

/** Test-only helper to clear in-memory rate limits cleanly between test cases. */
export function _resetCareerRateLimitsForTest(): void {
  rateBuckets.clear()
}

type AllowedCvMime =
  | "application/pdf"
  | "application/msword"
  | "application/vnd.openxmlformats-officedocument.wordprocessingml.document"

export type VerifiedCv =
  | {
      ok: true
      safeFilename: string
      extension: ".pdf" | ".doc" | ".docx"
      detectedMime: AllowedCvMime
      sizeBytes: number
      sha256: string
    }
  | { ok: false; code: string; message: string }

const EXT_TO_MIME: Record<".pdf" | ".doc" | ".docx", AllowedCvMime> = {
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}

export function sanitizeCvFilename(rawName: string): string {
  const base = rawName.replaceAll("\\", "/").split("/").pop() ?? "cv"
  const noNulls = base.replace(/[\u0000-\u001f\u007f]/g, "")
  const dotIdx = noNulls.lastIndexOf(".")
  const rawExt = dotIdx >= 0 ? noNulls.slice(dotIdx).toLowerCase() : ""
  const ext = rawExt === ".pdf" || rawExt === ".doc" || rawExt === ".docx" ? rawExt : ""
  const rawStem = (dotIdx >= 0 ? noNulls.slice(0, dotIdx) : noNulls)
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^[-_.]+|[-_.]+$/g, "")
    .slice(0, 80)
  const stem = rawStem || "candidate-cv"
  return `${stem}${ext}`
}

function hasPrefix(buf: Uint8Array, bytes: number[]): boolean {
  if (buf.length < bytes.length) return false
  for (let i = 0; i < bytes.length; i++) {
    if (buf[i] !== bytes[i]) return false
  }
  return true
}

function isDangerousSignature(buf: Uint8Array): boolean {
  // Windows PE (MZ), Linux ELF, Mach-O, shell shebang (#!)
  if (hasPrefix(buf, [0x4d, 0x5a])) return true
  if (hasPrefix(buf, [0x7f, 0x45, 0x4c, 0x46])) return true
  if (hasPrefix(buf, [0x23, 0x21])) return true
  if (hasPrefix(buf, [0xfe, 0xed, 0xfa, 0xce]) || hasPrefix(buf, [0xfe, 0xed, 0xfa, 0xcf])) return true
  const head = Buffer.from(buf.subarray(0, Math.min(buf.length, 512))).toString("utf8").trimStart().toLowerCase()
  if (
    head.startsWith("<!doctype html") ||
    head.startsWith("<html") ||
    head.startsWith("<script") ||
    head.startsWith("<svg") ||
    head.startsWith("<?php")
  ) {
    return true
  }
  return false
}

export function verifyCvFileContent(
  buffer: Buffer,
  originalName: string,
  claimedMime: string,
): VerifiedCv {
  if (!buffer || buffer.length <= 0) {
    return { ok: false, code: "empty_file", message: "The uploaded CV file is empty." }
  }
  if (buffer.length > CV_MAX_BYTES) {
    return { ok: false, code: "file_too_large", message: "CV file size must be 5 MB or smaller." }
  }

  const safeFilename = sanitizeCvFilename(originalName)
  const extMatch = /\.(pdf|doc|docx)$/.exec(safeFilename)
  if (!extMatch) {
    return { ok: false, code: "invalid_extension", message: "Only PDF, DOC, or DOCX files are accepted." }
  }
  const extension = `.${extMatch[1]}` as ".pdf" | ".doc" | ".docx"

  if (isDangerousSignature(buffer)) {
    return { ok: false, code: "unsafe_file_type", message: "File content is not an allowed document format." }
  }

  let detectedMime: "application/pdf" | "application/msword" | "application/vnd.openxmlformats-officedocument.wordprocessingml.document" | null = null

  // PDF: %PDF-
  if (hasPrefix(buffer, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    detectedMime = "application/pdf"
  }
  // DOC (OLE2 Compound File Binary)
  else if (hasPrefix(buffer, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) {
    detectedMime = "application/msword"
  }
  // DOCX (ZIP/OOXML archive containing [Content_Types].xml and word/, without macros)
  else if (hasPrefix(buffer, [0x50, 0x4b, 0x03, 0x04])) {
    const asciiView = buffer.toString("latin1")
    if (asciiView.includes("vbaProject.bin")) {
      return { ok: false, code: "macros_blocked", message: "Macro-enabled Word documents are not allowed." }
    }
    if (asciiView.includes("[Content_Types].xml") && asciiView.includes("word/")) {
      detectedMime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    }
  }

  if (!detectedMime) {
    return {
      ok: false,
      code: "signature_mismatch",
      message: "Actual file contents do not match a valid PDF, DOC, or DOCX document.",
    }
  }

  const expectedMime = EXT_TO_MIME[extension]
  if (detectedMime !== expectedMime) {
    return {
      ok: false,
      code: "extension_mismatch",
      message: "File extension does not match the actual document type.",
    }
  }

  if (claimedMime && claimedMime !== "application/octet-stream" && claimedMime !== expectedMime) {
    return {
      ok: false,
      code: "mime_mismatch",
      message: "Declared file type does not match the uploaded document.",
    }
  }

  const sha256 = createHash("sha256").update(buffer).digest("hex")

  return {
    ok: true,
    safeFilename,
    extension,
    detectedMime,
    sizeBytes: buffer.length,
    sha256,
  }
}

export type SignedCvTokenPayload = {
  talentId: string
  storagePath: string
  exp: number // unix seconds
  nonce: string
}

export function createSignedCvToken(talentId: string, storagePath: string, ttlSeconds = 60): {
  token: string
  expiresAt: string
} {
  const safeTtl = Math.min(Math.max(ttlSeconds, 15), 120)
  const exp = Math.floor(Date.now() / 1000) + safeTtl
  const payload: SignedCvTokenPayload = {
    talentId,
    storagePath,
    exp,
    nonce: randomBytes(12).toString("hex"),
  }
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url")
  const sig = createHmac("sha256", getSigningKey()).update(encoded).digest("base64url")
  return {
    token: `${encoded}.${sig}`,
    expiresAt: new Date(exp * 1000).toISOString(),
  }
}

export function verifySignedCvToken(
  token: string,
): { ok: true; payload: SignedCvTokenPayload } | { ok: false; reason: "invalid" | "expired" } {
  const parts = token.split(".")
  if (parts.length !== 2 || !parts[0] || !parts[1]) return { ok: false, reason: "invalid" }
  const [encoded, providedSig] = parts
  const expectedSig = createHmac("sha256", getSigningKey()).update(encoded).digest("base64url")
  const a = Buffer.from(providedSig, "utf8")
  const b = Buffer.from(expectedSig, "utf8")
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, reason: "invalid" }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SignedCvTokenPayload
    if (!parsed.talentId || !parsed.storagePath || typeof parsed.exp !== "number") {
      return { ok: false, reason: "invalid" }
    }
    if (parsed.exp < Math.floor(Date.now() / 1000)) {
      return { ok: false, reason: "expired" }
    }
    return { ok: true, payload: parsed }
  } catch {
    return { ok: false, reason: "invalid" }
  }
}

/** Safe structured event logging — never prints PII, tokens, or file contents. */
export function logCareerEvent(event: string, meta?: Record<string, string | number | boolean>): void {
  if (process.env.NODE_ENV === "test") return
  const safeMeta = meta ? ` ${JSON.stringify(meta)}` : ""
  console.info(`[careers] ${event}${safeMeta}`)
}
