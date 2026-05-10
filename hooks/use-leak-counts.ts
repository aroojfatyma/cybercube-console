"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { breachService } from "@/app/cubex/(cubex-app)/leaks/services/breach-service"
import { infostealerService } from "@/app/cubex/(cubex-app)/leaks/services/infostealer-service"
import { useOrganizations } from "@/hooks/use-organizations"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import type { LeakBreakdownData } from "@/components/cubex-dashboard"
import { getOrgIdsToFetch } from "@/lib/cubex-org-ids"

type UseLeakCountsOptions = {
  forceAllOrganizations?: boolean
}

/**
 * Same org selection as CubeX leaks section: when none selected (header "All organizations")
 * fetch all orgs; otherwise use selectedOrganizations.
 */
export function useLeakCounts(options: UseLeakCountsOptions = {}): {
  data: LeakBreakdownData | null
  isLoading: boolean
  error: string | null
} {
  const { organizations } = useOrganizations()
  const { selectedOrganizations, hasHydratedSelectedOrganizations } = useThreatHubUI()
  const { isInternalUser, isLoading: isProfileLoading } = useCurrentUserProfile()
  const forceAllOrganizations = options.forceAllOrganizations === true
  const isAllOrganizationsMode = forceAllOrganizations || selectedOrganizations.length === 0
  const shouldUseUnscopedAllOrganizations = isAllOrganizationsMode && isInternalUser
  const [data, setData] = useState<LeakBreakdownData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Ignore results from outdated fetches (avoids race when orgIds change or effect runs twice)
  const fetchIdRef = useRef(0)

  const orgIds = useMemo(() => {
    if (!hasHydratedSelectedOrganizations || organizations.length === 0) {
      return []
    }

    if (isAllOrganizationsMode && isProfileLoading) {
      return []
    }

    if (forceAllOrganizations) {
      if (!isInternalUser) {
        return organizations
          .map((organization) => organization.id)
          .filter((organizationId): organizationId is string => Boolean(organizationId))
      }

      return getOrgIdsToFetch(organizations, [])
    }

    if (selectedOrganizations.length > 0) {
      return getOrgIdsToFetch(organizations, selectedOrganizations)
    }

    if (isAllOrganizationsMode && !isInternalUser) {
      return organizations
        .map((organization) => organization.id)
        .filter((organizationId): organizationId is string => Boolean(organizationId))
    }

    return getOrgIdsToFetch(organizations, selectedOrganizations)
  }, [
    hasHydratedSelectedOrganizations,
    forceAllOrganizations,
    isAllOrganizationsMode,
    isInternalUser,
    isProfileLoading,
    organizations,
    selectedOrganizations,
  ])

  const fetchCounts = useCallback(async () => {
    if (orgIds.length === 0) {
      setData(null)
      setIsLoading(false)
      setError(null)
      return
    }

    const thisFetchId = fetchIdRef.current + 1
    fetchIdRef.current = thisFetchId
    setIsLoading(true)
    setError(null)

    try {
      let breachedCredentials = 0
      let infostealer = 0
      let infostealerBreakdown = {
        employees: 0,
        thirdParty: 0,
        customers: 0,
      }

      if (shouldUseUnscopedAllOrganizations) {
        const [breachesResult, infostealerResult] = await Promise.allSettled([
          breachService.getBreaches({ page: 1, limit: 1 }),
          infostealerService.getSummary(),
        ])

        if (fetchIdRef.current !== thisFetchId) return

        if (breachesResult.status === "fulfilled") {
          breachedCredentials = breachesResult.value.total
        }

        if (infostealerResult.status === "fulfilled") {
          infostealerBreakdown = {
            employees: infostealerResult.value.EMPLOYEE ?? 0,
            thirdParty: infostealerResult.value.THIRD_PARTY ?? 0,
            customers: infostealerResult.value.CUSTOMER ?? 0,
          }
          infostealer =
            infostealerBreakdown.employees +
            infostealerBreakdown.thirdParty +
            infostealerBreakdown.customers
        }
      } else {
        // Same APIs as CubeX leaks section: breach total per org, infostealer summary per org
        const [breachTotals, infostealerSummary] = await Promise.allSettled([
          Promise.all(
            orgIds.map((orgId) =>
              breachService
                .getBreaches({ orgId, page: 1, limit: 1 })
                .then((r) => r.total)
                .catch(() => 0)
            )
          ),
          Promise.all(
            orgIds.map((orgId) =>
              infostealerService.getSummary(orgId).catch(() => ({
                EMPLOYEE: 0,
                THIRD_PARTY: 0,
                CUSTOMER: 0,
              }))
            )
          ),
        ])

        if (fetchIdRef.current !== thisFetchId) return

        if (breachTotals.status === "fulfilled") {
          breachedCredentials = breachTotals.value.reduce((a, b) => a + b, 0)
        }

        if (infostealerSummary.status === "fulfilled") {
          infostealerBreakdown = infostealerSummary.value.reduce(
            (acc, counts) => {
              acc.employees += counts.EMPLOYEE ?? 0
              acc.thirdParty += counts.THIRD_PARTY ?? 0
              acc.customers += counts.CUSTOMER ?? 0
              return acc
            },
            { employees: 0, thirdParty: 0, customers: 0 }
          )
          infostealer = infostealerSummary.value.reduce((sum, counts) => {
            return sum + (counts.EMPLOYEE ?? 0) + (counts.THIRD_PARTY ?? 0) + (counts.CUSTOMER ?? 0)
          }, 0)
        }
      }
      
      // Card Leaks: no dedicated API in CubeX leaks yet; use 0 so breakdown reflects only leaks-section data
      setData({
        breachedCredentials,
        infostealer,
        infostealerBreakdown,
        cardLeaks: 0,
      })
    } catch (err) {
      if (fetchIdRef.current !== thisFetchId) return
      setError(err instanceof Error ? err.message : "Failed to load leak counts")
      setData(null)
    } finally {
      if (fetchIdRef.current === thisFetchId) {
        setIsLoading(false)
      }
    }
  }, [orgIds, shouldUseUnscopedAllOrganizations])

  useEffect(() => {
    if (!hasHydratedSelectedOrganizations || isProfileLoading) {
      // Invalidate any older in-flight request while we wait for the
      // correct profile/org-selection state before choosing a fetch path.
      fetchIdRef.current += 1
      setIsLoading(true)
      return
    }

    fetchCounts()
  }, [fetchCounts, hasHydratedSelectedOrganizations, isProfileLoading])

  return { data, isLoading, error }
}
