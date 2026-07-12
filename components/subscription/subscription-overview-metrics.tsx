"use client"

import { CalendarDays, CreditCard, FileText, ShieldCheck, Users } from "lucide-react"
import {
  OrganizationOverviewMetricCard,
  ORG_METRIC_CHART_PRIMARY,
  buildMetricSparkline,
} from "@/components/organization/organization-overview-metric-card"
import { Skeleton } from "@/components/ui/skeleton"
import { isPlaceholderSubscriptionName } from "@/lib/client-subscription-options"

const ICON_PRIMARY = "bg-primary/20 text-primary"
const ICON_EMERALD = "bg-emerald-500/20 text-emerald-400"
const ICON_SLATE = "bg-muted/80 text-muted-foreground"
const ICON_SKY = "bg-sky-500/20 text-sky-400"
const ICON_AMBER = "bg-amber-500/20 text-amber-400"

const metricIconClass =
  "h-3.5 w-3.5 sm:h-4 sm:w-4 md:h-5 md:w-5 lg:h-6 lg:w-6"

function planStatusIconClass(status?: string): string {
  const normalized = String(status || "").toLowerCase()
  if (normalized === "active") return ICON_EMERALD
  if (normalized === "poc") return ICON_PRIMARY
  if (normalized === "expired" || normalized === "closed" || normalized === "suspended") return ICON_AMBER
  return ICON_SLATE
}

type InternalStats = {
  totalSubscriptions: number
  activeSubscriptions: number
  activePercent: number
  totalSeats: number
  averageCreditsHealth: number
}

type ClientSubscription = {
  id?: string | number
  name?: string
  status?: string
  termEnd?: string
}

export type SubscriptionOverviewMetricsProps = {
  isLoading?: boolean
  isClientView: boolean
  operationalStats: InternalStats
  clientSubscription?: ClientSubscription
  clientSeatUsed: number
  clientSeatTotal: number
  clientSeatPercent: number
  clientCreditsHealth: number
  clientHasMultipleSubscriptions: boolean
  formatDisplayDate: (value?: string) => string
  renewalSummary: (value?: string) => string
  healthLabel: (value: number) => string
}

function MetricsSkeleton({ count }: { count: number }) {
  return (
    <div
      className={
        count === 4
          ? "grid grid-cols-2 gap-1.5 sm:gap-2 lg:grid-cols-4 lg:gap-3"
          : "grid grid-cols-3 gap-1.5 sm:gap-2 lg:gap-3"
      }
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          key={`subscription-metric-skeleton-${index}`}
          className="h-12 animate-pulse rounded-md border border-border bg-muted/30 sm:h-14 md:h-16 lg:h-[5.25rem] lg:rounded-lg"
        />
      ))}
    </div>
  )
}

export function SubscriptionOverviewMetrics({
  isLoading = false,
  isClientView,
  operationalStats,
  clientSubscription,
  clientSeatUsed,
  clientSeatTotal,
  clientSeatPercent,
  clientCreditsHealth,
  clientHasMultipleSubscriptions,
  formatDisplayDate,
  renewalSummary,
  healthLabel,
}: SubscriptionOverviewMetricsProps) {
  if (isLoading) {
    return <MetricsSkeleton count={4} />
  }

  const gridClass = "grid grid-cols-2 gap-1.5 sm:gap-2 lg:grid-cols-4 lg:gap-3"

  if (isClientView) {
    const status = clientSubscription?.status || "Unavailable"
    const subscriptionName = clientSubscription?.name?.trim() ?? ""
    const subscriptionId =
      typeof clientSubscription?.id === "number"
        ? clientSubscription.id
        : Number(clientSubscription?.id)
    const nameLoading =
      !subscriptionName ||
      isPlaceholderSubscriptionName(
        subscriptionName,
        Number.isFinite(subscriptionId) ? subscriptionId : undefined,
      )
    const planSubtitle = nameLoading ? "Loading subscription" : subscriptionName || "No subscription assigned"

    return (
      <div className={gridClass}>
        <OrganizationOverviewMetricCard
          title="Plan Status"
          value={status}
          subtitle={
            nameLoading ? (
              <Skeleton className="mt-1 h-3 w-28" />
            ) : (
              planSubtitle
            )
          }
          icon={<ShieldCheck className={metricIconClass} strokeWidth={1.75} />}
          iconClassName={planStatusIconClass(clientSubscription?.status)}
        />
        <OrganizationOverviewMetricCard
          title="Contract / Renewal"
          value={formatDisplayDate(clientSubscription?.termEnd)}
          subtitle={renewalSummary(clientSubscription?.termEnd)}
          icon={<CalendarDays className={metricIconClass} strokeWidth={1.75} />}
          iconClassName={ICON_SKY}
        />
        <OrganizationOverviewMetricCard
          title="Seat Usage"
          value={`${clientSeatUsed} / ${clientSeatTotal}`}
          subtitle={`${clientSeatPercent}% allocated`}
          icon={<Users className={metricIconClass} strokeWidth={1.75} />}
          iconClassName={ICON_SLATE}
        />
        <OrganizationOverviewMetricCard
          title="Credits Health"
          value={`${clientCreditsHealth}%`}
          subtitle={healthLabel(clientCreditsHealth)}
          icon={<CreditCard className={metricIconClass} strokeWidth={1.75} />}
          iconClassName={ICON_PRIMARY}
          showSparkline={true}
          sparklineFrom="2xl"
          strokeColor={ORG_METRIC_CHART_PRIMARY}
          sparklineData={buildMetricSparkline(clientCreditsHealth)}
          fillOpacity={0.55}
        />
      </div>
    )
  }

  return (
    <div className={gridClass}>
      <OrganizationOverviewMetricCard
        title="Total Subscriptions"
        value={operationalStats.totalSubscriptions}
        subtitle="Across all organizations"
        icon={<FileText className={metricIconClass} strokeWidth={1.75} />}
        iconClassName={ICON_PRIMARY}
      />
      <OrganizationOverviewMetricCard
        title="Active Subscriptions"
        value={operationalStats.activeSubscriptions}
        subtitle={`${operationalStats.activePercent}% of total`}
        icon={<ShieldCheck className={metricIconClass} strokeWidth={1.75} />}
        iconClassName={ICON_EMERALD}
      />
      <OrganizationOverviewMetricCard
        title="Total Seats"
        value={operationalStats.totalSeats}
        subtitle="Allocated across plans"
        icon={<Users className={metricIconClass} strokeWidth={1.75} />}
        iconClassName={ICON_SLATE}
      />
      <OrganizationOverviewMetricCard
        title="Total Credits Health"
        value={`${operationalStats.averageCreditsHealth}%`}
        subtitle="Average health status"
        icon={<CreditCard className={metricIconClass} strokeWidth={1.75} />}
        iconClassName={ICON_PRIMARY}
        showSparkline={true}
        sparklineFrom="2xl"
        strokeColor={ORG_METRIC_CHART_PRIMARY}
        sparklineData={buildMetricSparkline(operationalStats.averageCreditsHealth)}
        fillOpacity={0.55}
      />
    </div>
  )
}
