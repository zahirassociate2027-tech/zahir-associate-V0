"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"
import { ConsultationModal } from "@/components/consultation/consultation-modal"
import { SupportChatWidget } from "@/components/chat/support-chat-widget"
import type { ConsultationService, ConsultationSource } from "@/lib/consultation/schema"

export type OpenConsultationOptions = { service?: ConsultationService; source?: ConsultationSource }

type Ctx = { openConsultation: (options?: OpenConsultationOptions) => void }

const ConsultationContext = createContext<Ctx>({ openConsultation: () => {} })

export const useConsultation = () => useContext(ConsultationContext)

export const OPEN_CONSULTATION_EVENT = "za:open-consultation"

export function ConsultationProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const [options, setOptions] = useState<OpenConsultationOptions>({})
  const [session, setSession] = useState(0)

  const openConsultation = useCallback((next: OpenConsultationOptions = {}) => {
    setOptions(next)
    setSession((s) => s + 1)
    setOpen(true)
  }, [])

  // Entry point for the ZA chatbot: window.dispatchEvent(new CustomEvent("za:open-consultation", { detail: { service: "Tax Compliance", source: "chatbot" } }))
  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<OpenConsultationOptions>).detail ?? {}
      openConsultation({ source: "chatbot", ...detail })
    }
    window.addEventListener(OPEN_CONSULTATION_EVENT, handler)
    return () => window.removeEventListener(OPEN_CONSULTATION_EVENT, handler)
  }, [openConsultation])

  const value = useMemo(() => ({ openConsultation }), [openConsultation])

  return (
    <ConsultationContext.Provider value={value}>
      {children}
      <SupportChatWidget />
      <ConsultationModal key={session} open={open} onOpenChange={setOpen} initialService={options.service} source={options.source ?? "website"} />
    </ConsultationContext.Provider>
  )
}
