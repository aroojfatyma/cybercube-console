"use client"

import { Card } from "@/components/ui/card"
import { Loader2 } from "lucide-react"

const MOCK_LEAKS = {
  breachedCredentials: 65,
  cardLeaks: 61,
  infostealer: 58,
}

const LEAK_PALETTE = {
  breached: {
    start: "#7C5BC8",
    end: "#7d5fa8",
    color: "#7C5BC8",
  },
  card: {
    start: "#7d5fa8",
    end: "#362766",
    color: "#7d5fa8",
  },
  infostealer: {
    start: "#7d5fa8",
    end: "#362766",
    color: "#7d5fa8",
  },
} as const

export type LeakBreakdownData = {
  breachedCredentials?: number
  cardLeaks?: number
  infostealer?: number
}

function useLeakSegments(data: LeakBreakdownData | null) {
  // When data is provided (from CubeX leaks section), use it and treat missing segments as 0
  // When data is null (e.g. before load or on error), use mock so the chart still renders
  const breached =
    data !== null ? (data.breachedCredentials ?? 0) : MOCK_LEAKS.breachedCredentials
  const card = data !== null ? (data.cardLeaks ?? 0) : MOCK_LEAKS.cardLeaks
  const infostealer = data !== null ? (data.infostealer ?? 0) : MOCK_LEAKS.infostealer

  return [
    { label: ["Breached", "Credentials"], value: breached, gradientId: "leak-breached" as const },
    { label: ["Card Leaks"], value: card, gradientId: "leak-card" as const },
    { label: ["Infostealer"], value: infostealer, gradientId: "leak-infostealer" as const },
  ]
}

type LeakBreakdownProps = {
  /** When provided, uses live data; otherwise mock */
  data?: LeakBreakdownData | null
  /** When true, show loading state */
  isLoading?: boolean
}

