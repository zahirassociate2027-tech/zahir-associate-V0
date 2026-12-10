"use client"

import { useEffect, useRef, useState } from "react"
import { ConsultationButton } from "@/components/consultation/consultation-button"
import { ArrowRight } from "lucide-react"

export function CTASection() {
  const sectionRef = useRef<HTMLElement>(null)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setIsVisible(true)
    }, { threshold: 0.1 })
    if (sectionRef.current) observer.observe(sectionRef.current)
    return () => observer.disconnect()
  }, [])

  return (
    <section id="contact" ref={sectionRef} className="relative scroll-mt-28 px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-4xl">
        <div className={`rounded-3xl border border-white/15 bg-slate-950/30 p-8 text-center shadow-2xl backdrop-blur-xl transition-all duration-1000 md:p-12 ${isVisible ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"}`}>
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-amber-200/15 bg-amber-700/10 px-4 py-2 text-sm font-medium text-amber-100/90">
            Professional support, clearly explained
          </div>
          <h2 className="mb-5 text-balance text-3xl font-semibold leading-tight text-white sm:text-4xl">
            Let&apos;s make your next compliance step clear.
          </h2>
          <p className="mx-auto mb-8 max-w-2xl text-base leading-relaxed text-white/65 sm:text-lg">
            Speak with Md. Zahirul Islam about the accounting, tax, VAT or RJSC support your business needs.
          </p>
          <ConsultationButton className="group inline-flex items-center rounded-full bg-teal-600 px-8 py-4 text-base font-semibold text-white shadow-lg transition-all duration-300 hover:scale-105 hover:bg-teal-500">
            Get Consultation
            <ArrowRight aria-hidden="true" className="ml-2 size-5 transition-transform group-hover:translate-x-1" />
          </ConsultationButton>
        </div>
      </div>
    </section>
  )
}
