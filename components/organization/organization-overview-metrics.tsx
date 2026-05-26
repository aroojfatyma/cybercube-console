"use client"

import { useMemo } from "react"
import { Building2, Globe, ShieldCheck } from "lucide-react"
import {
  OrganizationOverviewMetricCard,
  ORG_METRIC_CHART_EMERALD,
  ORG_METRIC_CHART_PRIMARY,
} from "@/components/organization/organization-overview-metric-card"
import { getOrgCountries, getOrgRegionsForDisplay } from "@/lib/organization-geo-filters"

type OrgLike = {
  country?: string | string[]
  countries?: string[]
  region?: string
  regions?: string[]
  subscription?: string
  assignedSubscriptions?: string[]
  status?: string
}

type OrganizationOverviewMetricsProps = {
  organizations: OrgLike[]
  /** Active subscription records (card value). */
  activeSubscriptions?: number | null
  /** Organizations covered by an active subscription (used for "% of organizations"). */
  organizationsWithActiveSubscription?: number | null
  isLoading?: boolean
}

function collectUniqueLocations(orgs: OrgLike[]) {
  const regions = new Set<string>()
  const countries = new Set<string>()
  for (const org of orgs) {
    for (const r of getOrgRegionsForDisplay(org)) regions.add(r)
    for (const c of getOrgCountries(org)) countries.add(c)
  }
  return { regions, countries }
}

export function OrganizationOverviewMetrics({
  organizations,
  activeSubscriptions = null,
  organizationsWithActiveSubscription = null,
  isLoading = false,
}: OrganizationOverviewMetricsProps) {
  const stats = useMemo(() => {
    const total = organizations.length
    const { regions, countries } = collectUniqueLocations(organizations)

    const orgsWithAssignment = organizations.filter(
      (o) =>
        (o.assignedSubscriptions?.length ?? 0) > 0 ||
        (typeof o.subscription === "string" && o.subscription.trim() !== ""),
    ).length

    let activeSubs = activeSubscriptions ?? orgsWithAssignment
    let orgsWithActiveSub = organizationsWithActiveSubscription ?? orgsWithAssignment

    const activePercent =
      total > 0 ? Math.round((orgsWithActiveSub / total) * 100) : 0
    const regionsCovered = regions.size > 0 ? regions.size : countries.size

    return {
      total,
      activeSubs,
      activePercent,
      regionsCovered,
      countryCount: countries.size,
    }
  }, [organizations, activeSubscriptions, organizationsWithActiveSubscription])

  if (isLoading) {
    return (
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2 lg:gap-3">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-12 animate-pulse rounded-md border border-border bg-muted/30 sm:h-14 md:h-16 lg:h-[5.25rem] lg:rounded-lg"
          />
        ))}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-3 gap-1.5 sm:gap-2 lg:gap-3">
      <OrganizationOverviewMetricCard
        title="Total Organizations"
        value={stats.total}
        subtitle="Across all regions"
        icon={<Building2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 md:h-5 md:w-5 lg:h-6 lg:w-6" />}
        iconClassName="bg-primary/20 text-primary"
        strokeColor={ORG_METRIC_CHART_PRIMARY}
        showSparkline={true}
        sparklineFrom="md"
      />
      <OrganizationOverviewMetricCard
        title="Active Subscriptions"
        value={stats.activeSubs}
        subtitle={
          stats.total > 0
            ? `${stats.activePercent}% of organizations`
            : "No organizations yet"
        }
        icon={<ShieldCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4 md:h-5 md:w-5 lg:h-6 lg:w-6" />}
        iconClassName="bg-emerald-500/20 text-emerald-400"
        strokeColor={ORG_METRIC_CHART_EMERALD}
        fillOpacity={0.55}
        showSparkline={true}
        sparklineFrom="md"
      />
      <OrganizationOverviewMetricCard
        title="Regions Covered"
        value={stats.regionsCovered}
        subtitle={
          stats.countryCount > 0
            ? `${stats.countryCount} countries & territories`
            : "Countries & territories"
        }
        icon={<Globe className="h-3.5 w-3.5 sm:h-4 sm:w-4 md:h-5 md:w-5 lg:h-6 lg:w-6" />}
        iconClassName="bg-primary/20 text-primary"
        strokeColor={ORG_METRIC_CHART_PRIMARY}
        showSparkline={true}
        sparklineFrom="md"
      />
    </div>
  )
}
