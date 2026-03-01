"use client"

/** Security-first score scale: 0-30 Red, 31-60 Orange, 61-80 Yellow, 81-100 Green */
const getScoreColor = (s: number) => {
  if (s <= 30) return "var(--destructive)" // Red
  if (s <= 60) return "#f97316" // Orange
  if (s <= 80) return "#eab308" // Yellow
  return "#22c55e" // Green
}

const getScoreLabel = (s: number) => {
  if (s <= 30) return "Critical Risk"
  if (s <= 60) return "High Risk"
  if (s <= 80) return "Moderate Security"
  return "Strong Security"
}

const getScoreBadgeClass = (s: number) => {
  if (s <= 30) return "bg-destructive/10 border-destructive/20 text-destructive"
  if (s <= 60) return "bg-orange-500/10 border-orange-500/20 text-orange-500"
  if (s <= 80) return "bg-yellow-500/10 border-yellow-500/20 text-yellow-500"
  return "bg-green-500/10 border-green-500/20 text-green-500"
}

export interface RiskDNAChartProps {
  /** Critical issue count; shown when > 0 */
  criticalCount?: number
  /** High issue count; shown when criticalCount is 0 */
  highCount?: number
  /** Posture score 0–100 (used only for ring color when showing counts) */
  score?: number
  /** Highest severity present (used for label when showing high count) */
  highestSeverity?: string | null
}

/** Show critical count if > 0, else high count. Label and color match the shown severity. */
function getDisplayCountAndLabel(
  criticalCount: number,
  highCount: number,
  score: number,
  highestSeverity: string | null | undefined
): { displayCount: number; label: string; color: string; badgeClass: string } {
  if (criticalCount > 0) {
    return {
      displayCount: criticalCount,
      label: "Critical Risk",
      color: "var(--destructive)",
      badgeClass: "bg-destructive/10 border-destructive/20 text-destructive",
    }
  }
  return {
    displayCount: highCount,
    label: highCount > 0 ? "High Risk" : "High",
    color: highCount > 0 ? "#f97316" : getScoreColor(score),
    badgeClass: highCount > 0 ? "bg-orange-500/10 border-orange-500/20 text-orange-500" : getScoreBadgeClass(score),
  }
}

export function RiskDNAChart({
  criticalCount = 0,
  highCount = 0,
  score = 100,
  highestSeverity = null,
}: RiskDNAChartProps) {
  const { displayCount, label, color, badgeClass } = getDisplayCountAndLabel(
    criticalCount,
    highCount,
    score,
    highestSeverity
  )

  return (
    <div className="dashboard-card flex flex-col items-center justify-center min-h-[400px] w-full max-w-[340px] mx-auto">
      <div className="relative flex items-center justify-center w-[280px] h-[280px] sm:w-[300px] sm:h-[300px]">
        <div className="absolute inset-0 flex flex-col items-center justify-center z-10">
          <span className="text-5xl sm:text-6xl md:text-7xl font-semibold tracking-tight tabular-nums text-foreground">
            {displayCount}
          </span>
          <span className={`mt-2 inline-block rounded-full border px-2.5 py-1 text-xs font-medium ${badgeClass}`}>
            {label}
          </span>
          <span className="text-[10px] text-muted-foreground mt-1.5 uppercase tracking-wider">
            {criticalCount > 0 ? "Critical" : "High"}
          </span>
        </div>

        <div
          className="absolute inset-0 w-full h-full animate-spin"
          style={{ animationDuration: "8s" }}
        >
          <svg className="w-full h-full" viewBox="0 0 300 300" aria-hidden>
            <circle cx="150" cy="150" r="140" fill="none" stroke="currentColor" strokeOpacity={0.08} strokeWidth="1" className="text-muted-foreground" />
            <defs>
              <linearGradient id="risk-profile-security-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={color} stopOpacity="0" />
                <stop offset="50%" stopColor={color} />
                <stop offset="100%" stopColor={color} />
              </linearGradient>
            </defs>
            <path
              d="M 150 10 A 140 140 0 0 1 290 150"
              fill="none"
              stroke="url(#risk-profile-security-gradient)"
              strokeWidth="4"
              strokeLinecap="round"
              style={{ filter: `drop-shadow(0 0 8px ${color})` }}
            />
          </svg>
        </div>

        <div
          className="absolute inset-0 blur-3xl rounded-full pointer-events-none opacity-15"
          style={{ backgroundColor: color }}
        />
      </div>
    </div>
  )
}
