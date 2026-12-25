"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { CalendarCheck, RotateCcw, Send, X } from "lucide-react"
import { useConsultation } from "@/components/consultation/consultation-provider"
import { formatPlainChatReply } from "@/lib/ai/format-reply"

type ChatMessage = {
  id: string
  role: "user" | "assistant"
  content: string
}

type Locale = "en" | "bn"

const UI_COPY: Record<
  Locale,
  {
    launcherLabel: string
    subtitle: string
    greeting: string
    quickPrompts: string[]
    placeholder: string
    consultationPrompt: string
    consultationCta: string
    safetyNote: string
    sendingLabel: string
    newChatLabel: string
    closeLabel: string
    retryLabel: string
    errorFallback: string
    timeoutFallback: string
  }
> = {
  en: {
    launcherLabel: "Ask ZA",
    subtitle: "Customer Support · EN / বাংলা",
    greeting:
      "Welcome to Zahir & Associate. Ask us in English or বাংলা about Accounting, Tax, VAT, RJSC, or SME 360° services.",
    quickPrompts: [
      "What is SME 360°?",
      "Tax & VAT services",
      "RJSC documentation support",
      "How to request a consultation?",
    ],
    placeholder: "Ask in English or বাংলা...",
    consultationPrompt: "Need tailored support?",
    consultationCta: "Get Consultation",
    safetyNote: "Do not share OTPs, passwords, full NID, or bank details.",
    sendingLabel: "Thinking...",
    newChatLabel: "New chat",
    closeLabel: "Close chat",
    retryLabel: "Retry",
    errorFallback: "Unable to reach the assistant right now. Please try again.",
    timeoutFallback: "The request timed out. Please try again or use Get Consultation.",
  },
  bn: {
    launcherLabel: "সহায়তা",
    subtitle: "কাস্টমার সাপোর্ট · বাংলা / EN",
    greeting:
      "জাহির অ্যান্ড অ্যাসোসিয়েটে স্বাগতম। Accounting, Tax, VAT, RJSC অথবা SME 360° সেবা সম্পর্কে বাংলা বা ইংরেজিতে জিজ্ঞাসা করুন।",
    quickPrompts: [
      "SME 360° কী?",
      "ট্যাক্স ও ভ্যাট সেবা",
      "RJSC ডকুমেন্টেশন সাপোর্ট",
      "কিভাবে কনসালটেশন নেব?",
    ],
    placeholder: "বাংলা বা ইংরেজিতে লিখুন...",
    consultationPrompt: "অফিসের সাথে কথা বলতে চান?",
    consultationCta: "Get Consultation",
    safetyNote: "চ্যাটে OTP, পাসওয়ার্ড, পূর্ণ NID বা ব্যাংক তথ্য দেবেন না।",
    sendingLabel: "উত্তর তৈরি হচ্ছে...",
    newChatLabel: "নতুন চ্যাট",
    closeLabel: "চ্যাট বন্ধ করুন",
    retryLabel: "আবার চেষ্টা করুন",
    errorFallback: "এই মুহূর্তে উত্তর পাওয়া যাচ্ছে না। অনুগ্রহ করে আবার চেষ্টা করুন।",
    timeoutFallback: "উত্তর আসতে বেশি সময় লাগছে। অনুগ্রহ করে আবার চেষ্টা করুন অথবা Get Consultation ব্যবহার করুন।",
  },
}

const MAX_HISTORY_SENT = 20

