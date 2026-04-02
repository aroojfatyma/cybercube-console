"use client"

import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

export type DetectionBreakdownData = {
  cybercubeCount?: number
  memberCount?: number
  cybercubePercent?: number
  memberPercent?: number
  totalDetections?: number
}

type DetectionBreakdownProps = {
  /** When provided, uses live data; otherwise shows placeholder (no mock numbers) */
  data?: DetectionBreakdownData | null
}

export function DetectionBreakdown({ data = null }: DetectionBreakdownProps) {
  const hasData =
    data != null &&
    typeof data.cybercubeCount === "number" &&
    typeof data.memberCount === "number" &&
    typeof data.totalDetections === "number" &&
    typeof data.cybercubePercent === "number" &&
    typeof data.memberPercent === "number"
  const cybercubeValue = hasData ? data.cybercubePercent ?? 0 : 0
  const memberValue = hasData ? data.memberPercent ?? 0 : 0
  const cybercubeCount = hasData ? data.cybercubeCount ?? 0 : 0
  const memberCount = hasData ? data.memberCount ?? 0 : 0

  const gapPercent = 2
  const radius = 74
  const strokeWidth = 18
  const circumference = 2 * Math.PI * radius
  const cyberArc = hasData ? Math.max(cybercubeValue - gapPercent / 2, 0) : 0
  const memberArc = hasData ? Math.max(memberValue - gapPercent / 2, 0) : 0
  const cyberLength = (cyberArc / 100) * circumference
  const memberLength = (memberArc / 100) * circumference
  const gapLength = (gapPercent / 100) * circumference
  const cyberOffset = -((memberArc / 100) * circumference + gapLength)

  return (
    <Card className="glass-card p-5 relative overflow-hidden h-full w-full min-h-0 flex flex-col">
      <div className="absolute -left-12 -top-12 w-44 h-44 rounded-full blur-[70px]" style={{ backgroundColor: "rgba(124, 91, 200, 0.12)" }} />
      <div className="absolute -right-12 top-6 w-40 h-40 rounded-full blur-[80px]" style={{ backgroundColor: "rgba(125, 95, 168, 0.12)" }} />

      <div className="relative flex flex-1 flex-col">
        <div className="flex items-center justify-between gap-2 flex-shrink-0">
          <h3 className="text-lg font-semibold">Detection Breakdown</h3>
          {!hasData && (
            <Badge variant="secondary" className="shrink-0 text-xs font-medium text-muted-foreground">
              Coming soon
            </Badge>
          )}
        </div>

        <div className="mx-auto mt-4 flex w-full max-w-[320px] flex-col items-center">
          <div className="relative">
            <svg width="208" height="208" viewBox="0 0 220 220" className="drop-shadow-[0_20px_40px_rgba(124,91,200,0.2)]">
              <defs>
                <linearGradient id="cybercube-gradient-dash" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#7C5BC8" />
                  <stop offset="100%" stopColor="#7d5fa8" />
                </linearGradient>
                <linearGradient id="member-gradient-dash" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#ef3a5f" />
                  <stop offset="100%" stopColor="#ef3a5f" />
                </linearGradient>
              </defs>
              <circle
                cx="110"
                cy="110"
                r={radius}
                fill="none"
                stroke="rgba(125, 95, 168, 0.35)"
                strokeWidth={strokeWidth}
              />
              <circle
                cx="110"
                cy="110"
                r={radius}
                fill="none"
                stroke="url(#member-gradient-dash)"
                strokeWidth={strokeWidth}
                strokeDasharray={`${memberLength} ${circumference - memberLength}`}
                strokeDashoffset="0"
                strokeLinecap="round"
                transform="rotate(-90 110 110)"
              />
              <circle
                cx="110"
                cy="110"
                r={radius}
                fill="none"
                stroke="url(#cybercube-gradient-dash)"
                strokeWidth={strokeWidth}
                strokeDasharray={`${cyberLength} ${circumference - cyberLength}`}
                strokeDashoffset={cyberOffset}
                strokeLinecap="round"
                transform="rotate(-90 110 110)"
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              {hasData ? (
                <>
                  <div className="text-4xl font-semibold leading-none text-foreground">
                    {data?.totalDetections?.toLocaleString() ?? "0"}
                  </div>
                  <div className="mt-2 text-xs font-medium text-muted-foreground">
                    Total incidents
                  </div>
                </>
              ) : (
                <>
                  <div className="text-xl font-medium text-muted-foreground">No data yet</div>
                  <div className="text-xs text-muted-foreground/80 mt-1">Live breakdown coming soon</div>
                </>
              )}
            </div>
          </div>

          <div className="mt-4 grid w-full grid-cols-2 gap-x-8">
            <div className="flex flex-col items-center text-center">
              {hasData && (
                <div className="flex items-baseline justify-center gap-1.5">
                  <span className="text-xl font-semibold text-foreground">{cybercubeCount}</span>
                  <span className="text-xs text-muted-foreground">incidents</span>
                  <span className="text-xs font-medium" style={{ color: "rgba(124, 91, 200, 0.85)" }}>
                    {cybercubeValue}%
                  </span>
                </div>
              )}
              <div className="mt-1 flex items-center justify-center gap-2 text-sm text-muted-foreground whitespace-nowrap">
                <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: "rgba(124, 91, 200, 0.8)" }} />
                <span>CyberCube</span>
              </div>
            </div>

            <div className="flex flex-col items-center text-center">
              {hasData && (
                <div className="flex items-baseline justify-center gap-1.5">
                  <span className="text-xl font-semibold text-foreground">{memberCount}</span>
                  <span className="text-xs text-muted-foreground">incidents</span>
                  <span className="text-xs font-medium text-[#ef3a5f]">{memberValue}%</span>
                </div>
              )}
              <div className="mt-1 flex items-center justify-center gap-2 text-sm text-muted-foreground whitespace-nowrap">
                <span className="h-3.5 w-3.5 rounded-full bg-[#ef3a5f]/80" />
                <span>Member Submitted</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Card>
  )
}
