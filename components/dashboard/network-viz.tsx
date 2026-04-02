"use client"

import { Fragment, useEffect, useMemo, useRef } from "react"
import Link from "next/link"
import { NetworkSphere } from "@/components/dashboard/network-sphere"
import { useDashboardData } from "@/hooks/use-dashboard-data"
import { useCountUp } from "@/hooks/use-count-up"

/** Single flow node: runs its own count-up so only this node re-renders on tick, not the whole NetworkViz. */
function FlowNode({
  label,
  target,
  colorVar,
  enabled,
}: {
  label: string
  target: number
  colorVar: string
  enabled: boolean
}) {
  const value = useCountUp(target, { enabled })
  return (
    <div className="relative z-10 flex flex-col items-center shrink-0">
      <div
        className="relative flex items-center justify-center rounded-full w-9 h-9 sm:w-11 sm:h-11 md:w-12 md:h-12 lg:w-14 lg:h-14 xl:w-16 xl:h-16 2xl:w-[72px] 2xl:h-[72px] border cursor-pointer hover:opacity-100 hover:scale-115 transition-all duration-300"
         style={{
          ["--severity-color" as string]: colorVar,
          borderColor: "color-mix(in srgb, var(--severity-color) 38%, var(--border))",
          background:
            "radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--severity-color) 16%, rgba(255,255,255,0.08)) 0%, color-mix(in srgb, var(--card) 86%, transparent) 58%, var(--card) 100%)",    
          boxShadow:
          "0 0 0 1px color-mix(in srgb, var(--severity-color) 14%, transparent), 0 5px 12px color-mix(in srgb, var(--severity-color) 12%, transparent), inset 0 0 10px color-mix(in srgb, var(--severity-color) 7%, transparent)",
        }}
      >
        <div className="absolute inset-[2px] sm:inset-[3px] md:inset-[4px] xl:inset-[6px] rounded-full border border-border bg-card/80" />
        <div className="relative z-10 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] sm:text-xs md:text-sm lg:text-base font-semibold tabular-nums text-card-foreground" style={{ color: colorVar }}>
            {String(value)}
          </span>
          <span className="mt-0.5 text-[4px] sm:text-[5px] md:text-[7px] lg:text-[8px] font-medium uppercase tracking-wider text-muted-foreground leading-tight">
            {label}
          </span>
        </div>
      </div>
    </div>
  )
}

const FLOW_NODE_CONFIG = [
  { label: "Total Issues", colorVar: "var(--primary)", key: "total" as const, href: "/cubesight/findings" },
  { label: "Critical", colorVar: "var(--destructive)", key: "critical" as const, href: "/cubesight/findings?severity=Critical" },
  { label: "High", colorVar: "var(--chart-5)", key: "high" as const, href: "/cubesight/findings?severity=High" },
  { label: "Medium", colorVar: "var(--chart-4)", key: "medium" as const, href: "/cubesight/findings?severity=Medium" },
  { label: "Low", colorVar: "var(--chart-2)", key: "low" as const, href: "/cubesight/findings?severity=Low" },
  { label: "Info", colorVar: "var(--muted-foreground)", key: "info" as const, href: "/cubesight/findings?severity=Informational" },
]

export function NetworkViz() {
  const { data, loading } = useDashboardData()
  const counts = data.severityCounts
  const total = data.totalIssues
  const flowRef = useRef<HTMLDivElement | null>(null)
  const connectorStroke = 0.6

  const targets = useMemo(
    () => ({
      total,
      critical: counts.critical,
      high: counts.high,
      medium: counts.medium,
      low: counts.low,
      info: counts.info,
    }),
    [total, counts.critical, counts.high, counts.medium, counts.low, counts.info]
  )
  const enabled = !loading

  useEffect(() => {
    const container = flowRef.current
    if (!container) return

    const segments = Array.from(container.querySelectorAll<SVGLineElement>(".connector-stream"))
    if (!segments.length) return

    let index = 0
    let timeoutId: number
    const duration = 2200
    const pause = 600

    const animateNext = () => {
      segments.forEach((segment) => segment.classList.remove("stream-animate"))
      const current = segments[index]
      if (!current) return

      current.classList.add("stream-animate")
      index = (index + 1) % segments.length
      timeoutId = window.setTimeout(animateNext, duration + pause)
    }

    animateNext()

    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [])

  return (
    <div className="relative flex w-full min-w-0 min-h-0 flex-col items-center justify-start pb-3 sm:pb-6 md:pb-6 lg:pb-8 pt-0 h-full overflow-hidden">
      {/* Flow row at top – Total Issues, Critical, High, etc. */}
      <div className="relative z-20 w-full max-w-full min-w-0 px-1 sm:px-2 pt-1 pb-3 sm:pb-4 shrink-0 overflow-x-auto overflow-y-visible custom-scrollbar" ref={flowRef}>
        <div className="relative flex items-center min-w-0 w-full" style={{ ["--connector-stroke" as string]: `${connectorStroke}` }}>
          {FLOW_NODE_CONFIG.map((node, index) => (
            <Fragment key={node.label}>
              <Link href={node.href} className="flex flex-col items-center shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card">
                <FlowNode
                  label={node.label}
                  target={targets[node.key]}
                  colorVar={node.colorVar}
                  enabled={enabled}
                />
              </Link>
              {index < FLOW_NODE_CONFIG.length - 1 && (
                <div key={`connector-${node.label}`} className="flex-1 min-w-[8px] sm:min-w-[12px] flex items-center justify-center shrink min-h-2 relative z-0">
                  <svg className="w-full h-2 pointer-events-none text-border" viewBox="0 0 100 2" preserveAspectRatio="none">
                    <line x1="0" y1="1" x2="100" y2="1" stroke="currentColor" strokeLinecap="round" strokeOpacity={0.6} />
                  </svg>
                </div>
              )}
            </Fragment>
          ))}
        </div>
      </div>

      {/* Circle only – centered; flexible width and height; pointer-events-none so clicks pass through */}
      <div className="relative flex-1 flex items-center justify-center w-full min-h-0 mt-3 sm:mt-4 md:mt-5 lg:mt-6 pointer-events-none">
        <div className="relative flex items-center justify-center w-full h-full max-w-[320px] sm:max-w-[380px] md:max-w-[400px] lg:max-w-[440px] xl:max-w-[480px] max-h-full min-w-0 min-h-0 mx-auto">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[180px] h-[180px] sm:w-[240px] sm:h-[240px] md:w-[280px] md:h-[280px] lg:w-[320px] lg:h-[320px] xl:w-[360px] xl:h-[360px] bg-primary/20 blur-[30px] sm:blur-[50px] lg:blur-[70px] rounded-full opacity-50 pointer-events-none" />
          <div className="relative z-10 h-full max-h-full aspect-square min-w-0 min-h-0 w-auto">
            <NetworkSphere className="absolute inset-0 bg-transparent animate-fade-in delay-200" />
          </div>
        </div>
      </div>
    </div>
  )
}