export function SupportChatWidget() {
  const pathname = usePathname()
  const { openConsultation } = useConsultation()
  const [open, setOpen] = useState(false)
  const [locale, setLocale] = useState<Locale>("en")
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const copy = UI_COPY[locale]

  useEffect(() => {
    if (!open) return
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [open, messages, loading, error])

  useEffect(() => {
    if (open) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 60)
      return () => window.clearTimeout(timer)
    }
  }, [open])

  if (pathname?.startsWith("/admin")) {
    return null
  }

  async function requestReply(conversation: ChatMessage[]) {
    setError(null)
    setLoading(true)
    const controller = new AbortController()
    const timeoutId = window.setTimeout(() => controller.abort(), 28_000)

    try {
      const payloadMessages = conversation
        .slice(-MAX_HISTORY_SENT)
        .map(({ role, content }) => ({ role, content }))

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: payloadMessages }),
        signal: controller.signal,
      })

      const data = (await response.json().catch(() => ({}))) as { reply?: string; error?: string }

      if (!response.ok || !data.reply) {
        setError(data.error || copy.errorFallback)
        return
      }

      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role: "assistant",
        content: formatPlainChatReply(data.reply),
      }

      setMessages((prev) => [...prev, assistantMessage])
    } catch (err) {
      const isTimeout =
        err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError")
      setError(isTimeout ? copy.timeoutFallback : copy.errorFallback)
    } finally {
      window.clearTimeout(timeoutId)
      setLoading(false)
    }
  }

  async function sendMessage(rawText: string) {
    const text = rawText.trim()
    if (!text || loading) return

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      role: "user",
      content: text,
    }

    const nextMessages = [...messages, userMessage]
    setMessages(nextMessages)
    setInput("")
    await requestReply(nextMessages)
  }

  function handleRetry() {
    if (loading || messages.length === 0) return
    void requestReply(messages)
  }

  function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void sendMessage(input)
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault()
      void sendMessage(input)
    }
  }

  function handleReset() {
    if (loading) return
    setMessages([])
    setError(null)
    setInput("")
    inputRef.current?.focus()
  }

  function handleConsultationClick() {
    setOpen(false)
    openConsultation({ source: "chatbot" })
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open Zahir & Associate Customer Support Chat"
          title={copy.launcherLabel}
          className="fixed bottom-4 right-4 z-40 flex size-14 items-center justify-center rounded-full border border-teal-400/35 bg-[#071c1d]/95 p-1.5 shadow-2xl shadow-black/50 backdrop-blur-xl transition-all hover:-translate-y-0.5 hover:border-emerald-400/60 hover:bg-[#0d2829] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 sm:bottom-6 sm:right-6"
        >
          <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-white p-1.5 shadow-xs">
            <Image
              src="/assets/aistudio/Interlocking_Navy_and_Teal_ZA_Monogram_255b54fe.png"
              alt="Zahir & Associate monogram"
              width={40}
              height={40}
              className="h-full w-full object-contain"
            />
          </span>
          <span
            aria-hidden="true"
            className="absolute bottom-0.5 right-0.5 size-3 rounded-full border-2 border-[#071c1d] bg-[#10b981]"
          />
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-label="Zahir & Associate Customer Support"
          className="fixed inset-x-3 bottom-3 z-50 flex h-[min(560px,calc(100dvh-1.5rem))] flex-col overflow-hidden rounded-2xl border border-teal-400/25 bg-[#071c1d] text-slate-100 shadow-2xl shadow-black/65 backdrop-blur-xl sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[390px]"
        >
          <header className="flex shrink-0 items-center justify-between gap-2 border-b border-teal-400/15 bg-[#0d2829] px-3 py-2.5 text-white sm:px-4 sm:py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1 shadow-xs sm:size-10">
                <Image
                  src="/assets/aistudio/Interlocking_Navy_and_Teal_ZA_Monogram_255b54fe.png"
                  alt="Zahir & Associate monogram"
                  width={40}
                  height={40}
                  className="h-full w-full object-contain"
                />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-sm font-semibold text-white">Zahir &amp; Associate</p>
                  <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-[#10b981]" />
                </div>
                <p className="truncate text-[11px] text-teal-200/80">{copy.subtitle}</p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setLocale((prev) => (prev === "en" ? "bn" : "en"))}
                aria-label="Switch language between English and Bangla"
                className="rounded-lg border border-teal-400/25 bg-teal-500/15 px-2 py-1 text-[11px] font-semibold text-teal-100 transition hover:border-emerald-400/45 hover:bg-teal-500/25"
              >
                {locale === "en" ? "বাংলা" : "EN"}
              </button>

              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={loading}
                  title={copy.newChatLabel}
                  aria-label={copy.newChatLabel}
                  className="inline-flex size-8 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
                >
                  <RotateCcw className="size-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setOpen(false)}
                title={copy.closeLabel}
                aria-label={copy.closeLabel}
                className="inline-flex size-8 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <X className="size-4.5" />
              </button>
            </div>
          </header>

          <div
            ref={scrollRef}
            className="flex-1 space-y-3 overflow-y-auto bg-[#071c1d] bg-[radial-gradient(ellipse_at_top_right,rgba(20,184,166,0.12),transparent_55%)] px-3 py-3.5 sm:px-4"
          >
            <div className="flex items-start gap-2">
              <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-0.5 shadow-xs">
                <Image
                  src="/assets/aistudio/Interlocking_Navy_and_Teal_ZA_Monogram_255b54fe.png"
                  alt=""
                  aria-hidden="true"
                  width={28}
                  height={28}
                  className="h-full w-full object-contain"
                />
              </span>
              <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-teal-400/20 bg-[#0d2829] px-3.5 py-2.5 text-[13px] leading-relaxed text-slate-100 shadow-sm">
                {copy.greeting}
              </div>
            </div>

            {messages.length === 0 && (
              <div className="flex flex-wrap gap-1.5 pl-9">
                {copy.quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={loading}
                    onClick={() => void sendMessage(prompt)}
                    className="rounded-xl border border-teal-400/25 bg-[#0d2829]/95 px-2.5 py-1.5 text-left text-xs font-medium text-teal-100 transition hover:border-[#10b981]/60 hover:bg-teal-500/15 disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {messages.map((msg) =>
              msg.role === "user" ? (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-tr-sm border border-teal-400/25 bg-teal-600 px-3.5 py-2.5 text-[13px] leading-relaxed text-white shadow-sm">
                    {msg.content}
                  </div>
                </div>
              ) : (
                <div key={msg.id} className="flex items-start gap-2">
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-0.5 shadow-xs">
                    <Image
                      src="/assets/aistudio/Interlocking_Navy_and_Teal_ZA_Monogram_255b54fe.png"
                      alt=""
                      aria-hidden="true"
                      width={28}
                      height={28}
                      className="h-full w-full object-contain"
                    />
                  </span>
                  <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-tl-sm border border-teal-400/20 bg-[#0d2829] px-3.5 py-2.5 text-[13px] leading-relaxed text-slate-100 shadow-sm">
                    {formatPlainChatReply(msg.content)}
                  </div>
                </div>
              ),
            )}

            {loading && (
              <div className="flex items-start gap-2">
                <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-0.5 shadow-xs">
                  <Image
                    src="/assets/aistudio/Interlocking_Navy_and_Teal_ZA_Monogram_255b54fe.png"
                    alt=""
                    aria-hidden="true"
                    width={28}
                    height={28}
                    className="h-full w-full object-contain"
                  />
                </span>
                <div className="rounded-2xl rounded-tl-sm border border-teal-400/20 bg-[#0d2829] px-3.5 py-2.5 text-xs font-medium text-teal-200/80 shadow-sm">
                  {copy.sendingLabel}
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-center justify-between gap-2 rounded-xl border border-rose-400/30 bg-rose-950/50 px-3 py-2 text-xs leading-relaxed text-rose-200"
              >
                <span className="min-w-0">{error}</span>
                {messages.length > 0 && messages[messages.length - 1]?.role === "user" && (
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="shrink-0 rounded-lg border border-rose-300/30 bg-rose-500/20 px-2 py-1 text-[11px] font-semibold text-rose-100 transition hover:bg-rose-500/30"
                  >
                    {copy.retryLabel}
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-teal-400/15 bg-[#0d2829]/90 px-3 py-2">
            <span className="truncate text-[11px] font-medium text-slate-300">{copy.consultationPrompt}</span>
            <button
              type="button"
              onClick={handleConsultationClick}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-teal-600 px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-teal-500"
            >
              <CalendarCheck aria-hidden="true" className="size-3.5" />
              {copy.consultationCta}
            </button>
          </div>

          <form
            onSubmit={handleFormSubmit}
            className="shrink-0 border-t border-teal-400/15 bg-[#0d2829] p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]"
          >
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={copy.placeholder}
                maxLength={1500}
                disabled={loading}
                aria-label={copy.placeholder}
                className="max-h-24 min-h-10 flex-1 resize-none rounded-xl border border-teal-400/25 bg-[#071c1d] px-3 py-2 text-base text-white outline-none placeholder:text-slate-400 focus:border-[#14b8a6] focus:ring-2 focus:ring-teal-400/20 disabled:opacity-60 sm:text-sm"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white transition hover:bg-teal-500 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Send aria-hidden="true" className="size-4" />
              </button>
            </div>
            <p className="mt-1.5 text-center text-[10px] leading-tight text-slate-400">{copy.safetyNote}</p>
          </form>
        </section>
      )}
    </>
  )
}
