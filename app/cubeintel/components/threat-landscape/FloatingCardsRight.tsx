"use client"

import type { ComponentProps } from "react"
import { useEffect, useRef } from "react"
import { format } from "date-fns"
import {
  PieChart,
  Pie,
  Cell,
  Sector,
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  Customized,
  useChartHeight,
  useChartWidth,
} from "recharts"

const PIE_COLORS = ["#362766", "#7d5fa8", "#160f39", "#ef3a5f", "#7c5bc8"]
type SectorShapeProps = ComponentProps<typeof Sector>

/** Draws the x-axis line just above the month labels */
function BottomAxisLine() {
  const width = useChartWidth()
  const height = useChartHeight()
  if (width == null || height == null) return null
  const y = height - 32
  return (
    <line
      x1={0}
      y1={y}
      x2={width}
      y2={y}
      stroke="var(--tl-border)"
      strokeWidth={1}
    />
  )
}

/** Tooltip styled like the map tooltip (readable on dark background) */
function AttackTypeTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: Array<{ name?: string; value?: number; payload?: { name?: string; value?: number } }>
}) {
  if (!active || !payload?.length) return null
  const item = payload[0]
  const name = item?.name ?? item?.payload?.name ?? ""
  const value = item?.value ?? item?.payload?.value ?? 0
  return (
    <div className="map-tooltip-content attack-type-tooltip">
      <div className="tooltip-country">{name}</div>
      <div className="tooltip-count">{Number(value).toLocaleString()}</div>
      <div className="tooltip-label">claims</div>
    </div>
  )
}

/** Smaller tooltip for Attacks Over Time chart (count on one line) */
function AttacksOverTimeTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: Array<{ payload?: { y?: number } }>
}) {
  if (!active || !payload?.length) return null
  const count = payload[0]?.payload?.y ?? 0
  return (
    <div className="map-tooltip-content attacks-over-time-tooltip">
      <span className="tooltip-count">{Number(count).toLocaleString()}</span>
      <span className="tooltip-label"> attacks</span>
    </div>
  )
}

function RansomwareGroup({ name, width, count }: { name: string; width: string; count: number }) {
  const barRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (barRef.current) {
      barRef.current.style.width = "0%"
      const t = setTimeout(() => {
        if (barRef.current) barRef.current.style.width = width
      }, 100)
      return () => clearTimeout(t)
    }
  }, [width])

  return (
    <div className="group-item">
      <span className="name">{name}</span>
      <div className="activity-bar">
        <div ref={barRef} style={{ width }} />
      </div>
      <span className="group-count">{count > 0 ? count.toLocaleString() : "—"}</span>
    </div>
  )
}

