"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import { usePathname, useRouter } from "next/navigation"
import { Menu, X, ArrowRight, ChevronDown } from "lucide-react"
import Link from "next/link"
import { ConsultationButton } from "@/components/consultation/consultation-button"

const serviceLinks = [
  { name: "Tax Compliance", href: "#tax" },
  { name: "VAT Compliance", href: "#vat" },
  { name: "Accounts Preparation", href: "#accounting" },
  { name: "RJSC Services", href: "#rjsc" },
]

const navigation = [
  { name: "Home", href: "#home" },
  { name: "SME 360°", href: "#sme-360" },
  { name: "About Us", href: "#about" },
  { name: "Contact", href: "#contact" },
]

export function GlassmorphismNav() {
  const pathname = usePathname()
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)
  const [isServicesOpen, setIsServicesOpen] = useState(false)
  const [isVisible, setIsVisible] = useState(true)
  const [hasLoaded, setHasLoaded] = useState(false)
  const lastScrollY = useRef(0)

  const isHome = pathname === "/"
  const isCareers = pathname === "/careers"

  useEffect(() => {
    const timer = setTimeout(() => setHasLoaded(true), 100)
    const controlNavbar = () => {
      const currentScrollY = window.scrollY
      if (currentScrollY > 50) {
        if (currentScrollY > lastScrollY.current + 5) setIsVisible(false)
        else if (lastScrollY.current > currentScrollY + 5) setIsVisible(true)
      } else {
        setIsVisible(true)
      }
      lastScrollY.current = currentScrollY
    }

    window.addEventListener("scroll", controlNavbar, { passive: true })
    return () => {
      window.removeEventListener("scroll", controlNavbar)
      clearTimeout(timer)
    }
  }, [])

  const scrollToSection = (href: string) => {
    if (isHome) {
      const target = document.querySelector(href)
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" })
      } else {
        router.push(`/${href}`)
      }
    } else {
      router.push(`/${href}`)
    }
    setIsOpen(false)
    setIsServicesOpen(false)
  }

  return (
    <nav
      aria-label="Main navigation"
      className={`fixed left-1/2 top-4 z-50 -translate-x-1/2 transition-all duration-500 md:top-6 ${
        isVisible && hasLoaded ? "translate-y-0 opacity-100" : "-translate-y-20 opacity-0"
      }`}
    >
      <div className="mx-auto w-[94vw] max-w-6xl">
        <div className="rounded-full border border-white/20 bg-slate-950/90 px-3 py-2 shadow-lg shadow-black/20 backdrop-blur-xl sm:px-5">
          <div className="flex items-center justify-between gap-2.5">
            <Link
              href={isHome ? "#home" : "/#home"}
              onClick={(event) => {
                if (isHome) {
                  event.preventDefault()
                  scrollToSection("#home")
                } else {
                  setIsOpen(false)
                  setIsServicesOpen(false)
                }
              }}
              aria-label="Zahir & Associate home"
              className="flex shrink-0 items-center rounded-full pr-1 text-white transition-transform hover:scale-[1.02]"
            >
              <span className="flex items-center gap-1.5 rounded-full bg-white px-2 py-1">
                <Image src="/images/za-logo.png" alt="" aria-hidden="true" width={56} height={36} priority className="h-9 w-14 object-contain" />
                <Image src="/images/za-wordmark.png" alt="" aria-hidden="true" width={116} height={48} priority className="h-11 w-28 object-contain" />
              </span>
            </Link>

            <div className="hidden items-center gap-3 lg:flex xl:gap-5">
              <Link
                href={isHome ? "#home" : "/#home"}
                onClick={(event) => {
                  if (isHome) {
                    event.preventDefault()
                    scrollToSection("#home")
                  }
                }}
                className="whitespace-nowrap text-xs font-medium text-white/75 transition-colors hover:text-teal-200 xl:text-sm"
              >
                Home
              </Link>
              <div className="relative">
                <button
                  type="button"
                  aria-haspopup="true"
                  aria-expanded={isServicesOpen}
                  onClick={() => setIsServicesOpen((open) => !open)}
                  className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-white/75 transition-colors hover:text-teal-200 xl:text-sm"
                >
                  Services <ChevronDown aria-hidden="true" className={`size-3.5 transition-transform ${isServicesOpen ? "rotate-180" : ""}`} />
                </button>
                {isServicesOpen && (
                  <div className="absolute left-0 top-full z-20 mt-3 min-w-52 rounded-2xl border border-white/15 bg-slate-950/95 p-2 shadow-xl backdrop-blur-xl">
                    {serviceLinks.map((item) => (
                      <Link
                        key={item.name}
                        href={isHome ? item.href : `/${item.href}`}
                        onClick={(event) => {
                          if (isHome) {
                            event.preventDefault()
                            scrollToSection(item.href)
                          } else {
                            setIsServicesOpen(false)
                          }
                        }}
                        className="block w-full rounded-xl px-3 py-2.5 text-left text-sm text-white/80 transition-colors hover:bg-white/10 hover:text-teal-200"
                      >
                        {item.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
              {navigation.slice(1).map((item) => (
                <Link
                  key={item.name}
                  href={isHome ? item.href : `/${item.href}`}
                  onClick={(event) => {
                    if (isHome) {
                      event.preventDefault()
                      scrollToSection(item.href)
                    }
                  }}
                  className="whitespace-nowrap text-xs font-medium text-white/75 transition-colors hover:text-teal-200 xl:text-sm"
                >
                  {item.name}
                </Link>
              ))}
              <Link
                href="/careers"
                aria-current={isCareers ? "page" : undefined}
                className={`whitespace-nowrap text-xs font-medium transition-colors xl:text-sm ${
                  isCareers ? "text-amber-200" : "text-white/75 hover:text-teal-200"
                }`}
              >
                Career Opportunities
              </Link>
            </div>

            <ConsultationButton className="hidden shrink-0 items-center rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-950 transition-all hover:scale-105 hover:bg-teal-50 lg:inline-flex">
              Get Consultation <ArrowRight aria-hidden="true" className="ml-1.5 size-4" />
            </ConsultationButton>

            <button
              type="button"
              onClick={() => setIsOpen((open) => !open)}
              aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={isOpen}
              className="flex size-9 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10 lg:hidden"
            >
              {isOpen ? <X aria-hidden="true" className="size-5" /> : <Menu aria-hidden="true" className="size-5" />}
            </button>
          </div>
        </div>

        <div
          className={`mt-2 max-h-[75vh] overflow-y-auto rounded-2xl border border-white/20 bg-slate-950/95 p-3 shadow-xl backdrop-blur-xl transition-all duration-300 lg:hidden ${
            isOpen ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-3 opacity-0"
          }`}
          aria-hidden={!isOpen}
        >
          <div className="flex flex-col gap-1">
            <Link
              href={isHome ? "#home" : "/#home"}
              onClick={(event) => {
                if (isHome) {
                  event.preventDefault()
                  scrollToSection("#home")
                } else {
                  setIsOpen(false)
                }
              }}
              tabIndex={isOpen ? 0 : -1}
              className="rounded-xl px-3 py-2.5 text-left text-sm font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-teal-200"
            >
              Home
            </Link>
            <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-teal-200">Services</p>
            {serviceLinks.map((item) => (
              <Link
                key={item.name}
                href={isHome ? item.href : `/${item.href}`}
                onClick={(event) => {
                  if (isHome) {
                    event.preventDefault()
                    scrollToSection(item.href)
                  } else {
                    setIsOpen(false)
                  }
                }}
                tabIndex={isOpen ? 0 : -1}
                className="rounded-xl px-3 py-2.5 pl-5 text-left text-sm font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-teal-200"
              >
                {item.name}
              </Link>
            ))}
            {navigation.slice(1).map((item) => (
              <Link
                key={item.name}
                href={isHome ? item.href : `/${item.href}`}
                onClick={(event) => {
                  if (isHome) {
                    event.preventDefault()
                    scrollToSection(item.href)
                  } else {
                    setIsOpen(false)
                  }
                }}
                tabIndex={isOpen ? 0 : -1}
                className="rounded-xl px-3 py-2.5 text-left text-sm font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-teal-200"
              >
                {item.name}
              </Link>
            ))}
            <Link
              href="/careers"
              onClick={() => setIsOpen(false)}
              aria-current={isCareers ? "page" : undefined}
              tabIndex={isOpen ? 0 : -1}
              className={`rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                isCareers ? "bg-amber-300/10 text-amber-200" : "text-white/80 hover:bg-white/10 hover:text-teal-200"
              }`}
            >
              Career Opportunities
            </Link>
            <ConsultationButton tabIndex={isOpen ? 0 : -1} className="mt-1 inline-flex items-center justify-center rounded-full bg-white px-5 py-3 text-sm font-semibold text-slate-950">
              Get Consultation <ArrowRight aria-hidden="true" className="ml-2 size-4" />
            </ConsultationButton>
          </div>
        </div>
      </div>
    </nav>
  )
}
