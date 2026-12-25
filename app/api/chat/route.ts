import { NextResponse } from "next/server"
import { z } from "zod"
import { getGeminiClient, readServerGroqApiKey } from "@/lib/ai/gemini"
import { buildRagSystemInstruction } from "@/lib/ai/knowledge"
import { formatPlainChatReply } from "@/lib/ai/format-reply"
import {
  buildPolicyGuardrailReply,
  retrieveKnowledgeChunks,
  type ChatTurn,
} from "@/lib/ai/rag-memory"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 30

const GEMINI_CHAT_MODEL = "gemini-4-hydrogen"
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"
const GROQ_FALLBACK_MODELS = [
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "qwen/qwen3.8-27b",
] as const

const TOTAL_PROVIDER_BUDGET_MS = 26_000
const GEMINI_REQUEST_TIMEOUT_MS = 10_000
const GEMINI_FALLBACK_RESERVE_MS = 12_000
const GROQ_MODEL_TIMEOUT_MS = 7_000
const MIN_ATTEMPT_BUDGET_MS = 1_500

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

function getErrorName(error: unknown): string {
  if (error instanceof Error && error.name) return error.name
  return "UnknownError"
}

function remainingBudgetMs(deadlineMs: number): number {
  return Math.max(0, deadlineMs - Date.now())
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`${label} timed out after ${timeoutMs}ms`)
      err.name = "TimeoutError"
      reject(err)
    }, timeoutMs)
  })
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer)
  })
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

async function callGeminiWithBudget(
  ai: NonNullable<ReturnType<typeof getGeminiClient>>,
  turns: ChatTurn[],
  systemInstruction: string,
  deadlineMs: number,
  hasGroqFallback: boolean,
): Promise<string | null> {
  const input = toGeminiSteps(turns)
  const reserveMs = hasGroqFallback ? GEMINI_FALLBACK_RESERVE_MS : 0
  const maxAttempts = 2

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const availableMs = remainingBudgetMs(deadlineMs) - (attempt === 1 ? reserveMs : reserveMs)
    const timeoutMs = Math.min(GEMINI_REQUEST_TIMEOUT_MS, Math.max(0, availableMs))
    if (timeoutMs < MIN_ATTEMPT_BUDGET_MS) {
      const err = new Error("Insufficient budget remaining for Gemini attempt")
      err.name = "TimeoutError"
      throw err
    }

    const startedAt = Date.now()
    try {
      const interaction = await withTimeout(
        ai.interactions.create({
          model: GEMINI_CHAT_MODEL,
          input,
          system_instruction: systemInstruction,
          generation_config: { thinking_level: "low" },
          store: false,
        }),
        timeoutMs,
        "Gemini",
      )
      const reply = interaction.output_text?.trim()
      if (reply) return reply
      throw new Error("Empty Gemini response")
    } catch (error) {
      const status = getHttpStatus(error)
      const errName = getErrorName(error)
      const elapsedMs = Date.now() - startedAt
      console.error(
        `[api/chat] Gemini error (model=${GEMINI_CHAT_MODEL}, attempt=${attempt}, name=${errName}, status=${status ?? "n/a"}, elapsedMs=${elapsedMs})`,
      )

      const isTransient = status === 429 || (status !== undefined && status >= 500)
      const backoffMs = 300 * attempt
      const canRetry =
        isTransient &&
        attempt < maxAttempts &&
        remainingBudgetMs(deadlineMs) - reserveMs > MIN_ATTEMPT_BUDGET_MS + backoffMs

      if (!canRetry) {
        throw error
      }
      await new Promise((resolve) => setTimeout(resolve, backoffMs))
    }
  }

  return null
}

