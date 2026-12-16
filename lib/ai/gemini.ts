import "server-only"
import { loadEnvConfig } from "@next/env"
import { GoogleGenAI } from "@google/genai"

let cachedClient: GoogleGenAI | null = null
let cachedKey: string | undefined

function readTrimmedEnv(keys: readonly string[]): string | undefined {
  const readEnv = () => {
    for (const key of keys) {
      const value = process.env[key]
      if (value && value.trim()) return value
    }
    return undefined
  }

  let raw = readEnv()
  if (!raw) {
    try {
      loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production", undefined, true)
      raw = readEnv()
    } catch {
      // Ignore if .env reload is unavailable in this runtime.
    }
  }

  const cleaned = raw?.trim().replace(/^["']|["']$/g, "").trim()
  return cleaned || undefined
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

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = readServerGeminiApiKey()
  if (!apiKey) return null
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    })
    cachedKey = apiKey
  }
  return cachedClient
}
