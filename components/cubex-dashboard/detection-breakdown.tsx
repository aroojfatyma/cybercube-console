"use client"

import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

export type DetectionBreakdownData = {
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
    typeof data.totalDetections === "number" &&
    typeof data.cybercubePercent === "number" &&
    typeof data.memberPercent === "number"
  const cybercubeValue = hasData ? data!.cybercubePercent! : 0
  const memberValue = hasData ? data!.memberPercent! : 0
  const totalDetections = hasData ? data!.totalDetections! : 0

  const gapPercent = 2
  const radius = 74
  const strokeWidth = 18
  const circumference = 2 * Math.PI * radius
  const cyberArc = hasData ? cybercubeValue - gapPercent / 2 : 0
  const memberArc = hasData ? memberValue - gapPercent / 2 : 0
  const cyberLength = (cyberArc / 100) * circumference
  const memberLength = (memberArc / 100) * circumference
  const gapLength = (gapPercent / 100) * circumference
  const memberOffset = -((cyberArc / 100) * circumference + gapLength)

  return (
    <Card className="glass-card p-5 relative overflow-hidden h-full w-full min-h-0 flex flex-col">
      <div className="absolute -left-12 -top-12 w-44 h-44 rounded-full blur-[70px]" style={{ backgroundColor: "rgba(124, 91, 200, 0.12)" }} />
      <div className="absolute -right-12 top-6 w-40 h-40 rounded-full blur-[80px]" style={{ backgroundColor: "rgba(125, 95, 168, 0.12)" }} />

      <div className="relative flex-1 min-h-0 flex flex-col">
        <div className="flex items-center justify-between gap-2 flex-shrink-0">
          <h3 className="text-lg font-semibold">Detection Breakdown</h3>
          {!hasData && (
            <Badge variant="secondary" className="shrink-0 text-xs font-medium text-muted-foreground">
              Coming soon
            </Badge>
          )}
        </div>

        <div className="relative mt-6 flex items-center justify-center">
          {hasData && (
            <>
              <div className="absolute left-2 top-1/2 -translate-y-1/2 z-10">
                <div
                  className="px-3 py-1 rounded-full bg-white/80 dark:bg-white/10 text-sm font-semibold"
                  style={{ color: "#7C5BC8", boxShadow: "0 8px 20px rgba(124, 91, 200, 0.25)" }}
                >
                  {cybercubeValue}%
                </div>
              </div>
              <div className="absolute right-2 top-1/2 -translate-y-1/2 z-10">
                <div className="px-3 py-1 rounded-full bg-white/80 dark:bg-white/10 text-[#ef3a5f] text-sm font-semibold shadow-[0_8px_20px_rgba(239,58,95,0.25)]">
                  {memberValue}%
                </div>
              </div>
            </>
          )}

          <div className="relative">
            <svg width="220" height="220" viewBox="0 0 220 220" className="drop-shadow-[0_20px_40px_rgba(124,91,200,0.2)]">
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
                stroke="url(#cybercube-gradient-dash)"
                strokeWidth={strokeWidth}
                strokeDasharray={`${cyberLength} ${circumference - cyberLength}`}
                strokeDashoffset="0"
                strokeLinecap="round"
                transform="rotate(-90 110 110)"
              />
              <circle
                cx="110"
                cy="110"
                r={radius}
                fill="none"
                stroke="url(#member-gradient-dash)"
                strokeWidth={strokeWidth}
                strokeDasharray={`${memberLength} ${circumference - memberLength}`}
                strokeDashoffset={memberOffset}
                strokeLinecap="round"
                transform="rotate(-90 110 110)"
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              {hasData ? (
                <>
                  <div className="text-3xl font-semibold text-foreground">
                    {totalDetections.toLocaleString()}
                  </div>
                  <div className="text-sm text-muted-foreground">Total Detections</div>
                  <div className="text-xs text-muted-foreground">Last 30 days</div>
                </>
              ) : (
                <>
                  <div className="text-xl font-medium text-muted-foreground">No data yet</div>
                  <div className="text-xs text-muted-foreground/80 mt-1">Live breakdown coming soon</div>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-center gap-6 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: "rgba(124, 91, 200, 0.8)" }} />
            CyberCube
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-[#ef3a5f]/80" />
            Member
          </div>
        </div>
      </div>
    </Card>
  )
}
