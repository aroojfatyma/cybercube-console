'use client'

interface ComplianceSecurityGaugeProps {
  score: number
  className?: string
  /** When true, arc only — use for layouts that show the value beside the gauge. */
  hideCenterValue?: boolean
}

export function ComplianceSecurityGauge({ score, className, hideCenterValue }: ComplianceSecurityGaugeProps) {
  const radius = 80
  const stroke = 12
  const center = 100
  const startAngle = 150
  const endAngle = 390

  const polarToCartesian = (cx: number, cy: number, r: number, angleInDegrees: number) => {
    const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180
    return {
      x: cx + r * Math.cos(angleInRadians),
      y: cy + r * Math.sin(angleInRadians),
    }
  }

  const describeArc = (x: number, y: number, r: number, start: number, end: number) => {
    const startPt = polarToCartesian(x, y, r, end)
    const endPt = polarToCartesian(x, y, r, start)
    const largeArcFlag = end - start <= 180 ? '0' : '1'
    return ['M', startPt.x, startPt.y, 'A', r, r, 0, largeArcFlag, 0, endPt.x, endPt.y].join(' ')
  }

  const valueAngle = startAngle + (score / 100) * (endAngle - startAngle)
  const ticks = []
  for (let i = 0; i <= 40; i++) {
    const angle = startAngle + (i * (endAngle - startAngle)) / 40
    const isMajor = i % 5 === 0
    const length = isMajor ? 10 : 5
    const inner = polarToCartesian(center, center, radius - stroke - 5, angle)
    const outer = polarToCartesian(center, center, radius - stroke - 5 - length, angle)
    ticks.push({ inner, outer, isMajor })
  }

  return (
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 200 200"
      className={className}
      style={{ overflow: 'visible' }}
    >
      <defs>
        <linearGradient id="compliance-gauge-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="var(--chart-4, #f59e0b)" />
          <stop offset="50%" stopColor="var(--destructive)" />
          <stop offset="100%" stopColor="var(--destructive)" />
        </linearGradient>
        <filter id="compliance-gauge-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" result="coloredBlur" />
          <feMerge>
            <feMergeNode in="coloredBlur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <path
        d={describeArc(center, center, radius, startAngle, endAngle)}
        fill="none"
        stroke="currentColor"
        strokeOpacity={0.1}
        strokeWidth={stroke}
        strokeLinecap="round"
      />
      {ticks.map((t, i) => (
        <line
          key={i}
          x1={t.inner.x}
          y1={t.inner.y}
          x2={t.outer.x}
          y2={t.outer.y}
          stroke="currentColor"
          strokeOpacity={t.isMajor ? 0.4 : 0.15}
          strokeWidth={t.isMajor ? 2 : 1}
        />
      ))}
      <path
        d={describeArc(center, center, radius, startAngle, valueAngle)}
        fill="none"
        stroke="url(#compliance-gauge-gradient)"
        strokeWidth={stroke}
        strokeLinecap="round"
        style={{ filter: 'url(#compliance-gauge-glow)' }}
      />
      {!hideCenterValue && (
        <text
          x={center}
          y={center + 10}
          textAnchor="middle"
          fill="currentColor"
          fontSize="56"
          fontWeight="bold"
          className="text-foreground"
        >
          {score}
        </text>
      )}
    </svg>
  )
}
