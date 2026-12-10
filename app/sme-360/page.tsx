import type { Metadata } from "next"
import Link from "next/link"
import { ArrowLeft, ArrowRight, BookOpenCheck, BriefcaseBusiness, Check, ClipboardCheck, FileCheck2, Landmark, Scale, ShieldCheck } from "lucide-react"
import { GlassmorphismNav } from "@/components/glassmorphism-nav"
import { Footer } from "@/components/footer"

export const metadata: Metadata = {
  title: "SME 360° | Complete Business Support — Zahir & Associate",
  description: "Year-round accounting, taxation, VAT, corporate documentation and regulatory compliance coordination through one customized monthly subscription.",
}

const serviceScope = [
  "Bookkeeping and Accounting",
  "Monthly Financial Reporting",
  "Annual Financial Statements Preparation",
  "Individual and Corporate Income Tax Compliance",
  "VAT Compliance and Monthly Returns",
  "TDS and VDS Compliance Support",
  "RJSC Documentation and Annual Filing",
  "AGM, EGM and Board Documentation",
  "Business Registration and Licensing Support",
  "Trade License Renewal Support",
  "Payroll Documentation",
  "External Audit Coordination",
  "Regulatory Deadline Monitoring",
  "Business and Financial Advisory",
  "Legal Documentation Support",
  "Coordination with Authorized Legal Professionals",
]

const benefits = [
  { title: "Year-Round Support", text: "Planned assistance across recurring accounting and compliance needs throughout the year.", icon: ShieldCheck },
  { title: "One Dedicated Compliance Partner", text: "A coordinated point of contact for the agreed business support scope.", icon: BriefcaseBusiness },
  { title: "Monthly Subscription Billing", text: "One customized monthly fee under a proposed 12-month service agreement.", icon: ClipboardCheck },
]

export default function Sme360Page() {
  return (
    <main className="min-h-screen overflow-hidden bg-slate-950 text-white">
      <div className="relative isolate">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_72%_15%,rgba(13,148,136,0.2),transparent_42%)]" />
        <GlassmorphismNav />
        <section className="mx-auto max-w-7xl px-5 pb-14 pt-36 sm:px-8 sm:pb-20 sm:pt-40">
          <Link href="/#services" className="inline-flex items-center gap-2 text-sm font-medium text-teal-200 transition-colors hover:text-white"><ArrowLeft aria-hidden="true" className="size-4" /> All professional services</Link>
          <div className="mt-9 grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-teal-200/20 bg-teal-200/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-teal-100"><BriefcaseBusiness aria-hidden="true" className="size-4" /> SME 360° — Complete Business Support</p>
              <h1 className="mt-6 max-w-3xl text-balance text-4xl font-semibold leading-tight tracking-tight sm:text-5xl lg:text-6xl">You Focus on Your Business.<br /><span className="text-teal-200">We Take Care of Compliance.</span></h1>
              <p className="mt-5 text-lg font-medium text-amber-200">One Partner. One Package. One Monthly Fee.</p>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">Focus on growing your business while Zahir &amp; Associate coordinates your accounting, taxation, VAT, corporate documentation and regulatory compliance requirements throughout the year. We work as your outsourced corporate compliance support partner, providing assistance whenever required within the agreed service scope.</p>
              <Link href="/#contact" className="mt-8 inline-flex items-center gap-2 rounded-full bg-amber-300 px-6 py-3.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950">Request a Subscription Proposal <ArrowRight aria-hidden="true" className="size-4" /></Link>
              <p className="mt-3 text-sm text-slate-400">Customized Monthly Subscription · No published fixed rate</p>
            </div>
            <div className="rounded-3xl border border-white/10 bg-white/[0.045] p-6 sm:p-8">
              <div className="mb-6 flex items-center gap-4 border-b border-white/10 pb-5">
                <span className="flex size-12 items-center justify-center rounded-xl border border-amber-200/25 bg-amber-100/10 text-amber-200"><Landmark aria-hidden="true" className="size-6" /></span>
                <div><p className="font-semibold text-white">Integrated business support</p><p className="mt-1 text-sm text-slate-400">Connected to your agreed needs</p></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "Accounting", icon: BookOpenCheck },
                  { label: "Tax", icon: FileCheck2 },
                  { label: "VAT", icon: ClipboardCheck },
                  { label: "RJSC", icon: Landmark },
                  { label: "Compliance", icon: ShieldCheck },
                  { label: "Legal coordination", icon: Scale },
                ].map(({ label, icon: Icon }) => <div key={label} className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border border-white/10 bg-slate-950/40 px-3 py-4 text-center"><Icon aria-hidden="true" className="size-5 text-teal-200" /><span className="text-xs font-medium text-slate-200">{label}</span></div>)}
              </div>
            </div>
          </div>
        </section>
      </div>

      <section className="bg-slate-50 px-5 py-16 text-slate-950 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-800">One integrated service package</p>
            <h2 className="mt-3 text-balance text-3xl font-semibold tracking-tight sm:text-4xl">Business support, connected throughout the year.</h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">The following support areas can be included according to your actual requirements and the scope agreed for your business.</p>
          </div>
          <ul className="mt-9 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {serviceScope.map((service) => <li key={service} className="flex min-h-20 items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-teal-800" /><span className="text-sm leading-relaxed text-slate-800">{service}</span></li>)}
          </ul>
        </div>
      </section>

      <section className="bg-slate-950 px-5 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-7xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-200">How the subscription works</p>
          <h2 className="mt-3 max-w-2xl text-balance text-3xl font-semibold tracking-tight sm:text-4xl">One package, tailored to your business.</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {benefits.map(({ title, text, icon: Icon }) => <article key={title} className="rounded-2xl border border-white/10 bg-white/[0.04] p-6"><Icon aria-hidden="true" className="size-5 text-amber-200" /><h3 className="mt-4 text-lg font-semibold text-white">{title}</h3><p className="mt-2 text-sm leading-relaxed text-slate-300">{text}</p></article>)}
          </div>
          <div className="mt-8 grid gap-8 rounded-2xl border border-teal-200/15 bg-teal-950/30 p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <h3 className="text-xl font-semibold text-white">Customized Monthly Subscription</h3>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">The monthly fee is proposed based on business size, transaction volume and compliance requirements. Service delivery, including on-site or remote support, is agreed around actual client requirements. A proposed 12-month service agreement applies. Government fees and external professional fees are subject to separate agreement.</p>
            </div>
            <Link href="/#contact" className="inline-flex w-fit items-center gap-2 rounded-full bg-amber-300 px-5 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-200">Request a Subscription Proposal <ArrowRight aria-hidden="true" className="size-4" /></Link>
          </div>
          <p className="mt-6 max-w-4xl text-xs leading-relaxed text-slate-400">This service provides accounting and corporate compliance support, not legal representation or statutory audit. Work requiring licensed professionals is coordinated with appropriately authorized professionals. Service scope and outcomes are subject to applicable requirements and the agreed engagement.</p>
        </div>
      </section>
      <Footer />
    </main>
  )
}