export function LeakBreakdown({ data = null, isLoading = false }: LeakBreakdownProps) {
  const leakSegments = useLeakSegments(data)
  const total = leakSegments.reduce((sum, segment) => sum + segment.value, 0)
  const gapPercent = 4
  const radius = 88
  const strokeWidth = 12
  const circumference = 2 * Math.PI * radius
  const availablePercent = 100 - leakSegments.length * gapPercent
  const center = 135
  const labelDistance = radius + 35
  const dotDistance = radius + strokeWidth / 2 + 4
  const lineDistance = dotDistance + 20

  const safeTotal = total > 0 ? total : 1
  let accumulated = 0
  const computed = leakSegments.map((segment) => {
    const percent = (segment.value / safeTotal) * availablePercent
    const length = (percent / 100) * circumference
    const offset = -((accumulated / 100) * circumference)
    const midPercent = accumulated + percent / 2
    const angle = (midPercent / 100) * 360 - 90
    const angleRad = (angle * Math.PI) / 180
    const color =
      segment.gradientId === "leak-breached"
        ? LEAK_PALETTE.breached.color
        : segment.gradientId === "leak-card"
          ? LEAK_PALETTE.card.color
          : LEAK_PALETTE.infostealer.color
    accumulated += percent + gapPercent
    return { ...segment, length, offset, angleRad, color }
  })

  return (
    <Card className="glass-card p-5 relative overflow-hidden flex flex-col h-full bg-card/50 border-white/5">
      <div
        className="absolute -left-10 -top-10 w-40 h-40 rounded-full blur-[70px] opacity-20"
        style={{ backgroundColor: LEAK_PALETTE.breached.color }}
      />
      <div
        className="absolute -right-10 bottom-6 w-40 h-40 rounded-full blur-[80px] opacity-20"
        style={{ backgroundColor: LEAK_PALETTE.card.color }}
      />

      <div className="relative flex flex-col h-full">
        <div className="mb-4">
          <h3 className="text-lg font-semibold tracking-tight">Leak Breakdown</h3>
        </div>

        <div className="relative flex-1 flex items-center justify-center min-h-[280px]">
          {isLoading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading...</span>
            </div>
          ) : (
            <div className="relative">
              <svg
                width="270"
                height="270"
                viewBox="0 0 270 270"
                className="drop-shadow-[0_6px_14px_rgba(0,0,0,0.2)]"
              >
                <defs>
                  <linearGradient id="leak-breached-dash" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor={LEAK_PALETTE.breached.start} />
                    <stop offset="100%" stopColor={LEAK_PALETTE.breached.end} />
                  </linearGradient>
                  <linearGradient id="leak-card-dash" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor={LEAK_PALETTE.card.start} />
                    <stop offset="100%" stopColor={LEAK_PALETTE.card.end} />
                  </linearGradient>
                  <linearGradient id="leak-infostealer-dash" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor={LEAK_PALETTE.infostealer.start} />
                    <stop offset="100%" stopColor={LEAK_PALETTE.infostealer.end} />
                  </linearGradient>
                </defs>

                <circle
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity={0.05}
                  strokeWidth={strokeWidth}
                  className="text-foreground"
                />

                {computed.map((segment) => (
                  <circle
                    key={segment.label.join("-")}
                    cx={center}
                    cy={center}
                    r={radius}
                    fill="none"
                    stroke={
                      segment.gradientId === "leak-breached"
                        ? "url(#leak-breached-dash)"
                        : segment.gradientId === "leak-card"
                          ? "url(#leak-card-dash)"
                          : "url(#leak-infostealer-dash)"
                    }
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${segment.length} ${circumference - segment.length}`}
                    strokeDashoffset={segment.offset}
                    strokeLinecap="round"
                    transform={`rotate(-90 ${center} ${center})`}
                  />
                ))}
              </svg>

              <svg width="270" height="270" viewBox="0 0 270 270" className="absolute inset-0 pointer-events-none">
                {computed.map((segment) => {
                  const dotX = center + Math.cos(segment.angleRad) * dotDistance
                  const dotY = center + Math.sin(segment.angleRad) * dotDistance
                  const lineX = center + Math.cos(segment.angleRad) * lineDistance
                  const lineY = center + Math.sin(segment.angleRad) * lineDistance
                  return (
                    <g key={`connector-${segment.label.join("-")}`}>
                      <line
                        x1={dotX}
                        y1={dotY}
                        x2={lineX}
                        y2={lineY}
                        stroke={segment.color}
                        strokeOpacity="0.4"
                        strokeWidth="1"
                      />
                      <circle cx={dotX} cy={dotY} r="2" fill={segment.color} />
                    </g>
                  )
                })}
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <div className="text-xs text-muted-foreground font-medium uppercase tracking-wider mb-1">
                  Total Leaks
                </div>
                <div className="text-4xl font-bold text-foreground tracking-tight">{total}</div>
              </div>

              <div className="absolute inset-0 pointer-events-none">
                {computed.map((segment) => {
                  const labelX = center + Math.cos(segment.angleRad) * labelDistance
                  const labelY = center + Math.sin(segment.angleRad) * labelDistance
                  const isRight = Math.cos(segment.angleRad) >= 0
                  return (
                    <div
                      key={`label-${segment.label.join("-")}`}
                      className="absolute z-10"
                      style={{
                        left: `${labelX}px`,
                        top: `${labelY}px`,
                        transform: `translate(${isRight ? "0%" : "-100%"}, -50%)`,
                        textAlign: isRight ? "left" : "right",
                        paddingLeft: isRight ? "8px" : "0",
                        paddingRight: isRight ? "0" : "8px",
                      }}
                    >
                      <div className="flex flex-col gap-0.5">
                        {segment.label.map((line) => (
                          <span
                            key={line}
                            className="text-xs text-muted-foreground font-medium whitespace-nowrap leading-none"
                          >
                            {line}
                          </span>
                        ))}
                        <span
                          className="text-sm font-bold text-foreground mt-1"
                          style={{ color: segment.color }}
                        >
                          {segment.value}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}
