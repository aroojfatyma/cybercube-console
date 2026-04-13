"use client"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"

export type PulseMetric = {
  label: string
  value: number
  angle: number
  radius?: number
  glowColor: string
  href?: string
  emphasize?: boolean
}

type BrandThreatPulseProps = {
  metrics: PulseMetric[]
}

function splitMetrics(metrics: PulseMetric[]) {
  const midpoint = Math.ceil(metrics.length / 2)
  return {
    left: metrics.slice(0, midpoint),
    right: metrics.slice(midpoint),
  }
}

function MetricBadge({
  metric,
  align,
  stacked,
}: {
  metric: PulseMetric
  align: "left" | "right"
  stacked: boolean
}) {
  const [isHovered, setIsHovered] = useState(false)
  const shouldAnimate = Boolean(metric.emphasize) && !isHovered
  const badge = (
    <div
      className={`group relative w-full border bg-card/65 backdrop-blur-[2px] transition-all duration-300 hover:scale-[1.04] ${
        stacked ? "rounded-2xl px-2.5 py-2.5 min-h-[74px]" : "rounded-xl px-2.5 py-2 sm:px-3 sm:py-2.5"
      } ${
        align === "left" ? "2xl:hover:-translate-x-1" : "2xl:hover:translate-x-1"
      } ${shouldAnimate ? "cubex-awaiting-breathe" : ""}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        ["--awaiting-glow-soft" as string]: `${metric.glowColor}4a`,
        ["--awaiting-glow-medium" as string]: `${metric.glowColor}66`,
        ["--awaiting-glow-strong" as string]: `${metric.glowColor}8a`,
        borderColor: `${metric.glowColor}80`,
        boxShadow: isHovered
          ? `0 0 0 1px ${metric.glowColor}cc, 0 0 12px 1px ${metric.glowColor}40`
          : shouldAnimate
            ? `0 0 0 1px ${metric.glowColor}42, 0 0 16px 0 ${metric.glowColor}18`
          : "none",
      }}
    >
      {stacked ? (
        <div className="flex min-h-[52px] flex-col items-center justify-center text-center">
          <div
            className={`text-lg font-semibold leading-none tracking-tight ${shouldAnimate ? "cubex-awaiting-value" : ""}`}
            style={{ color: metric.glowColor }}
          >
            {metric.value}
          </div>
          <div className="mt-1 text-[11px] leading-tight text-muted-foreground font-medium whitespace-normal">{metric.label}</div>
        </div>
      ) : (
        <div className={`flex items-center gap-3 ${align === "right" ? "flex-row-reverse text-right" : "text-left"}`}>
          <div
            className={`text-2xl font-semibold leading-none tracking-tight ${shouldAnimate ? "cubex-awaiting-value" : ""}`}
            style={{ color: metric.glowColor }}
          >
            {metric.value}
          </div>
          <div className="text-xs leading-tight text-muted-foreground font-medium whitespace-normal">{metric.label}</div>
        </div>
      )}
      <div
        className={`pointer-events-none absolute top-1/2 h-px w-7 -translate-y-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent ${
          stacked ? "hidden" : ""
        } ${
          align === "left" ? "-right-7" : "-left-7 rotate-180"
        }`}
      />
    </div>
  )

  if (!metric.href) {
    return badge
  }

  return (
    <Link href={metric.href} className="block w-full">
      {badge}
    </Link>
  )
}

export function BrandThreatPulse({ metrics }: BrandThreatPulseProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [isVeryLargeScreen, setIsVeryLargeScreen] = useState(false)
  const sortedMetrics = [...metrics].sort((a, b) => a.angle - b.angle)
  const { left, right } = splitMetrics(sortedMetrics)
  const shouldStackMetricContent = isSidebarOpen && !isVeryLargeScreen

  useEffect(() => {
    const root = document.documentElement
    const readSidebarState = () => setIsSidebarOpen(root.dataset.sidebar === "expanded")
    readSidebarState()

    const sidebarObserver = new MutationObserver(readSidebarState)
    sidebarObserver.observe(root, { attributes: true, attributeFilter: ["data-sidebar"] })

    const media = window.matchMedia("(min-width: 1536px)")
    const onMediaChange = () => setIsVeryLargeScreen(media.matches)
    onMediaChange()
    media.addEventListener("change", onMediaChange)

    return () => {
      sidebarObserver.disconnect()
      media.removeEventListener("change", onMediaChange)
    }
  }, [])

  return (
    <>
      <div
        className={`relative mx-auto flex h-full min-h-[clamp(460px,62vh,760px)] w-full max-w-[1040px] flex-col justify-center overflow-visible px-1 sm:px-2 lg:px-3 ${
          isSidebarOpen ? "pt-8 sm:pt-10" : ""
        }`}
      >
      <div className="relative mx-auto mb-3 flex aspect-square w-full max-w-[180px] items-center justify-center sm:mb-4 sm:max-w-[210px] lg:max-w-[220px]">
        <div className="absolute h-[100%] w-[100%] rounded-full border border-[#7C5BC8]/20" />
        <div className="absolute h-[82%] w-[82%] rounded-full border border-[#7C5BC8]/18" />
        <div className="absolute h-[64%] w-[64%] rounded-full border border-[#7C5BC8]/22" />
        {[0, 1.1, 2.2].map((delay, index) => (
          <div
            key={`outward-ring-${index}`}
            className="absolute h-[56%] w-[56%] rounded-full border border-[#7C5BC8]/35 animate-[ping_3.4s_cubic-bezier(0,0,0.2,1)_infinite]"
            style={{ animationDelay: `${delay}s` }}
          />
        ))}
        <div className="absolute h-[74%] w-[74%] rounded-full bg-[conic-gradient(from_0deg,transparent_0deg,#7C5BC81a_120deg,transparent_220deg,#7C5BC826_320deg,transparent_360deg)] blur-[1px] animate-[spin_12s_linear_infinite]" />

        <div className="relative z-10 flex h-[45%] w-[45%] items-center justify-center rounded-full border border-[#7C5BC8]/35 bg-card/60 shadow-[0_0_42px_rgba(124,91,200,0.3)]">
          <svg
            viewBox="0 0 24 24"
            className="brand-shield-icon relative z-10 h-[48%] w-[48%]"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="brand-shield-gradient" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="oklch(0.98 0 0)" stopOpacity="0.9" />
                <stop offset="45%" stopColor="#7d5fa8" stopOpacity="0.82" />
                <stop offset="100%" stopColor="#7C5BC8" stopOpacity="0.85" />
              </linearGradient>
            </defs>
            <path
              d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"
              fill="url(#brand-shield-gradient)"
              stroke="url(#brand-shield-gradient)"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>

        <div className="relative w-full">
          <div className="pointer-events-none absolute left-1/2 -top-2 hidden h-6 w-px -translate-x-1/2 bg-gradient-to-b from-[#7C5BC8]/55 to-transparent 2xl:block" />
          <div className="pointer-events-none absolute left-1/2 top-4 hidden h-px w-[58%] -translate-x-1/2 bg-gradient-to-r from-transparent via-[#7C5BC8]/30 to-transparent 2xl:block" />

          <div className="grid grid-cols-1 gap-2.5 sm:gap-3 md:grid-cols-2 lg:gap-6">
            <div className="flex flex-col gap-2.5 sm:gap-3 lg:gap-3.5">
              {left.map((metric) => (
                <MetricBadge key={metric.label} metric={metric} align="left" stacked={shouldStackMetricContent} />
              ))}
            </div>

            <div className="flex flex-col gap-2.5 sm:gap-3 lg:gap-3.5">
              {right.map((metric) => (
                <MetricBadge key={metric.label} metric={metric} align="right" stacked={shouldStackMetricContent} />
              ))}
            </div>
          </div>
        </div>
      </div>
      <style jsx global>{`
        .cubex-awaiting-breathe {
          animation: cubexAwaitingBreathe 2s ease-in-out infinite;
          transform-origin: center;
          will-change: transform, box-shadow, opacity;
        }

        .cubex-awaiting-value {
          animation: cubexAwaitingValue 4.1s ease-in-out infinite;
          will-change: transform, opacity;
        }

        @keyframes cubexAwaitingBreathe {
          0%,
          100% {
            transform: translateY(0) scale(1);
            opacity: 1;
            box-shadow:
              0 0 0 1px var(--awaiting-glow-soft),
              0 0 12px 0 var(--awaiting-glow-soft);
          }
          50% {
            transform: translateY(-1px) scale(1.018);
            opacity: 0.985;
            box-shadow:
              0 0 0 1px var(--awaiting-glow-medium),
              0 0 22px 1px var(--awaiting-glow-strong);
          }
        }

        @keyframes cubexAwaitingValue {
          0%,
          100% {
            transform: scale(1);
            opacity: 1;
          }
          50% {
            transform: scale(1.04);
            opacity: 0.94;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .cubex-awaiting-breathe,
          .cubex-awaiting-value {
            animation: none !important;
          }
        }
      `}</style>
    </>
  )
}
