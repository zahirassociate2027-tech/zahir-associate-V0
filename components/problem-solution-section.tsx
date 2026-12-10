"use client"

import { useEffect, useRef, useState } from "react"
import { BriefcaseBusiness, Check, ClipboardList, Handshake } from "lucide-react"

export function ProblemSolutionSection() {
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
    <section id="about" ref={sectionRef} className="relative z-10 scroll-mt-28 px-4 py-16 sm:px-8 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <div className={`mx-auto mb-12 max-w-3xl text-center transition-all duration-1000 sm:mb-16 ${isVisible ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"}`}>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-sm font-medium text-white/80 backdrop-blur-md">
            <span className="size-2 rounded-full bg-amber-300" />
            About Zahir &amp; Associate
          </div>
          <h2 className="mb-5 text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl md:text-5xl">
            A steady hand for the details that matter
          </h2>
          <p className="mx-auto max-w-2xl text-base leading-relaxed text-white/65 sm:text-lg">
            Zahir &amp; Associate provides professional support for corporate compliance, accounting and related business requirements in Bangladesh.
          </p>
        </div>

        <div className={`grid gap-5 md:grid-cols-2 transition-all duration-1000 delay-200 ${isVisible ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"}`}>
          <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-6 backdrop-blur-md sm:p-8">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex size-11 items-center justify-center rounded-xl border border-teal-200/15 bg-teal-800/25 text-teal-200">
                <ClipboardList aria-hidden="true" className="size-5" />
              </div>
              <h3 className="text-xl font-semibold text-white">Clear, organised support</h3>
            </div>
            <p className="mb-6 text-sm leading-relaxed text-white/65 sm:text-base">
              Understand the next step, prepare the right records and keep important business responsibilities in view.
            </p>
            <ul className="flex flex-col gap-3 text-sm text-white/75">
              {["Straightforward guidance", "Careful attention to documentation", "Support shaped around your requirements"].map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-teal-300" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-6 backdrop-blur-md sm:p-8">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex size-11 items-center justify-center rounded-xl border border-amber-200/15 bg-amber-700/20 text-amber-200">
                <Handshake aria-hidden="true" className="size-5" />
              </div>
              <h3 className="text-xl font-semibold text-white">Personal professional care</h3>
            </div>
            <p className="mb-6 text-sm leading-relaxed text-white/65 sm:text-base">
              Work directly with proprietor Md. Zahirul Islam to discuss the accounting or compliance support relevant to your business.
            </p>
            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-slate-950/30 p-4">
              <BriefcaseBusiness aria-hidden="true" className="size-5 shrink-0 text-amber-200" />
              <span className="text-sm font-medium text-white/85">Md. Zahirul Islam <span className="font-normal text-white/50">· Proprietor</span></span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
