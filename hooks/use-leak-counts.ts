"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { breachService } from "@/app/cubex/(cubex-app)/leaks/services/breach-service"
import { cardLeaksService } from "@/app/cubex/(cubex-app)/leaks/services/card-leaks-service"
import { infostealerService } from "@/app/cubex/(cubex-app)/leaks/services/infostealer-service"
import { useOrganizations } from "@/hooks/use-organizations"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import type { LeakBreakdownData } from "@/components/cubex-dashboard"
import { getOrgIdsToFetch, getResolvedNumericOrgId } from "@/lib/cubex-org-ids"
import type { InfostealerType } from "@/types/leaks"

type UseLeakCountsOptions = {
  forceAllOrganizations?: boolean
  startDate?: string | null
  endDate?: string | null
}

const infostealerTypes: InfostealerType[] = ["EMPLOYEE", "THIRD_PARTY", "CUSTOMER"]
const EMPTY_ORG_IDS: string[] = []
const EMPTY_NUMERIC_ORG_IDS: number[] = []

/**
 * Same org selection as CubeX leaks section: when none selected (header "All organizations")
 * fetch all orgs; otherwise use selectedOrganizations.
 */
export function useLeakCounts(options: UseLeakCountsOptions = {}): {
  data: LeakBreakdownData | null
  isLoading: boolean
  error: string | null
  refetch: () => Promise<void>
} {
  const { organizations } = useOrganizations()
  const { selectedOrganizations, hasHydratedSelectedOrganizations } = useThreatHubUI()
  const { isInternalUser, isLoading: isProfileLoading } = useCurrentUserProfile()
  const forceAllOrganizations = options.forceAllOrganizations === true
  const startDate = options.startDate ?? null
  const endDate = options.endDate ?? null
  const isAllOrganizationsMode = forceAllOrganizations || selectedOrganizations.length === 0
  const shouldUseUnscopedAllOrganizations = isAllOrganizationsMode && isInternalUser
  const [data, setData] = useState<LeakBreakdownData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Ignore results from outdated fetches (avoids race when orgIds change or effect runs twice)
  const fetchIdRef = useRef(0)

  const orgIds = useMemo(() => {
    if (!hasHydratedSelectedOrganizations || organizations.length === 0) {
      return EMPTY_ORG_IDS
    }

    if (isAllOrganizationsMode && isProfileLoading) {
      return EMPTY_ORG_IDS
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

  const numericOrgIds = useMemo(() => {
    if (!hasHydratedSelectedOrganizations || organizations.length === 0) {
      return EMPTY_NUMERIC_ORG_IDS
    }

    if (isAllOrganizationsMode && isProfileLoading) {
      return EMPTY_NUMERIC_ORG_IDS
    }

    if (selectedOrganizations.length > 0) {
      return selectedOrganizations
    }

    if (forceAllOrganizations || !isInternalUser) {
      return organizations
        .map((organization) => getResolvedNumericOrgId(organization))
        .filter((organizationId): organizationId is number => organizationId != null)
    }

    return EMPTY_NUMERIC_ORG_IDS
  }, [
    forceAllOrganizations,
    hasHydratedSelectedOrganizations,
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
      let cardLeaks = 0
      let infostealer = 0
      let infostealerBreakdown = {
        employees: 0,
        thirdParty: 0,
        customers: 0,
      }

      const fetchInfostealerBreakdown = async (orgId?: string | null) => {
        const totals = await Promise.all(
          infostealerTypes.map(async (type) => {
            try {
              const response = await infostealerService.getLogs({
                type,
                orgId,
                page: 1,
                limit: 1,
                startDate,
                endDate,
              })
              return [type, response.total] as const
            } catch {
              return [type, 0] as const
            }
          })
        )

        return totals.reduce(
          (acc, [type, total]) => {
            if (type === "EMPLOYEE") acc.employees += total
            if (type === "THIRD_PARTY") acc.thirdParty += total
            if (type === "CUSTOMER") acc.customers += total
            return acc
          },
          { employees: 0, thirdParty: 0, customers: 0 }
        )
      }

      const fetchCardLeakTotal = async (orgId?: string | null) => {
        try {
          const response = await cardLeaksService.getCardLeaks({
            orgId,
            page: 1,
            limit: 1,
          })
          return response.pagination.total
        } catch {
          return 0
        }
      }

      if (shouldUseUnscopedAllOrganizations) {
        const [breachesResult, infostealerResult, cardLeaksResult] = await Promise.allSettled([
          breachService.getBreaches({ page: 1, limit: 1, startDate, endDate }),
          fetchInfostealerBreakdown(),
          fetchCardLeakTotal(),
        ])

        if (fetchIdRef.current !== thisFetchId) return

        if (breachesResult.status === "fulfilled") {
          breachedCredentials = breachesResult.value.total
        }

        if (infostealerResult.status === "fulfilled") {
          infostealerBreakdown = infostealerResult.value
          infostealer =
            infostealerBreakdown.employees +
            infostealerBreakdown.thirdParty +
            infostealerBreakdown.customers
        }

        if (cardLeaksResult.status === "fulfilled") {
          cardLeaks = cardLeaksResult.value
        }
      } else {
        // Same APIs as CubeX leaks section: breach total per org, infostealer summary per org
        const [breachTotals, infostealerSummary, cardLeakTotals] = await Promise.allSettled([
          Promise.all(
            orgIds.map((orgId) =>
              breachService
                .getBreaches({ orgId, page: 1, limit: 1, startDate, endDate })
                .then((r) => r.total)
                .catch(() => 0)
            )
          ),
          Promise.all(orgIds.map((orgId) => fetchInfostealerBreakdown(orgId))),
          Promise.all(numericOrgIds.map((orgId) => fetchCardLeakTotal(orgId))),
        ])

        if (fetchIdRef.current !== thisFetchId) return

        if (breachTotals.status === "fulfilled") {
          breachedCredentials = breachTotals.value.reduce((a, b) => a + b, 0)
        }

        if (infostealerSummary.status === "fulfilled") {
          infostealerBreakdown = infostealerSummary.value.reduce(
            (acc, counts) => {
              acc.employees += counts.employees
              acc.thirdParty += counts.thirdParty
              acc.customers += counts.customers
              return acc
            },
            { employees: 0, thirdParty: 0, customers: 0 }
          )
          infostealer = infostealerSummary.value.reduce((sum, counts) => {
            return sum + counts.employees + counts.thirdParty + counts.customers
          }, 0)
        }

        if (cardLeakTotals.status === "fulfilled") {
          cardLeaks = cardLeakTotals.value.reduce((a, b) => a + b, 0)
        }
      }
      
      setData({
        breachedCredentials,
        infostealer,
        infostealerBreakdown,
        cardLeaks,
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
  }, [endDate, numericOrgIds, orgIds, shouldUseUnscopedAllOrganizations, startDate])

  useEffect(() => {
    if (!hasHydratedSelectedOrganizations || isProfileLoading) {
      // Invalidate any older in-flight request while we wait for the
      // correct profile/org-selection state before choosing a fetch path.
      fetchIdRef.current += 1
      return
    }

    void fetchCounts()
  }, [fetchCounts, hasHydratedSelectedOrganizations, isProfileLoading])

  return { data, isLoading, error, refetch: fetchCounts }
}
