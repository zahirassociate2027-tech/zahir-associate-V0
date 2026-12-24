import { NextResponse } from "next/server"
import { z } from "zod"
import { getGeminiClient, readServerGroqApiKey } from "@/lib/ai/gemini"
import { buildRagSystemInstruction } from "@/lib/ai/knowledge"
import { retrieveKnowledgeChunks, type ChatTurn } from "@/lib/ai/rag-memory"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const GEMINI_CHAT_MODEL = "gemini-4-hydrogen"
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"
const GROQ_FALLBACK_MODELS = [
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "qwen/qwen3.8-27b",
] as const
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

function normalizeConversationTurns(messages: ChatTurn[]): ChatTurn[] {
  const turns: ChatTurn[] = []

  for (const msg of messages) {
    const content = msg.content.trim()
    if (!content) continue
    if (turns.length === 0 && msg.role === "assistant") continue

    const prev = turns[turns.length - 1]
    if (prev && prev.role === msg.role) {
      prev.content = `${prev.content}\n\n${content}`
    } else {
      turns.push({ role: msg.role, content })
    }
  }

  return turns
}

function toGeminiSteps(
  turns: ChatTurn[],
): Array<{ type: "user_input" | "model_output"; content: Array<{ type: "text"; text: string }> }> {
  return turns.map((turn) => ({
    type: turn.role === "user" ? "user_input" : "model_output",
    content: [{ type: "text", text: turn.content }],
  }))
}

async function callGeminiWithRetry(
  ai: NonNullable<ReturnType<typeof getGeminiClient>>,
  turns: ChatTurn[],
  systemInstruction: string,
): Promise<string | null> {
  const input = toGeminiSteps(turns)
  const maxAttempts = 2

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: GEMINI_CHAT_MODEL,
        input,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: "low" },
        store: false,
      })
      const reply = interaction.output_text?.trim()
      if (reply) return reply
      throw new Error("Empty Gemini response")
    } catch (error) {
      const status = getHttpStatus(error)
      const isTransient = status === 429 || (status !== undefined && status >= 500)
      if (!isTransient || attempt === maxAttempts) {
        throw error
      }
      await new Promise((resolve) => setTimeout(resolve, 350 * attempt))
    }
  }

  return null
}

async function callGroqWithRetry(
  groqApiKey: string,
  turns: ChatTurn[],
  systemInstruction: string,
): Promise<string | null> {
  const configuredModel = process.env["GROQ_MODEL"]?.trim()
  const models = configuredModel
    ? [configuredModel, ...GROQ_FALLBACK_MODELS.filter((m) => m !== configuredModel)]
    : [...GROQ_FALLBACK_MODELS]

  let lastError: Error | null = null

  for (const model of models) {
    const maxAttempts = 2
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const response = await fetch(GROQ_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${groqApiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [{ role: "system", content: systemInstruction }, ...turns],
          temperature: 0.2,
          max_tokens: 1200,
        }),
        signal: AbortSignal.timeout(15_000),
      })

      if (response.ok) {
        const payload = (await response.json().catch(() => ({}))) as {
          choices?: Array<{ message?: { content?: string | null } }>
        }
        const reply = payload.choices?.[0]?.message?.content?.trim()
        if (reply) return reply
        lastError = new Error(`Empty Groq response (${model})`)
        break
      }

      const isTransient = response.status === 429 || response.status >= 500
      const isModelUnavailable = response.status === 404 || response.status === 400
      const err = new Error(`Groq request failed (${model}, status ${response.status})`) as Error & {
        status?: number
      }
      err.status = response.status
      lastError = err

      if (isModelUnavailable) {
        console.error(`[api/chat] ${err.message}; trying next fallback model.`)
        break
      }

      if (!isTransient || attempt === maxAttempts) {
        console.error(`[api/chat] ${err.message}`)
        break
      }
      await new Promise((resolve) => setTimeout(resolve, 350 * attempt))
    }
  }

  throw lastError ?? new Error("All Groq fallback models failed")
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

  const turns = normalizeConversationTurns(parsed.data.messages)
  if (turns.length === 0) {
    return NextResponse.json({ error: "At least one user message is required." }, { status: 400 })
  }

  const ai = getGeminiClient()
  const groqApiKey = readServerGroqApiKey()

  if (!ai && !groqApiKey) {
    return NextResponse.json(
      { error: "Chat assistant is not configured right now. Please use Get Consultation to reach our office." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    )
  }

  const { chunks } = retrieveKnowledgeChunks(turns, 5)
  const systemInstruction = buildRagSystemInstruction(chunks)

  // 1. Primary provider: Gemini
  if (ai) {
    try {
      const geminiReply = await callGeminiWithRetry(ai, turns, systemInstruction)
      if (geminiReply) {
        return NextResponse.json(
          { reply: geminiReply, provider: "gemini" },
          { headers: { "Cache-Control": "no-store" } },
        )
      }
    } catch {
      // Fall through automatically to Groq fallback when configured.
    }
  }

  // 2. Automatic fallback provider: Groq
  if (groqApiKey) {
    try {
      const groqReply = await callGroqWithRetry(groqApiKey, turns, systemInstruction)
      if (groqReply) {
        return NextResponse.json(
          { reply: groqReply, provider: "groq" },
          { headers: { "Cache-Control": "no-store" } },
        )
      }
    } catch {
      // Both Gemini and Groq failed.
    }
  }

  return NextResponse.json(
    { error: "Chat assistant is temporarily unavailable. Please try again or use Get Consultation to reach our office." },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  )
}
