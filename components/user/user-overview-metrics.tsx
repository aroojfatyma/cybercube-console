"use client"

import { useMemo } from "react"
import { ShieldCheck, UserCircle, Users } from "lucide-react"
import {
  OrganizationOverviewMetricCard,
  ORG_METRIC_CHART_EMERALD,
  ORG_METRIC_CHART_PRIMARY,
  buildMetricSparkline,
} from "@/components/organization/organization-overview-metric-card"
import {
  computeUserOverviewStats,
  type UserOverviewStatsInput,
} from "@/lib/user-overview-stats"

const metricIconClass =
  "h-3.5 w-3.5 sm:h-4 sm:w-4 md:h-5 md:w-5 lg:h-6 lg:w-6"

const ICON_PRIMARY = "bg-primary/20 text-primary"
const ICON_EMERALD = "bg-emerald-500/20 text-emerald-400"
const ICON_SLATE = "bg-muted/80 text-muted-foreground"

type UserOverviewMetricsProps = {
  users: UserOverviewStatsInput[]
  isLoading?: boolean
}

function MetricsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-1.5 sm:gap-2 lg:grid-cols-4 lg:gap-3">
      {Array.from({ length: 4 }, (_, index) => (
        <div
          key={`user-metric-skeleton-${index}`}
          className="h-12 animate-pulse rounded-md border border-border bg-muted/30 sm:h-14 md:h-16 lg:h-[5.25rem] lg:rounded-lg"
        />
      ))}
    </div>
  )
}

export function UserOverviewMetrics({ users, isLoading = false }: UserOverviewMetricsProps) {
  const stats = useMemo(() => computeUserOverviewStats(users), [users])

  if (isLoading) {
    return <MetricsSkeleton />
  }

  return (
    <div className="grid grid-cols-2 gap-1.5 sm:gap-2 lg:grid-cols-4 lg:gap-3">
      <OrganizationOverviewMetricCard
        title="Total Users"
        value={stats.totalUsers}
        subtitle="Across all organizations"
        icon={<Users className={metricIconClass} strokeWidth={1.75} />}
        iconClassName={ICON_PRIMARY}
      />
      <OrganizationOverviewMetricCard
        title="Internal Users"
        value={stats.internalUsers}
        subtitle="Global and MFA-enforced"
        icon={<ShieldCheck className={metricIconClass} strokeWidth={1.75} />}
        iconClassName={ICON_EMERALD}
        strokeColor={ORG_METRIC_CHART_EMERALD}
        showSparkline={true}
        sparklineFrom="2xl"
        fillOpacity={0.55}
      />
      <OrganizationOverviewMetricCard
        title="Client Users"
        value={stats.clientUsers}
        subtitle="External client access"
        icon={<UserCircle className={metricIconClass} strokeWidth={1.75} />}
        iconClassName={ICON_SLATE}
      />
      <OrganizationOverviewMetricCard
        title="MFA Enforced"
        value={`${stats.mfaEnforcedPercent}%`}
        subtitle="Users with MFA enabled"
        icon={<ShieldCheck className={metricIconClass} strokeWidth={1.75} />}
        iconClassName={ICON_PRIMARY}
        showSparkline={true}
        sparklineFrom="2xl"
        strokeColor={ORG_METRIC_CHART_PRIMARY}
        sparklineData={buildMetricSparkline(stats.mfaEnforcedPercent)}
        fillOpacity={0.55}
      />
    </div>
  )
}
