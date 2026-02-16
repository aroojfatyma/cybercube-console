"use client"

import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

export type MTTRGaugeData = {
  mttrHours?: number
  trendPercent?: number
  /** 0–1, how much of the arc is filled (e.g. 0.65 = 65%) */
  fillPercent?: number
}

type MTTRGaugeProps = {
  /** When provided, uses live data; otherwise shows placeholder (no mock numbers) */
  data?: MTTRGaugeData | null
}

export function MTTRGauge({ data = null }: MTTRGaugeProps) {
  const hasData = data != null && typeof data.mttrHours === "number"
  const mttrHours = hasData ? data.mttrHours! : null
  const trendPercent = hasData && typeof data.trendPercent === "number" ? data.trendPercent : null
  const fillPercent = hasData && typeof data.fillPercent === "number" ? data.fillPercent : 0

  const size = 280
  const center = size / 2
  const radius = 96
  const strokeWidth = 16
  const arcPath = `M ${center - radius} ${center} A ${radius} ${radius} 0 0 1 ${center + radius} ${center}`
  const markerAngle = (-35 * Math.PI) / 180
  const markerInner = radius - 15
  const markerOuter = radius + 15
  const markerX1 = center + Math.cos(markerAngle) * markerInner
  const markerY1 = center + Math.sin(markerAngle) * markerInner
  const markerX2 = center + Math.cos(markerAngle) * markerOuter
  const markerY2 = center + Math.sin(markerAngle) * markerOuter

  return (
    <Card className="glass-card p-5 relative overflow-hidden flex flex-col h-full bg-card/50 border-white/5">
      <div
        className="absolute -left-10 -top-8 w-40 h-40 rounded-full blur-[80px] opacity-20"
        style={{ backgroundColor: "var(--chart-1)" }}
      />
      <div
        className="absolute right-0 bottom-4 w-44 h-44 rounded-full blur-[90px] opacity-20"
        style={{ backgroundColor: "var(--chart-2)" }}
      />

      <div className="relative flex flex-col h-full">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-lg font-semibold tracking-tight">Mean Time To Resolution</h3>
          {!hasData && (
            <Badge variant="secondary" className="shrink-0 text-xs font-medium text-muted-foreground">
              Coming soon
            </Badge>
          )}
        </div>

        <div className="relative flex-1 flex items-center justify-center">
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="drop-shadow-[0_10px_20px_rgba(0,0,0,0.25)]"
          >
            <defs>
              <linearGradient id="mttr-arc-dash" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="var(--chart-1)" />
                <stop offset="50%" stopColor="var(--primary)" />
                <stop offset="100%" stopColor="var(--chart-2)" />
              </linearGradient>
              <filter id="mttr-glow-dash" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="4" result="coloredBlur" />
                <feMerge>
                  <feMergeNode in="coloredBlur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <path
              d={arcPath}
              fill="none"
              stroke="currentColor"
              strokeOpacity={0.08}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              className="text-foreground"
            />

            {Array.from({ length: 9 }).map((_, i) => {
              const angle = 180 + (i * (180 / 8))
              const rad = (angle * Math.PI) / 180
              const innerR = radius - 22
              const outerR = radius - 30
              const x1 = center + Math.cos(rad) * innerR
              const y1 = center + Math.sin(rad) * innerR
              const x2 = center + Math.cos(rad) * outerR
              const y2 = center + Math.sin(rad) * outerR
              return (
                <line
                  key={i}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="currentColor"
                  className="text-muted-foreground/30"
                  strokeWidth="2"
                />
              )
            })}

            <path
              d={arcPath}
              fill="none"
              stroke="url(#mttr-arc-dash)"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={`${Math.PI * radius}`}
              strokeDashoffset={`${Math.PI * radius * (1 - fillPercent)}`}
              filter="url(#mttr-glow-dash)"
            />

            {hasData && (
              <>
                <line
                  x1={markerX1}
                  y1={markerY1}
                  x2={markerX2}
                  y2={markerY2}
                  stroke="var(--foreground)"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </>
            )}
            <circle
              cx={center}
              cy={center}
              r="6"
              fill="var(--card)"
              stroke="var(--foreground)"
              strokeWidth="2"
            />
          </svg>

          <div className="absolute inset-x-0 top-[55%] flex flex-col items-center justify-center text-center">
            <div className="text-xs text-muted-foreground font-medium uppercase tracking-widest mb-1">
              Current MTTR
            </div>
            {hasData ? (
              <>
                <div className="text-5xl font-bold text-foreground tracking-tighter flex items-baseline gap-1">
                  {mttrHours}
                  <span className="text-lg font-medium text-muted-foreground">hrs</span>
                </div>
                {trendPercent != null && (
                  <div
                    className={`flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-full border ${
                      trendPercent <= 0
                        ? "bg-emerald-500/10 border-emerald-500/20"
                        : "bg-amber-500/10 border-amber-500/20"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${trendPercent <= 0 ? "bg-emerald-500" : "bg-amber-500"}`}
                    />
                    <span
                      className={`text-xs font-medium ${trendPercent <= 0 ? "text-emerald-400" : "text-amber-400"}`}
                    >
                      {trendPercent <= 0 ? "" : "+"}
                      {trendPercent}% vs last week
                    </span>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="text-2xl font-medium text-muted-foreground">No data yet</div>
                <div className="text-xs text-muted-foreground/80 mt-1">Live MTTR coming soon</div>
              </>
            )}
          </div>
        </div>
      </div>
    </Card>
  )
}
