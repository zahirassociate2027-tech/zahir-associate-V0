import type React from "react"
import type { Metadata } from "next"
import { Suspense } from "react"
import "./globals.css"
import { PageTransition } from "@/components/page-transition"
import { NavigationTransition } from "@/components/navigation-transition"
import { ConsultationProvider } from "@/components/consultation/consultation-provider"
import { SpeedInsights } from "@vercel/speed-insights/next"
import { Dancing_Script, Caveat } from "next/font/google"

const dancingScript = Dancing_Script({
  subsets: ["latin"],
  variable: "--font-dancing-script",
  display: "swap",
})

const caveat = Caveat({
  subsets: ["latin"],
  variable: "--font-caveat",
  display: "swap",
})

export const metadata: Metadata = {
  title: "Zahir & Associate | Corporate Compliance Support",
  description:
    "Professional tax, VAT, accounting and RJSC compliance support for businesses in Bangladesh. Proprietor: Md. Zahirul Islam.",
  generator: "v0.app",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="dark">
      <body className={`font-sans antialiased ${dancingScript.variable} ${caveat.variable}`}>
        <Suspense fallback={null}>
          <ConsultationProvider>
            <NavigationTransition />
            <PageTransition>{children}</PageTransition>
          </ConsultationProvider>
        </Suspense>
        <SpeedInsights />
      </body>
    </html>
  )
}
