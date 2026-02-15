'use client'

import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceArea,
  Cell,
} from 'recharts'

// Explicit hex colors so Recharts SVG renders correctly (CSS vars often don't resolve in SVG)
const COLORS = {
  low: '#22c55e',      // green
  medium: '#f59e0b',   // amber
  high: '#ef4444',     // red
  lowBg: 'rgba(34, 197, 94, 0.15)',
  mediumBg: 'rgba(245, 158, 11, 0.15)',
  highBg: 'rgba(239, 68, 68, 0.15)',
  axis: '#94a3b8',
  grid: 'rgba(148, 163, 184, 0.15)',
  border: 'rgba(148, 163, 184, 0.3)',
}

export interface VendorHeatmapItem {
  id: number
  name: string
  impact: number
  likelihood: number
}

interface ComplianceVendorRiskHeatmapProps {
  data: VendorHeatmapItem[]
  onVendorSelect?: (id: number) => void
  loading?: boolean
}

function HeatmapTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: VendorHeatmapItem }> }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 shadow-lg min-w-[140px]">
      <p className="font-semibold text-foreground text-sm">{d.name}</p>
      <div className="mt-1 flex gap-2 text-xs text-muted-foreground">
        <span>
          Impact: <strong className="text-foreground">{d.impact}</strong>
        </span>
        <span>
          Likelihood: <strong className="text-foreground">{d.likelihood}</strong>
        </span>
      </div>
    </div>
  )
}

export function ComplianceVendorRiskHeatmap({ data, onVendorSelect, loading }: ComplianceVendorRiskHeatmapProps) {
  if (loading) {
    return (
      <div className="h-[400px] w-full animate-pulse rounded-lg bg-muted/30" />
    )
  }

  const getFill = (impact: number, likelihood: number) => {
    const risk = impact * likelihood
    if (risk > 50) return COLORS.high
    if (risk > 20) return COLORS.medium
    return COLORS.low
  }

  return (
    <ResponsiveContainer width="100%" height={400}>
      <ScatterChart margin={{ top: 20, right: 40, bottom: 20, left: 10 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} />
        <XAxis
          type="number"
          dataKey="impact"
          name="Impact"
          domain={[0, 10]}
          tick={{ fill: COLORS.axis, fontSize: 12 }}
          tickLine={false}
          axisLine={false}
          label={{ value: 'Impact', position: 'bottom', fill: COLORS.axis }}
        />
        <YAxis
          type="number"
          dataKey="likelihood"
          name="Likelihood"
          domain={[0, 10]}
          tick={{ fill: COLORS.axis, fontSize: 12 }}
          tickLine={false}
          axisLine={false}
          label={{ value: 'Likelihood', angle: -90, position: 'insideLeft', fill: COLORS.axis }}
        />
        <ReferenceArea y1={0} y2={4} fill={COLORS.lowBg} stroke="none" />
        <ReferenceArea y1={4} y2={7} fill={COLORS.mediumBg} stroke="none" />
        <ReferenceArea y1={7} y2={10} fill={COLORS.highBg} stroke="none" />
        <Tooltip content={<HeatmapTooltip />} cursor={{ strokeDasharray: '3 3', stroke: COLORS.border }} />
        <Scatter
          name="Vendors"
          data={data}
          onClick={(node) => onVendorSelect?.(node.id)}
          shape={(props: { cx: number; cy: number; fill: string }) => (
            <circle
              cx={props.cx}
              cy={props.cy}
              r={14}
              fill={props.fill}
              stroke={COLORS.border}
              strokeWidth={2}
              className="cursor-pointer drop-shadow-sm"
            />
          )}
        >
          {data.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={getFill(entry.impact, entry.likelihood)} />
          ))}
        </Scatter>
      </ScatterChart>
    </ResponsiveContainer>
  )
}
