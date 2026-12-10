import { GlassmorphismNav } from "@/components/glassmorphism-nav"
import { HeroSection } from "@/components/hero-section"
import { ProblemSolutionSection } from "@/components/problem-solution-section"
import Aurora from "@/components/Aurora"
import { FeaturesSection } from "@/components/features-section"
import { CTASection } from "@/components/cta-section"
import { Footer } from "@/components/footer"

export default function HomePage() {
  return (
    <div className="min-h-screen overflow-hidden bg-slate-950">
      <main className="relative min-h-screen overflow-hidden">
        <div className="fixed inset-0 h-full w-full" aria-hidden="true">
          <Aurora colorStops={["#0f2c4d", "#0f766e", "#123b57"]} amplitude={1.2} blend={0.6} speed={0.8} />
        </div>
        <div className="relative z-10">
          <GlassmorphismNav />
          <HeroSection />
          <FeaturesSection />
          <ProblemSolutionSection />
          <CTASection />
          <Footer />
        </div>
      </main>
    </div>
  )
}
