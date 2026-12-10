"use client"

import Image from "next/image"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { ArrowRight, BookOpenCheck, BriefcaseBusiness, Building2, Calculator, ClipboardCheck, FileCheck2, Landmark, Scale, ShieldCheck } from "lucide-react"

const services = [
  {
    id: "tax",
    title: "Tax Compliance",
    description: "Individual and corporate income tax return preparation, tax documentation and compliance support.",
    image: "/images/tax-compliance-icon.png",
    imageAlt: "Original tax compliance illustration",
    items: ["Individual income tax return", "Corporate income tax return", "Tax documentation", "Compliance support"],
  },
  {
    id: "vat",
    title: "VAT Compliance",
    description: "VAT registration, monthly returns, documentation and ongoing compliance support.",
    image: "/images/vat-compliance-icon.png",
    imageAlt: "Original VAT compliance illustration",
    items: ["VAT registration support", "Monthly VAT return preparation", "VAT documentation", "Ongoing compliance support"],
  },
  {
    id: "accounting",
    title: "Accounts Preparation",
    description: "Bookkeeping, financial statements, bank reconciliation and accounts preparation for external audit.",
    image: "/images/accounts-preparation-icon.png",
    imageAlt: "Original accounts preparation illustration",
    items: ["Bookkeeping", "Financial statements preparation", "Bank reconciliation", "Accounts preparation for external audit"],
  },
  {
    id: "rjsc",
    title: "RJSC Documentation & Filing Support",
    description: "Company registration, annual filing, share and director changes, and corporate documentation.",
    image: "/images/rjsc-filing-icon.png",
    imageAlt: "Original RJSC filing illustration",
    items: ["Company registration", "Annual filing", "Share and director changes", "Corporate documentation"],
  },
]

const supportPillars = [
  { label: "Accounting", icon: Calculator },
  { label: "Tax", icon: FileCheck2 },
  { label: "VAT", icon: ClipboardCheck },
  { label: "RJSC", icon: Building2 },
  { label: "Compliance", icon: ShieldCheck },
  { label: "Legal coordination", icon: Scale },
]

const benefits = ["Year-Round Support", "One Dedicated Compliance Partner", "Monthly Subscription Billing"]

