"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Eye, Shield, SignalHigh, Sparkles } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { Loader2 } from "lucide-react"

const products = [
  {
    name: "CubeSight",
    category: "External Attack Surface Management",
    accent: "from-violet-500/30 via-violet-400/10 to-transparent",
    icon: Eye,
    cta: { label: "Open CubeSight", href: "/cubesight" },
  },
  {
    name: "CubeX",
    category: "Brand Protection & Digital Risk",
    accent: "from-fuchsia-500/30 via-fuchsia-400/10 to-transparent",
    icon: Shield,
    cta: { label: "Open CubeX", href: "/cubex" },
  },
  {
    name: "CubeIntel",
    category: "Threat Intelligence & Data Correlation",
    accent: "from-amber-500/30 via-amber-400/10 to-transparent",
    icon: SignalHigh,
    cta: { label: "Open CubeIntel", href: "/cubeintel" },
  },
  {
    name: "CubeVISION",
    category: "Security Visibility & Insights",
    accent: "from-emerald-500/30 via-emerald-400/10 to-transparent",
    icon: Sparkles,
    comingSoon: true,
  },
]

export default function LandingPage() {
  const { isAuthenticated, isLoading, isInitialized } = useAuth()
  const router = useRouter()
  const [mounted, setMounted] = useState(false)

  // Track if component has mounted to prevent hydration mismatch
  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (mounted && isInitialized && !isLoading && !isAuthenticated) {
      router.push('/login')
    }
  }, [mounted, isAuthenticated, isLoading, isInitialized, router])

  // Always show loading state until mounted to ensure SSR and client match
  if (!mounted || !isInitialized || isLoading) {
    return (
      <div className="h-screen overflow-hidden bg-[radial-gradient(circle_at_top,_rgba(123,90,176,0.22),_transparent_55%)]">
        <div className="relative h-full bg-[linear-gradient(160deg,_rgba(20,16,34,0.92)_0%,_rgba(42,32,72,0.96)_45%,_rgba(26,20,46,0.98)_100%)]">
          <div className="flex items-center justify-center min-h-screen">
            <Loader2 className="h-8 w-8 animate-spin text-[#7b5ab0]" />
          </div>
        </div>
      </div>
    )
  }

  // Don't render if not authenticated (will redirect)
  if (!isAuthenticated) {
    return null
  }
  return (
    <div className="h-screen overflow-hidden bg-[radial-gradient(circle_at_top,_rgba(123,90,176,0.22),_transparent_55%)]">
      <div className="relative h-full bg-[linear-gradient(160deg,_rgba(20,16,34,0.92)_0%,_rgba(42,32,72,0.96)_45%,_rgba(26,20,46,0.98)_100%)]">
        <div className="radar-scan-bg">
          <div className="radar-blips" />
        </div>
        <main className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl flex-col items-center gap-10 px-6 py-14 text-center text-foreground">
          <div className="space-y-4 pt-6">
            <p className="text-xs uppercase tracking-[0.4em] text-muted-foreground">CyberCube</p>
            <h1 className="text-4xl font-semibold md:text-5xl">Security Operations Hub</h1>
            <p className="mx-auto max-w-2xl text-sm text-muted-foreground md:text-base">
              One platform, three products. Launch CubeSight today and monitor every external risk surface with clarity.
            </p>
          </div>

          <div className="grid w-full auto-rows-fr gap-6 md:grid-cols-2 lg:grid-cols-4">
            {products.map((product) => {
              const Icon = product.icon
              return (
                <div
                  key={product.name}
                  className="group relative flex h-full flex-col items-center justify-between gap-6 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-white/10 via-white/5 to-transparent p-6 text-center shadow-[0_0_40px_rgba(15,11,28,0.5)] backdrop-blur transition hover:-translate-y-1 hover:border-white/20"
                >
                  <div className={`absolute inset-0 opacity-90 ${product.accent}`} />
                  <div className="relative flex h-full w-full flex-col items-center justify-between gap-6">
                    <div className="flex w-full items-center justify-between">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10">
                        <Icon className="h-6 w-6 text-white" />
                      </div>
                      {product.comingSoon && <Badge variant="secondary">Coming soon</Badge>}
                    </div>
                    <div className="space-y-2">
                      <h2 className="text-2xl font-semibold">{product.name}</h2>
                      <p className="text-sm text-muted-foreground">{product.category}</p>
                    </div>
                    {product.cta ? (
                      <Button asChild className="w-full">
                        <Link href={product.cta.href}>{product.cta.label}</Link>
                      </Button>
                    ) : (
                      <Button className="w-full" variant="outline" disabled>
                        Coming soon
                      </Button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          <div className="grid w-full gap-4 rounded-2xl border border-white/10 bg-white/5 p-6 text-sm text-muted-foreground/80 md:grid-cols-3">
            <div>
              <p className="text-xl font-semibold text-foreground/80">8.6K+</p>
              <p>Total threats monitored</p>
            </div>
            <div>
              <p className="text-xl font-semibold text-foreground/80">99.2%</p>
              <p>Platform uptime</p>
            </div>
            <div>
              <p className="text-xl font-semibold text-foreground/80">190+</p>
              <p>Countries covered</p>
            </div>
          </div>

          <footer className="w-full border-t border-white/10 pt-6 text-xs text-muted-foreground">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>© 2025 CyberCube Security Platform</span>
              <div className="flex items-center gap-3">
                <Link href="/documentation" className="hover:text-foreground">
                  Documentation
                </Link>
                <span className="opacity-50">Status</span>
                <span className="opacity-50">Support</span>
                <Link href="/global-settings" className="hover:text-foreground">
                  Global Settings
                </Link>
              </div>
            </div>
          </footer>
        </main>
      </div>
    </div>
  )
}
