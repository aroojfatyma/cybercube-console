'use client'

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'

// Purplish palette so Recharts SVG renders (CSS vars don't resolve in Recharts SVG)
const BAR_COLOR = '#8b5cf6'           // violet-500 – filled bar
const BAR_TRACK = 'rgba(139, 92, 246, 0.18)' // darker purplish track
const AXIS_COLOR = '#94a3b8'

const DEFAULT_CATEGORY_DATA = [
  { name: 'Infrastructure', val: 40 },
  { name: 'Email & Domain', val: 30 },
  { name: 'Web Security', val: 20 },
  { name: 'Vulnerabilities', val: 27 },
  { name: 'Reputation', val: 18 },
].sort((a, b) => a.val - b.val)

function issueCountsToChartData(counts: Record<string, number>): { name: string; val: number }[] {
  return Object.entries(counts)
    .map(([name, val]) => ({ name, val: Number(val) || 0 }))
    .filter((d) => d.val > 0)
    .sort((a, b) => a.val - b.val)
}

export function ComplianceRiskCategoryChart(props?: {
  /** When set (e.g. TPRM dashboard issueTypeCounts), replaces demo data. */
  issueTypeCounts?: Record<string, number>
}) {
  const CATEGORY_DATA =
    props?.issueTypeCounts && Object.keys(props.issueTypeCounts).length > 0
      ? issueCountsToChartData(props.issueTypeCounts)
      : DEFAULT_CATEGORY_DATA

  if (CATEGORY_DATA.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">No issue type data for this view.</p>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart
        layout="vertical"
        data={CATEGORY_DATA}
        margin={{ left: 10, right: 10 }}
      >
        <XAxis type="number" hide />
        <YAxis
          dataKey="name"
          type="category"
          width={110}
          tick={{ fill: AXIS_COLOR, fontSize: 11 }}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: '#1e293b',
            color: '#f1f5f9',
            borderRadius: '8px',
            border: '1px solid rgba(148, 163, 184, 0.3)',
          }}
          cursor={{ fill: 'rgba(148, 163, 184, 0.1)' }}
        />
        <Bar dataKey="val" radius={[0, 4, 4, 0]} barSize={12} background={{ fill: BAR_TRACK }}>
          {CATEGORY_DATA.map((_, i) => (
            <Cell key={i} fill={BAR_COLOR} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