export default function FloatingCardsRight({
  attackTypeDistribution,
  topRansomwareGroups,
  attacksOverTime,
  loading,
}: {
  attackTypeDistribution?: Array<{ category: string; count: number }>
  topRansomwareGroups?: Array<{ name: string; count: number }>
  attacksOverTime?: Array<{ period: string; count: number }>
  loading?: boolean
}) {
  const pieData = (attackTypeDistribution?.length
    ? attackTypeDistribution.slice(0, 5)
    : []
  ).map((d, i) => ({
    name: d.category,
    value: d.count,
    color: PIE_COLORS[i] ?? PIE_COLORS[0],
  }))

  const maxRansomware = topRansomwareGroups?.length
    ? Math.max(1, ...topRansomwareGroups.slice(0, 5).map((r) => r.count))
    : 1
  const ransomware = (topRansomwareGroups?.length ? topRansomwareGroups.slice(0, 5) : []).map((r) => ({
    ...r,
    width: `${Math.round((r.count / maxRansomware) * 100)}%`,
  }))

  const sparkData = (attacksOverTime?.length
    ? attacksOverTime.map((p, i) => ({ x: i, y: p.count, period: p.period }))
    : []
  )
  const maxY = sparkData.length ? Math.max(...sparkData.map((d) => d.y), 1) : 100

  function formatPeriodLabel(period: string | undefined): string {
    if (!period) return ""
    try {
      const d = typeof period === "string" ? new Date(period) : period
      if (Number.isNaN(d.getTime())) return String(period)
      return format(d, "MMM d")
    } catch {
      return String(period)
    }
  }

  return (
    <div className="floating-cards right">
      <div className="float-card chart-card">
        <h3><span className="dot pink" />Attack Type Distribution</h3>
        <div className="pie-container">
          {pieData.length > 0 && !loading ? (
            <>
              <ResponsiveContainer width="100%" height={132}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={38}
                    outerRadius={52}
                    paddingAngle={0}
                    dataKey="value"
                    stroke="none"
                    activeShape={(props: SectorShapeProps) => (
                      <Sector
                        {...props}
                        outerRadius={(typeof props.outerRadius === "number" ? props.outerRadius : 52) + 6}
                        strokeWidth={0}
                      />
                    )}
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
                    ))}
                  </Pie>
                  <Tooltip
                    content={<AttackTypeTooltip />}
                    contentStyle={{
                      background: "transparent",
                      border: "none",
                      padding: 0,
                      boxShadow: "none",
                    }}
                    wrapperStyle={{ outline: "none" }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pie-legend">
                {pieData.map((entry, index) => (
                  <div key={entry.name} className="pie-legend-item">
                    <span className="pie-legend-dot" style={{ backgroundColor: entry.color }} />
                    <span className="pie-legend-label">{entry.name}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="text-sm text-muted-foreground">{loading ? "Loading…" : "No data"}</div>
          )}
        </div>
      </div>
      <div className="float-card chart-card">
        <h3><span className="dot orange" />Top Active Ransomware Groups</h3>
        <div className="group-list">
          {ransomware.length > 0 && !loading
            ? ransomware.map((r) => (
                <RansomwareGroup key={r.name} name={r.name} width={r.width} count={r.count} />
              ))
            : [1, 2, 3, 4, 5].map((i) => (
                <RansomwareGroup key={i} name="—" width="0%" count={0} />
              ))}
        </div>
      </div>
      <div className="float-card mini-chart">
        <div className="mini-chart-header">
          <span>Attacks Over Time</span>
        </div>
        <div className="mini-chart-chart">
          {sparkData.length > 0 && !loading ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={sparkData} margin={{ top: 8, right: 6, bottom: 18, left: 6 }}>
                <defs>
                  <linearGradient id="attacksOverTimeAreaGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#7C5BC8" stopOpacity={0.7} />
                    <stop offset="35%" stopColor="#7C5BC8" stopOpacity={0.4} />
                    <stop offset="70%" stopColor="#7C5BC8" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#7C5BC8" stopOpacity={0.04} />
                    <stop offset="100%" stopColor="#7C5BC8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="x"
                  tickFormatter={(_, i) => formatPeriodLabel(sparkData[i]?.period)}
                  tick={{ fontSize: 10, fill: "var(--tl-text-muted)", dy: 14 }}
                  axisLine={false}
                  tickLine={false}
                  interval="preserveStartEnd"
                  height={24}
                />
                <Customized component={BottomAxisLine} />
                <YAxis hide domain={[0, maxY]} />
                <Area
                  type="monotone"
                  dataKey="y"
                  stroke="#7C5BC8"
                  strokeWidth={2}
                  fill="url(#attacksOverTimeAreaGradient)"
                  dot={false}
                  activeDot={{ r: 4, stroke: "#7C5BC8", strokeWidth: 2, fill: "var(--card)" }}
                />
                <Tooltip
                  content={<AttacksOverTimeTooltip />}
                  cursor={false}
                  contentStyle={{
                    background: "transparent",
                    border: "none",
                    padding: 0,
                    boxShadow: "none",
                  }}
                  wrapperStyle={{ outline: "none" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="text-xs text-muted-foreground flex items-center h-full">{loading ? "Loading…" : "No data"}</div>
          )}
        </div>
      </div>
    </div>
  )
}
