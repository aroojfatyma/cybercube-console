"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { breachService } from "@/app/cubex/leaks/services/breach-service"
import { infostealerService } from "@/app/cubex/leaks/services/infostealer-service"
import { useOrganizations } from "@/hooks/use-organizations"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import type { LeakBreakdownData } from "@/components/cubex-dashboard"

/**
 * Same org selection as CubeX leaks section (Infostealer, Breached Credentials, Card Leaks):
 * selectedOrganizations > selectedOrganizationId > first org.
 */
export function useLeakCounts(): {
  data: LeakBreakdownData | null
  isLoading: boolean
  error: string | null
} {
  const { organizations, selectedOrganizationId } = useOrganizations()
  const { selectedOrganizations } = useThreatHubUI()
  const [data, setData] = useState<LeakBreakdownData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Ignore results from outdated fetches (avoids race when orgIds change or effect runs twice)
  const fetchIdRef = useRef(0)

  const orgIds = useMemo(() => {
    if (selectedOrganizations.length > 0) return selectedOrganizations
    if (selectedOrganizationId) return [selectedOrganizationId]
    if (organizations.length > 0) return [organizations[0].id]
    return []
  }, [selectedOrganizations, selectedOrganizationId, organizations])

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

      // Only apply result if this is still the latest fetch (avoid stale response overwriting new data)
      if (fetchIdRef.current !== thisFetchId) return

      let breachedCredentials = 0
      if (breachTotals.status === "fulfilled") {
        breachedCredentials = breachTotals.value.reduce((a, b) => a + b, 0)
      }

      let infostealer = 0
      if (infostealerSummary.status === "fulfilled") {
        infostealer = infostealerSummary.value.reduce((sum, counts) => {
          return sum + (counts.EMPLOYEE ?? 0) + (counts.THIRD_PARTY ?? 0) + (counts.CUSTOMER ?? 0)
        }, 0)
      }

      // Card Leaks: no dedicated API in CubeX leaks yet; use 0 so breakdown reflects only leaks-section data
      setData({
        breachedCredentials,
        infostealer,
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
  }, [orgIds])

  useEffect(() => {
    fetchCounts()
  }, [fetchCounts])

  return { data, isLoading, error }
}
