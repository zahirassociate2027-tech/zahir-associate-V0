"use client"

import { useConsultation } from "@/components/consultation/consultation-provider"
import type { ConsultationService } from "@/lib/consultation/schema"

type Props = {
  className?: string
  children: React.ReactNode
  service?: ConsultationService
  tabIndex?: number
}

export function ConsultationButton({ className, children, service, tabIndex }: Props) {
  const { openConsultation } = useConsultation()
  return (
    <button type="button" tabIndex={tabIndex} className={className} onClick={() => openConsultation({ service })}>
      {children}
    </button>
  )
}
