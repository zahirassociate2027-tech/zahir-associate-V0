import "server-only"
import { loadEnvConfig } from "@next/env"
import { GoogleGenAI } from "@google/genai"

let cachedClient: GoogleGenAI | null = null
let cachedKey: string | undefined

function readServerGeminiApiKey(): string | undefined {
  const readEnv = () =>
    process.env["GEMINI_API_KEY"] ||
    process.env["GOOGLE_API_KEY"] ||
    process.env["GOOGLE_GENERATIVE_AI_API_KEY"]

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