async function callGroqWithBudget(
  groqApiKey: string,
  turns: ChatTurn[],
  systemInstruction: string,
  deadlineMs: number,
): Promise<string | null> {
  const configuredModel = process.env["GROQ_MODEL"]?.trim()
  const models = configuredModel
    ? [configuredModel, ...GROQ_FALLBACK_MODELS.filter((m) => m !== configuredModel)]
    : [...GROQ_FALLBACK_MODELS]

  let lastError: Error | null = null

  for (const model of models) {
    const availableMs = remainingBudgetMs(deadlineMs)
    if (availableMs < MIN_ATTEMPT_BUDGET_MS) {
      lastError = lastError ?? new Error("Provider time budget exhausted")
      break
    }

    const timeoutMs = Math.min(GROQ_MODEL_TIMEOUT_MS, availableMs)
    const startedAt = Date.now()

    try {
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
        signal: AbortSignal.timeout(timeoutMs),
      })

      if (response.ok) {
        const payload = (await response.json().catch(() => ({}))) as {
          choices?: Array<{ message?: { content?: string | null } }>
        }
        const reply = payload.choices?.[0]?.message?.content?.trim()
        if (reply) return reply
        lastError = new Error(`Empty Groq response (${model})`)
        console.error(
          `[api/chat] Groq empty response (model=${model}, elapsedMs=${Date.now() - startedAt})`,
        )
        continue
      }

      const status = response.status
      const err = new Error(`Groq request failed (${model}, status ${status})`) as Error & {
        status?: number
      }
      err.status = status
      lastError = err

      console.error(
        `[api/chat] Groq HTTP error (model=${model}, status=${status}, elapsedMs=${Date.now() - startedAt})`,
      )

      // Invalid API key / unauthorized applies to every Groq model; stop immediately.
      if (status === 401 || status === 403) {
        break
      }

      // 400/404/429/5xx: advance immediately to the next fallback model inside the 26s budget.
      continue
    } catch (error) {
      const errName = getErrorName(error)
      const wrapped = new Error(`Groq network/timeout error (${model}, ${errName})`)
      wrapped.name = errName
      lastError = wrapped
      console.error(
        `[api/chat] Groq request error (model=${model}, name=${errName}, elapsedMs=${Date.now() - startedAt}); trying next fallback model.`,
      )
      continue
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

  const latestUserText = turns[turns.length - 1]?.content ?? ""
  const { chunks, source, relevance } = retrieveKnowledgeChunks(turns, 5)

  // Deterministically refuse private-data requests and irrelevant off-topic prompts without exposing data or calling paid APIs.
  if (relevance === "private_request" || relevance === "irrelevant") {
    return NextResponse.json(
      {
        reply: formatPlainChatReply(buildPolicyGuardrailReply(relevance, latestUserText)),
        provider: "policy",
      },
      { headers: { "Cache-Control": "no-store" } },
    )
  }

  const ai = getGeminiClient(GEMINI_REQUEST_TIMEOUT_MS)
  const groqApiKey = readServerGroqApiKey()

  if (!ai && !groqApiKey) {
    console.error("[api/chat] No AI provider API keys configured on server.")
    return NextResponse.json(
      { error: "Chat assistant is not configured right now. Please use Get Consultation to reach our office." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    )
  }

  const deadlineMs = Date.now() + TOTAL_PROVIDER_BUDGET_MS
  const systemInstruction = buildRagSystemInstruction(chunks, { source, relevance })

  // 1. Primary provider: Gemini (reserves 12s for Groq fallback when configured)
  if (ai) {
    try {
      const geminiReply = await callGeminiWithBudget(
        ai,
        turns,
        systemInstruction,
        deadlineMs,
        Boolean(groqApiKey),
      )
      if (geminiReply) {
        return NextResponse.json(
          { reply: formatPlainChatReply(geminiReply), provider: "gemini" },
          { headers: { "Cache-Control": "no-store" } },
        )
      }
    } catch {
      // Safe status/name already logged; fall through to Groq within remaining budget.
    }
  }

  // 2. Automatic fallback provider: Groq (within strict 26s total wall-clock budget)
  if (groqApiKey && remainingBudgetMs(deadlineMs) >= MIN_ATTEMPT_BUDGET_MS) {
    try {
      const groqReply = await callGroqWithBudget(groqApiKey, turns, systemInstruction, deadlineMs)
      if (groqReply) {
        return NextResponse.json(
          { reply: formatPlainChatReply(groqReply), provider: "groq" },
          { headers: { "Cache-Control": "no-store" } },
        )
      }
    } catch (error) {
      console.error(
        `[api/chat] All Groq fallback models failed (name=${getErrorName(error)}, remainingMs=${remainingBudgetMs(deadlineMs)})`,
      )
    }
  }

  return NextResponse.json(
    { error: "Chat assistant is temporarily unavailable. Please try again or use Get Consultation to reach our office." },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  )
}
