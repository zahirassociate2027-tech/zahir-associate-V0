"use client"

import type { ReactNode } from "react"
import Image from "next/image"
import Link from "next/link"

const footerGroups = [
  {
    label: "Services",
    links: [
      { title: "Tax", href: "/#tax" },
      { title: "VAT", href: "/#vat" },
      { title: "Accounting", href: "/#accounting" },
      { title: "RJSC", href: "/#rjsc" },
    ],
  },
  {
    label: "Company",
    links: [
      { title: "About Us", href: "/#about" },
      { title: "Career Opportunities", href: "/careers" },
      { title: "Contact", href: "/#contact" },
    ],
  },
]

export function Footer() {
  return (
    <footer id="contact-details" className="relative mx-auto mt-24 flex w-full max-w-6xl flex-col rounded-t-[2rem] border-t border-white/10 bg-[radial-gradient(35%_128px_at_50%_0%,theme(backgroundColor.white/8%),transparent)] px-6 py-10 lg:py-14">
      <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatedContainer className="flex flex-col gap-4">
          <Link href="/#home" aria-label="Zahir & Associate home" className="inline-flex w-fit items-center gap-3 rounded-xl bg-white/95 px-3 py-2 text-white">
            <Image src="/images/za-logo.png" alt="" aria-hidden="true" width={64} height={42} className="h-10 w-16 object-contain" />
            <Image src="/images/za-wordmark.png" alt="" aria-hidden="true" width={132} height={54} className="h-12 w-32 object-contain" />
          </Link>
          <p className="max-w-xs text-sm leading-relaxed text-white/55">Professional Support for Corporate Compliance</p>
          <p className="text-sm text-white/70">Md. Zahirul Islam <span className="text-white/45">· Proprietor</span></p>
        </AnimatedContainer>

        <div className="grid grid-cols-2 gap-8 sm:col-span-1 lg:col-span-2 lg:justify-end">
          {footerGroups.map((group, index) => (
            <AnimatedContainer key={group.label} delay={0.1 + index * 0.1}>
              <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-white/80">{group.label}</h3>
              <ul className="flex flex-col gap-3 text-sm text-white/55">
                {group.links.map((link) => (
                  <li key={link.title}>
                    <Link href={link.href} className="transition-colors hover:text-teal-200">{link.title}</Link>
                  </li>
                ))}
              </ul>
            </AnimatedContainer>
          ))}
        </div>
      </div>
      <div className="mt-10 border-t border-white/10 pt-5 text-center text-xs text-white/45">
        © {new Date().getFullYear()} Zahir &amp; Associate. All rights reserved.
      </div>
    </footer>
  )
}

type ViewAnimationProps = {
  delay?: number
  className?: string
  children: ReactNode
}

function AnimatedContainer({ className, delay = 0.1, children }: ViewAnimationProps) {
  return (
    <div className={`animate-fade-in-trust ${className ?? ""}`} style={{ animationDelay: `${delay}s` }}>
      {children}
    </div>
  )
}
