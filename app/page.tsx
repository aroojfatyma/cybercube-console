"use client"

import { useEffect, useState, useRef } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { useTheme } from "next-themes"
import { HomePageHeader } from "@/components/home-page-header"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { Eye, Shield, SignalHigh, Sparkles, Lock } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { usePermissions } from "@/hooks/use-permissions"
import { Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { apiClient } from "@/lib/api-client"

/** Ease-in-out cubic for smoother count-up animation */
function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

/** Animate from start to target over duration (ms). */
function useCountUp(
  target: number,
  durationMs: number,
  enabled: boolean,
  decimals = 1,
  startFrom = 0
) {
  const [value, setValue] = useState(startFrom)
  const startRef = useRef<number | null>(null)
  const rafRef = useRef<number>(0)

  useEffect(() => {
    if (!enabled || target <= startFrom) return
    startRef.current = null
    setValue(startFrom)
    let cancelled = false
    const range = target - startFrom

    const tick = (now: number) => {
      if (cancelled) return
      if (startRef.current === null) startRef.current = now
      const elapsed = now - startRef.current
      const t = Math.min(elapsed / durationMs, 1)
      const eased = easeInOutCubic(t)
      const current = startFrom + range * eased
      setValue(Number(current.toFixed(decimals)))
      if (t < 1) rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => {
      cancelled = true
      cancelAnimationFrame(rafRef.current)
    }
  }, [target, durationMs, enabled, decimals, startFrom])

  return value
}

/** Single stat: count-up number + suffix (e.g. 1.5, "M+") or static label (e.g. "24/7"). startFromK: for M+ stat, animate from K (e.g. 0.9 = 900K) to target for smoother transition. */
function LiveStat({
  target,
  suffix,
  label,
  format = "decimal",
  enabled,
  staticLabel,
  startFromK,
}: {
  target?: number
  suffix?: string
  label: string
  format?: "decimal" | "integer"
  enabled: boolean
  staticLabel?: string
  /** When true and suffix is M+, count starts from startFrom (in M, e.g. 0.9) and display shows K+ until >= 1M */
  startFromK?: number
}) {
  const decimals = format === "decimal" ? 1 : 0
  const startFrom = suffix === "M+" && startFromK != null ? startFromK : 0
  const count = useCountUp(
    target ?? 0,
    2200,
    enabled && target != null && target > startFrom,
    decimals,
    startFrom
  )

  if (staticLabel != null) {
    return (
      <div>
        <p className="text-lg sm:text-xl font-semibold text-foreground/80 flex items-center justify-center gap-1.5">
          <span>{staticLabel}</span>
          <span
            className="relative flex h-2 w-2"
            title="Live"
            aria-hidden
          >
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400/60 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
        </p>
        <p>{label}</p>
      </div>
    )
  }

  const display =
    suffix === "M+"
      ? count < 1
        ? `${Math.round(count * 1000)}K+`
        : `${count.toFixed(1)}M+`
      : suffix === "K+"
        ? `${Math.round(count)}K+`
        : `${Math.round(count)}+`
  return (
    <div>
      <p className="text-lg sm:text-xl font-semibold text-foreground/80">{display}</p>
      <p>{label}</p>
    </div>
  )
}

/** Product name to subscription platform key (API value). */
const PRODUCT_TO_PLATFORM: Record<string, string> = {
  CubeSight: "EASM",
  CubeX: "DRP",
  CubeIntel: "CUBEINTEL",
}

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
  const { isAuthenticated, isLoading } = useAuth()
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const { theme } = useTheme()
  const { isInternal } = usePermissions()
  const [subscribedPlatforms, setSubscribedPlatforms] = useState<Set<string>>(new Set())
  const [subscriptionDataLoading, setSubscriptionDataLoading] = useState(true)

  useEffect(() => {
    if (!isAuthenticated) {
      setSubscriptionDataLoading(false)
      return
    }
    setSubscriptionDataLoading(true)
    apiClient
      .get<Array<{ platformAccess?: string[]; platforms?: string[]; products?: string[] }>>("/auth/me/subscriptions")
      .then((res) => {
        const list = Array.isArray((res as { data?: unknown }).data)
          ? (res as { data: Array<{ platformAccess?: string[]; platforms?: string[]; products?: string[] }> }).data
          : []
        const platforms = new Set<string>()
        list.forEach((sub) => {
          const access = sub.platformAccess ?? sub.platforms ?? sub.products ?? []
          access.forEach((p) => platforms.add(String(p).toUpperCase().trim()))
        })
        setSubscribedPlatforms(platforms)
      })
      .catch(() => setSubscribedPlatforms(new Set()))
      .finally(() => setSubscriptionDataLoading(false))
  }, [isAuthenticated])

  // Track if component has mounted to prevent hydration mismatch
  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    // Add a small delay to ensure auth state has fully synced
    // This prevents race conditions when session expires
    if (mounted && !isLoading && !isAuthenticated) {
      const timeoutId = setTimeout(() => {
        // Double-check auth state after delay to prevent redirect loops
        if (!isAuthenticated) {
          const currentPath = window.location.pathname + window.location.search
          router.push(`/login?redirect=${encodeURIComponent(currentPath)}`)
        }
      }, 100)
      
      return () => clearTimeout(timeoutId)
    }
  }, [mounted, isAuthenticated, isLoading, router])

  // Show loader until mounted, auth resolved, and subscription/modules data loaded (so we don't show all locks briefly)
  const showLoader = !mounted || isLoading || (isAuthenticated && subscriptionDataLoading)
  if (showLoader) {
    return (
      <div className="h-screen overflow-hidden landing-page-bg">
        <div className="relative h-full landing-page-gradient">
          <div className="flex items-center justify-center min-h-screen">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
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
    <div className="h-screen overflow-hidden landing-page-bg">
      <div className="relative h-full landing-page-gradient">
        <div className="radar-scan-bg">
          <div className="radar-blips" />
        </div>
        <HomePageHeader />
        <main className="relative z-10 mx-auto flex min-h-screen w-full max-w-7xl flex-col items-center gap-6 sm:gap-8 lg:gap-10 px-4 sm:px-6 py-8 sm:py-12 lg:py-14 pt-16 sm:pt-20 text-center text-foreground">
          <div className="space-y-3 sm:space-y-4 pt-0 sm:pt-2">
            <div className="flex justify-center">
              <Image
                src="/cybercube-logo-console.svg"
                alt="CyberCube"
                width={199}
                height={84}
                className="h-12 sm:h-14 md:h-16 lg:h-18 w-auto"
                style={mounted && theme === "cyber-light" ? {
                  filter: "invert(1) hue-rotate(180deg) saturate(0.8) brightness(0.9)",
                } : undefined}
                priority
              />
            </div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-semibold">Cybersecurity Operations Hub</h1>
            <p className="mx-auto max-w-2xl text-xs sm:text-sm text-muted-foreground md:text-base px-4">
              Turning noise into tailored{" "}
              <span className="text-primary font-medium">AI-driven intelligence</span>
              {" "}— to predict, detect, and eliminate digital threats that impact your brand.
            </p>
          </div>

          <div className="grid w-full auto-rows-fr gap-4 sm:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            <TooltipProvider>
            {products.map((product) => {
              const Icon = product.icon
              const platformKey = PRODUCT_TO_PLATFORM[product.name] as string | undefined
              const hasAccess =
                isInternal ||
                !platformKey ||
                subscribedPlatforms.has(platformKey) ||
                (platformKey && subscribedPlatforms.has(platformKey.toUpperCase()))
              const showLock = product.cta && !product.comingSoon && !hasAccess
              return (
                <div
                  key={product.name}
                  className="group relative flex h-full flex-col items-center justify-between gap-6 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-white/10 via-white/5 to-transparent p-6 text-center shadow-[0_0_40px_rgba(15,11,28,0.5)] backdrop-blur transition hover:-translate-y-1 hover:border-white/20"
                >
                  <div className={`absolute inset-0 opacity-90 ${product.accent}`} />
                  <div className="relative flex h-full w-full flex-col items-center justify-between gap-6">
                    <div className="flex w-full items-center justify-between">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10">
                        <Icon className={cn(
                          "h-6 w-6",
                          mounted && theme === "cyber-light" ? "text-foreground" : "text-white"
                        )} />
                      </div>
                      {product.comingSoon && (
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground">
                          <Lock className="h-4 w-4" />
                        </span>
                      )}
                      {showLock && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground">
                              <Lock className="h-4 w-4" />
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>Not part of your subscription</p>
                          </TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                    <div className="space-y-2">
                      <h2 className="text-2xl font-semibold">{product.name}</h2>
                      <p className="text-sm text-muted-foreground">{product.category}</p>
                    </div>
                    {product.cta ? (
                      showLock ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="w-full">
                              <Button className="w-full pointer-events-none" variant="outline" disabled>
                                <Lock className="mr-2 h-4 w-4" />
                                {product.cta.label}
                              </Button>
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>Not part of your subscription</p>
                          </TooltipContent>
                        </Tooltip>
                      ) : (
                        <Button asChild className="w-full">
                          <Link href={product.cta.href}>{product.cta.label}</Link>
                        </Button>
                      )
                    ) : (
                      <Button className="w-full" variant="outline" disabled>
                        <Lock className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              )
            })}
            </TooltipProvider>
          </div>

          <div className="grid w-full gap-4 sm:gap-6 rounded-xl sm:rounded-2xl border border-white/10 bg-white/5 p-4 sm:p-6 text-center text-xs sm:text-sm text-muted-foreground/80 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            <LiveStat target={1.5} suffix="M+" label="Assets Discovered" enabled={mounted} startFromK={0.9} />
            <LiveStat target={900} suffix="K+" label="Threats Detected" format="integer" enabled={mounted} />
            <LiveStat label="AI Monitoring" enabled={mounted} staticLabel="24/7" />
            <LiveStat target={190} suffix="+" label="Countries Covered" format="integer" enabled={mounted} />
          </div>

          <footer className="w-full border-t border-white/10 pt-4 sm:pt-6 text-[10px] sm:text-xs text-muted-foreground">
            <div className="flex flex-col sm:flex-row items-center justify-end gap-2 sm:gap-3">
              <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
                <span className="opacity-50">Status</span>
                <span className="opacity-50">Support</span>
              </div>
            </div>
          </footer>
        </main>
      </div>
    </div>
  )
}
