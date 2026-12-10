import Link from "next/link"
import RotatingText from "./RotatingText"
import { ConsultationButton } from "@/components/consultation/consultation-button"

const serviceCategories = ["Tax", "VAT", "Accounting", "RJSC"]

export function HeroSection() {
  return (
    <section id="home" className="relative flex min-h-screen items-center justify-center px-4 py-24">
      <div className="relative z-10 mx-auto w-full max-w-5xl text-center">
        <div className="mb-8 mt-12 inline-flex items-center gap-2 rounded-full border border-teal-200/20 bg-white/10 px-4 py-2 text-sm font-medium text-white/90 backdrop-blur-md animate-fade-in-badge">
          <span className="size-2 rounded-full bg-teal-300 animate-pulse" />
          Professional Support for Corporate Compliance
        </div>

        <h1 className="mb-6 text-balance text-4xl font-bold leading-tight text-white sm:text-5xl md:text-7xl animate-fade-in-heading">
          Simplify Your Business.
          <br />
          Stay Compliant.
        </h1>

        <div className="mb-7 flex flex-wrap items-center justify-center gap-3 text-lg text-white/80 sm:text-2xl animate-fade-in-subheading">
          <span>Expert support for</span>
          <RotatingText
            texts={serviceCategories}
            mainClassName="overflow-hidden rounded-lg border border-teal-200/25 bg-teal-700/80 px-3 py-1 text-white shadow-lg"
            staggerFrom="last"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "-120%" }}
            staggerDuration={0.025}
            splitLevelClassName="overflow-hidden pb-1"
            transition={{ type: "spring", damping: 30, stiffness: 400 }}
            rotationInterval={2200}
          />
        </div>

        <p className="mx-auto mb-5 max-w-2xl px-4 text-base leading-relaxed text-white/75 sm:text-lg animate-fade-in-subheading">
          Clear, dependable accounting and corporate compliance support for businesses in Bangladesh.
        </p>
        <p className="mb-9 text-sm text-white/55 animate-fade-in-subheading">Proprietor: Md. Zahirul Islam</p>

        <div className="mb-14 flex flex-col items-center justify-center gap-4 sm:flex-row animate-fade-in-buttons">
          <ConsultationButton className="group inline-flex items-center rounded-full bg-teal-600 px-8 py-4 text-base font-semibold text-white shadow-lg transition-all duration-300 hover:scale-105 hover:bg-teal-500 hover:shadow-teal-900/40">
            Get Consultation
            <span aria-hidden="true" className="ml-2 transition-transform group-hover:translate-x-1">→</span>
          </ConsultationButton>
          <Link
            href="#tax"
            className="group inline-flex items-center rounded-full border border-white/25 bg-white/5 px-8 py-4 text-base font-medium text-white transition-all duration-300 hover:scale-105 hover:bg-white/10"
          >
            Explore Services
            <span aria-hidden="true" className="ml-2 transition-transform group-hover:translate-x-1">↓</span>
          </Link>
        </div>

        <div className="mx-auto max-w-4xl overflow-hidden animate-fade-in-trust" aria-label="Core service categories">
          <p className="mb-5 text-xs font-medium uppercase tracking-[0.22em] text-white/45">Core services</p>
          <div className="relative overflow-hidden">
            <div className="flex w-max animate-slide-left items-center gap-4 sm:gap-6">
              {[...serviceCategories, ...serviceCategories].map((service, index) => (
                <Link
                  key={`${service}-${index}`}
                  href={`#${service.toLowerCase()}`}
                  aria-hidden={index >= serviceCategories.length}
                  tabIndex={index >= serviceCategories.length ? -1 : undefined}
                  className="rounded-full border border-white/15 bg-white/[0.06] px-6 py-3 text-sm font-medium text-white/80 backdrop-blur-sm transition-colors hover:border-teal-200/40 hover:text-white sm:text-base"
                >
                  {service}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
