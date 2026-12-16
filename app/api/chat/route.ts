import { NextResponse } from "next/server"
import { z } from "zod"
import { getGeminiClient } from "@/lib/ai/gemini"
import { ZA_CHAT_SYSTEM_INSTRUCTION } from "@/lib/ai/za-knowledge-base"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const CHAT_MODEL = "gemini-4-hydrogen"
const RATE_LIMIT_WINDOW_MS = 60_000
const RATE_LIMIT_MAX_REQUESTS = 20

const ipHits = new Map<string, number[]>()

const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1, "Message cannot be empty.").max(2000, "Message is too long."),
})

const chatRequestSchema = z.object({
  messages: z
    .array(messageSchema)
    .min(1, "At least one message is required.")
    .max(24, "Conversation limit reached. Please start a new chat.")
    .refine((items) => items[items.length - 1]?.role === "user", {
      message: "The latest message must come from the user.",
    }),
})

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim()
    if (first) return first
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown"
}

function isRateLimited(ip: string): boolean {
  const now = Date.now()
  const recent = (ipHits.get(ip) ?? []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS)
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    ipHits.set(ip, recent)
    return true
  }
  recent.push(now)
  ipHits.set(ip, recent)

  if (ipHits.size > 500) {
    for (const [key, timestamps] of ipHits.entries()) {
      const valid = timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS)
      if (valid.length === 0) ipHits.delete(key)
      else ipHits.set(key, valid)
    }
  }
  return false
}

function getHttpStatus(error: unknown): number | undefined {
  if (typeof error === "object" && error !== null && "status" in error) {
    const status = (error as { status?: unknown }).status
    if (typeof status === "number") return status
  }
  return undefined
}

async function createInteractionWithRetry(
  ai: NonNullable<ReturnType<typeof getGeminiClient>>,
  input: Array<{ type: "user_input" | "model_output"; content: Array<{ type: "text"; text: string }> }>,
) {
  const maxAttempts = 3
  let lastError: unknown

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await ai.interactions.create({
        model: CHAT_MODEL,
        input,
        system_instruction: ZA_CHAT_SYSTEM_INSTRUCTION,
        generation_config: { thinking_level: "low" },
        store: false,
      })
    } catch (error) {
      lastError = error
      const status = getHttpStatus(error)
      const isTransient = status === 429 || (status !== undefined && status >= 500)
      if (!isTransient || attempt === maxAttempts) break
      await new Promise((resolve) => setTimeout(resolve, 350 * 2 ** (attempt - 1)))
    }
  }

  throw lastError
}

function normalizeConversationSteps(
  messages: Array<{ role: "user" | "assistant"; content: string }>,
): Array<{ type: "user_input" | "model_output"; content: Array<{ type: "text"; text: string }> }> {
  const steps: Array<{ type: "user_input" | "model_output"; content: Array<{ type: "text"; text: string }> }> = []

  for (const msg of messages) {
    const stepType = msg.role === "user" ? "user_input" : "model_output"
    if (steps.length === 0 && stepType === "model_output") continue

    const prev = steps[steps.length - 1]
    if (prev && prev.type === stepType) {
      const prevText = prev.content[0]?.text ?? ""
      prev.content = [{ type: "text", text: prevText ? `${prevText}\n\n${msg.content}` : msg.content }]
    } else {
      steps.push({ type: stepType, content: [{ type: "text", text: msg.content }] })
    }
  }

  return steps
}

export async function POST(request: Request) {
  if (isRateLimited(getClientIp(request))) {
    return NextResponse.json(
      { error: "Too many messages sent. Please wait a moment before trying again." },
      { status: 429, headers: { "Cache-Control": "no-store" } },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 })
  }

  const parsed = chatRequestSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid message format." },
      { status: 400 },
    )
  }

  const ai = getGeminiClient()
  if (!ai) {
    return NextResponse.json(
      { error: "Chat assistant is not configured right now. Please use Get Consultation to reach our office." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    )
  }

  const input = normalizeConversationSteps(parsed.data.messages)

  try {
    const interaction = await createInteractionWithRetry(ai, input)
    const reply = interaction.output_text?.trim()
    if (!reply) {
      return NextResponse.json(
        { error: "Unable to generate a response right now. Please try again." },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      )
    }

    return NextResponse.json({ reply }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    const status = getHttpStatus(error)
    if (status === 429) {
      return NextResponse.json(
        { error: "Our support assistant is busy right now. Please try again shortly." },
        { status: 429, headers: { "Cache-Control": "no-store" } },
      )
    }
    if (status === 400 || status === 401 || status === 403) {
      return NextResponse.json(
        { error: "Chat assistant is temporarily unavailable. Please use Get Consultation to contact our office." },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      )
    }
    return NextResponse.json(
      { error: "Unable to connect to the support assistant right now. Please try again." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    )
  }
}
