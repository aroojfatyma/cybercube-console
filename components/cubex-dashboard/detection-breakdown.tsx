"use client"

import { useState, type ComponentProps } from "react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { PieChart, Pie, Cell, Sector, ResponsiveContainer, Tooltip } from "recharts"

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

type DetectionPieItem = {
  name: "CyberCube" | "Member Submitted"
  value: number
  percent: number
  color: string
}

type SectorShapeProps = ComponentProps<typeof Sector>

function DetectionBreakdownTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: Array<{ payload?: DetectionPieItem }>
}) {
  if (!active || !payload?.length) return null
  const item = payload[0]?.payload
  if (!item) return null

  return (
    <div className="rounded-2xl border border-border/70 bg-background/95 px-4 py-3 shadow-xl backdrop-blur">
      <div className="text-sm font-semibold text-foreground">{item.name}</div>
      <div className="mt-1 text-2xl font-semibold leading-none" style={{ color: item.color }}>
        {item.value.toLocaleString()}
      </div>
      <div className="mt-1 text-xs text-muted-foreground">
        incidents · {item.percent}%
      </div>
    </div>
  )
}

export function DetectionBreakdown({ data = null }: DetectionBreakdownProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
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
  const totalDetections = hasData ? data.totalDetections ?? 0 : 0
  const pieData: DetectionPieItem[] = hasData
    ? [
        {
          name: "Member Submitted",
          value: memberCount,
          percent: memberValue,
          color: "#ef3a5f",
        },
        {
          name: "CyberCube",
          value: cybercubeCount,
          percent: cybercubeValue,
          color: "#7C5BC8",
        },
      ]
    : []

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
            <div className="h-[180px] w-[180px] drop-shadow-[0_20px_40px_rgba(124,91,200,0.2)] sm:h-[208px] sm:w-[208px]">
              {hasData ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={54}
                      outerRadius={72}
                      paddingAngle={2}
                      dataKey="value"
                      stroke="none"
                      startAngle={90}
                      endAngle={-270}
                      activeIndex={activeIndex ?? undefined}
                      onMouseEnter={(_, index) => setActiveIndex(index)}
                      onMouseLeave={() => setActiveIndex(null)}
                      activeShape={(props: SectorShapeProps) => (
                        <Sector
                          {...props}
                          outerRadius={(typeof props.outerRadius === "number" ? props.outerRadius : 72) + 6}
                          strokeWidth={0}
                        />
                      )}
                    >
                      {pieData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} stroke="none" />
                      ))}
                    </Pie>
                    <Tooltip
                      content={<DetectionBreakdownTooltip />}
                      offset={30}
                      contentStyle={{
                        background: "transparent",
                        border: "none",
                        padding: 0,
                        boxShadow: "none",
                      }}
                      wrapperStyle={{ outline: "none", zIndex: 20 }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <svg width="100%" height="100%" viewBox="0 0 220 220">
                  <circle
                    cx="110"
                    cy="110"
                    r="63"
                    fill="none"
                    stroke="rgba(125, 95, 168, 0.35)"
                    strokeWidth="18"
                  />
                </svg>
              )}
            </div>

            <div
              className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center transition-opacity duration-150 ${
                activeIndex !== null ? "opacity-5" : "opacity-100"
              }`}
            >
              {hasData ? (
                <>
                  <div className="text-3xl font-semibold leading-none text-foreground sm:text-4xl">
                    {totalDetections.toLocaleString()}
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

          <div className="mt-4 flex items-center justify-center gap-6 text-sm text-muted-foreground">
            <div className="flex items-center justify-center gap-2 whitespace-nowrap">
                <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: "rgba(124, 91, 200, 0.8)" }} />
                <span>CyberCube</span>
            </div>
            <div className="flex items-center justify-center gap-2 whitespace-nowrap">
              <span className="h-3.5 w-3.5 rounded-full bg-[#ef3a5f]/80" />
              <span>Member Submitted</span>
            </div>
          </div>
        </div>
      </div>
    </Card>
  )
}
