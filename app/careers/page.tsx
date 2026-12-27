import type { Metadata } from "next"
import { BriefcaseBusiness } from "lucide-react"
import { GlassmorphismNav } from "@/components/glassmorphism-nav"
import { Footer } from "@/components/footer"
import { CareersClient } from "@/components/careers/careers-client"

export const metadata: Metadata = {
  title: "Career Opportunities | Zahir & Associate",
  description:
    "Join the Zahir & Associate Talent Pool or request professional support across Accounting, Internal Audit, Tax & VAT, and Corporate Compliance.",
}

export default function CareersPage() {
  return (
    <main className="min-h-screen overflow-x-clip bg-slate-950 text-white">
      <div className="relative isolate">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_70%_12%,rgba(13,148,136,0.22),transparent_44%),radial-gradient(ellipse_at_15%_40%,rgba(251,191,36,0.08),transparent_42%)]"
        />
        <GlassmorphismNav />

        <section className="mx-auto max-w-7xl px-5 pb-10 pt-36 sm:px-8 sm:pt-40">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-teal-200/20 bg-teal-200/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-teal-100">
              <BriefcaseBusiness aria-hidden="true" className="size-4 text-amber-200" />
              Career Opportunities
            </p>
            <h1 className="mt-5 text-balance text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl">
              Talent Pool &amp; Professional Support
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Enlist as a professional under Zahir &amp; Associate or request support for your business across
              Accounting, Internal Audit, Tax &amp; VAT, and Corporate Compliance.
            </p>
          </div>
        </section>

        <div className="px-5 pb-8 sm:px-8">
          <CareersClient />
        </div>
      </div>

      <Footer />
    </main>
  )
}
