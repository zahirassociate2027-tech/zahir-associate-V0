import "server-only"
import fs from "node:fs"
import path from "node:path"
import { GoogleGenAI } from "@google/genai"

let cachedClient: GoogleGenAI | null = null
let cachedKey: string | undefined

function readFallbackEnvFileValue(key: string): string | undefined {
  for (const fileName of [".env.local", ".env"]) {
    try {
      const filePath = path.join(process.cwd(), fileName)
      if (!fs.existsSync(filePath)) continue
      const content = fs.readFileSync(filePath, "utf8")
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim()
        if (!line || line.startsWith("#")) continue
        const normalized = line.startsWith("export ") ? line.slice(7).trim() : line
        const eqIndex = normalized.indexOf("=")
        if (eqIndex <= 0) continue
        if (normalized.slice(0, eqIndex).trim() !== key) continue
        const value = normalized.slice(eqIndex + 1).trim()
        if (value) return value
      }
    } catch {
      // Ignore unavailable .env files in serverless runtimes.
    }
  }
  return undefined
}

function readTrimmedEnv(keys: readonly string[]): string | undefined {
  for (const key of keys) {
    const raw = process.env[key]
    if (raw && raw.trim()) {
      const cleaned = raw.trim().replace(/^["']|["']$/g, "").trim()
      if (cleaned) return cleaned
    }
  }

  for (const key of keys) {
    const raw = readFallbackEnvFileValue(key)
    if (raw && raw.trim()) {
      const cleaned = raw.trim().replace(/^["']|["']$/g, "").trim()
      if (cleaned) return cleaned
    }
  }

  return undefined
}

export function readServerGeminiApiKey(): string | undefined {
  return readTrimmedEnv([
    "GEMINI_API_KEY",
    "GOOGLE_API_KEY",
    "GOOGLE_GENERATIVE_AI_API_KEY",
  ])
}

export function readServerGroqApiKey(): string | undefined {
  return readTrimmedEnv(["GROQ_API_KEY"])
}

export const GEMINI_DEFAULT_TIMEOUT_MS = 10_000

export function getGeminiClient(timeoutMs = GEMINI_DEFAULT_TIMEOUT_MS): GoogleGenAI | null {
  const apiKey = readServerGeminiApiKey()
  if (!apiKey) return null
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { "User-Agent": "aistudio-build" },
        timeout: timeoutMs,
      },
    })
    cachedKey = apiKey
  }
  return cachedClient
}