export function FeaturesSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setIsVisible(true)
      },
      { threshold: 0.1, rootMargin: "0px 0px -80px 0px" },
    )
    if (sectionRef.current) observer.observe(sectionRef.current)
    return () => observer.disconnect()
  }, [])

  return (
    <section id="services" ref={sectionRef} className="relative z-10 scroll-mt-28">
      <div className="relative overflow-hidden rounded-t-[2.5rem] bg-slate-50 px-4 pb-16 pt-16 sm:px-8 sm:pb-20 sm:pt-20">
        <div className="relative mx-auto max-w-7xl">
          <header className={`mx-auto mb-10 max-w-3xl text-center transition-all duration-700 sm:mb-12 ${isVisible ? "translate-y-0 opacity-100" : "translate-y-5 opacity-0"}`}>
            <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-teal-800">Our Professional Services</p>
            <h2 className="text-balance text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl md:text-5xl">Expertise That Supports Your Business</h2>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Professional accounting and regulatory compliance solutions designed around your business needs.
            </p>
          </header>

          <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
            {services.map((service, index) => (
              <article
                key={service.id}
                id={service.id}
                className={`group flex min-h-80 scroll-mt-32 flex-col items-center rounded-2xl border border-slate-200/90 bg-white px-6 py-7 text-center shadow-[0_8px_30px_-24px_rgba(15,23,42,0.32)] transition-all duration-300 hover:-translate-y-1 hover:border-teal-800/30 hover:shadow-[0_18px_40px_-26px_rgba(15,118,110,0.4)] ${isVisible ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"}`}
                style={{ transitionDelay: isVisible ? `${index * 70}ms` : "0ms" }}
              >
                <Image src={service.image} alt={service.imageAlt} width={96} height={96} sizes="96px" className="mb-5 size-24 object-contain transition-transform duration-300 group-hover:scale-[1.04]" />
                <h3 className="text-lg font-semibold leading-snug text-slate-950">{service.title}</h3>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-slate-600">{service.description}</p>
                <details className="mt-5 w-full border-t border-slate-100 pt-3 text-left">
                  <summary className="flex cursor-pointer list-none items-center justify-center gap-2 rounded-full px-3 py-2 text-sm font-semibold text-teal-900 transition-colors hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2">
                    View Services <ArrowRight aria-hidden="true" className="size-4 transition-transform group-open:rotate-90" />
                  </summary>
                  <ul className="mt-2 flex flex-col gap-2 px-3 pb-1">
                    {service.items.map((item) => <li key={item} className="flex items-start gap-2 text-sm leading-relaxed text-slate-600"><span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-teal-700" />{item}</li>)}
                  </ul>
                </details>
              </article>
            ))}
          </div>

          <section id="sme-360" aria-labelledby="sme-heading" className={`relative mt-8 scroll-mt-28 overflow-hidden rounded-[1.75rem] bg-[#071d32] px-6 py-8 text-white shadow-xl sm:mt-10 sm:px-10 sm:py-11 lg:px-12 lg:py-12 transition-all duration-700 ${isVisible ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"}`}>
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_85%_10%,rgba(13,148,136,0.26),transparent_42%)]" />
            <div className="relative grid items-center gap-9 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12">
              <div>
                <p className="inline-flex items-center gap-2 rounded-full border border-teal-200/20 bg-teal-200/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-teal-100">
                  <BriefcaseBusiness aria-hidden="true" className="size-4" /> SME 360° — Complete Business Support
                </p>
                <h2 id="sme-heading" className="mt-5 max-w-xl text-balance text-3xl font-semibold leading-tight tracking-tight sm:text-4xl lg:text-[2.65rem]">
                  You Focus on Your Business.<br /><span className="text-teal-200">We Take Care of Compliance.</span>
                </h2>
                <p className="mt-4 text-base font-medium text-amber-200">One Partner. One Package. One Monthly Fee.</p>
                <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                  Focus on growing your business while Zahir &amp; Associate coordinates your accounting, taxation, VAT, corporate documentation and regulatory compliance requirements throughout the year. We work as your outsourced corporate compliance support partner, within an agreed service scope.
                </p>
                <ul className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:gap-x-6 sm:gap-y-3">
                  {benefits.map((benefit) => <li key={benefit} className="flex items-center gap-2 text-sm text-slate-100"><span aria-hidden="true" className="size-1.5 rounded-full bg-amber-300" />{benefit}</li>)}
                </ul>
                <div className="mt-7 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
                  <Link href="/sme-360" className="inline-flex items-center gap-2 rounded-full bg-amber-300 px-5 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900">
                    Explore SME 360° <ArrowRight aria-hidden="true" className="size-4" />
                  </Link>
                  <span className="text-sm text-slate-300">Customized Monthly Subscription</span>
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.045] p-5 sm:p-7" aria-label="SME 360 degree integrated support areas">
                <div className="mb-5 flex items-center gap-3 border-b border-white/10 pb-4">
                  <span className="flex size-11 items-center justify-center rounded-xl border border-amber-200/25 bg-amber-100/10 text-amber-200"><Landmark aria-hidden="true" className="size-5" /></span>
                  <div><p className="font-semibold text-white">Your business</p><p className="mt-0.5 text-xs text-slate-400">Connected professional support</p></div>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {supportPillars.map(({ label, icon: Icon }) => (
                    <div key={label} className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border border-white/10 bg-slate-950/30 px-3 py-4 text-center transition-colors hover:border-teal-200/30 hover:bg-teal-950/30">
                      <Icon aria-hidden="true" className="size-5 text-teal-200" />
                      <span className="text-xs font-medium text-slate-200">{label}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex items-center gap-2 text-xs leading-relaxed text-slate-400"><BookOpenCheck aria-hidden="true" className="size-4 shrink-0 text-amber-200" />Coordinated support, shaped to your agreed requirements.</div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </section>
  )
}
