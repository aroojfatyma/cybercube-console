/** Band label + styles for a 0–100 security score (portfolio + vendor detail). */
export function securityScoreBand(score: number): {
  label: string
  meterClass: string
  badgeClass: string
} {
  if (score >= 80) {
    return {
      label: 'Strong',
      meterClass: 'from-emerald-500 via-emerald-400 to-teal-600',
      badgeClass: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
    }
  }
  if (score >= 60) {
    return {
      label: 'Moderate',
      meterClass: 'from-amber-400 via-amber-500 to-orange-500',
      badgeClass: 'border-amber-500/35 bg-amber-500/10 text-amber-900 dark:text-amber-300',
    }
  }
  if (score >= 40) {
    return {
      label: 'Weak',
      meterClass: 'from-orange-500 to-red-600',
      badgeClass: 'border-orange-500/35 bg-orange-500/10 text-orange-800 dark:text-orange-300',
    }
  }
  return {
    label: 'Critical',
    meterClass: 'from-red-600 to-destructive',
    badgeClass: 'border-destructive/40 bg-destructive/10 text-destructive',
  }
}

export function tprmRiskTierBadgeClass(tier: string): string {
  switch (tier) {
    case 'Low':
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-400'
    case 'Medium':
      return 'border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-300'
    case 'High':
      return 'border-destructive/30 bg-destructive/10 text-destructive'
    case 'Critical':
      return 'border-destructive/40 bg-destructive/15 text-destructive'
    default:
      return 'border-border bg-muted/50 text-muted-foreground'
  }
}
