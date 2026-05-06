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
  /** TPRM `overallSecurityScore` (0–100), rounded. `null` when unavailable — same semantics as TPRM portfolio card. */
  score?: number | null
  /** When 0, display reflects highest severity (e.g. High) instead of Critical */
  criticalCount?: number
  /** Highest severity present (e.g. "High", "Medium"). Used when criticalCount is 0. */
  highestSeverity?: string | null
}

/** When critical is 0, show score and label for the actual highest severity (e.g. High Risk). */
function getDisplayScoreAndLabel(
  score: number,
  criticalCount: number,
  highestSeverity: string | null | undefined
): { displayScore: number; label: string } {
  if (criticalCount > 0 || !highestSeverity) {
    return { displayScore: score, label: getScoreLabel(score) }
  }
  const h = highestSeverity.toLowerCase()
  if (h === "high") return { displayScore: 45, label: "High Risk" }
  if (h === "medium") return { displayScore: 70, label: "Moderate Security" }
  if (h === "low" || h === "info") return { displayScore: 85, label: "Strong Security" }
  return { displayScore: score, label: getScoreLabel(score) }
}

export function RiskDNAChart({
  score,
  criticalCount = 0,
  highestSeverity = null,
}: RiskDNAChartProps) {
  if (score == null || !Number.isFinite(score)) {
    return (
      <div className="dashboard-card mx-auto flex min-h-[400px] w-full max-w-[340px] flex-col items-center justify-center">
        <div className="relative flex h-[280px] w-[280px] items-center justify-center sm:h-[300px] sm:w-[300px]">
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center">
            <div className="flex h-[min(220px,72%)] w-[min(220px,72%)] max-w-[220px] items-center justify-center rounded-full border-2 border-dashed border-border/80 bg-muted/25 text-lg font-semibold text-muted-foreground sm:text-xl">
              N/A
            </div>
            <span className="mt-4 text-[10px] uppercase tracking-wider text-muted-foreground">Posture</span>
          </div>
        </div>
      </div>
    )
  }

  const { displayScore, label } = getDisplayScoreAndLabel(
    score,
    criticalCount,
    highestSeverity
  )
  const color = getScoreColor(displayScore)
  const badgeClass = getScoreBadgeClass(displayScore)

  return (
    <div className="dashboard-card flex flex-col items-center justify-center min-h-[400px] w-full max-w-[340px] mx-auto">
      <div className="relative flex items-center justify-center w-[280px] h-[280px] sm:w-[300px] sm:h-[300px]">
        <div className="absolute inset-0 flex flex-col items-center justify-center z-10">
          <span className="text-5xl sm:text-6xl md:text-7xl font-semibold tracking-tight tabular-nums text-foreground">
            {displayScore}
          </span>
          <span className={`mt-2 inline-block rounded-full border px-2.5 py-1 text-xs font-medium ${badgeClass}`}>
            {label}
          </span>
          <span className="text-[10px] text-muted-foreground mt-1.5 uppercase tracking-wider">Posture</span>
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
