'use client'

import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts'

// Explicit hex colors so Recharts donut segments and legend render (CSS vars don't resolve in SVG)
const TIER_DATA = [
  { name: 'High', value: 3, fill: '#ef4444' },
  { name: 'Medium', value: 15, fill: '#f59e0b' },
  { name: 'Low', value: 24, fill: '#22c55e' },
]

export function ComplianceRiskTierPie() {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <PieChart>
        <Pie
          data={TIER_DATA}
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={80}
          paddingAngle={5}
          dataKey="value"
          stroke="none"
        >
          {TIER_DATA.map((entry, index) => (
            <Cell key={index} fill={entry.fill} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={{
            backgroundColor: '#1e293b',
            color: '#f1f5f9',
            borderRadius: '8px',
            border: '1px solid rgba(148, 163, 184, 0.3)',
          }}
        />
        <Legend verticalAlign="bottom" height={36} iconType="circle" formatter={(value, entry) => <span style={{ color: '#94a3b8' }}>{value}</span>} />
      </PieChart>
    </ResponsiveContainer>
  )
}
