"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useDomainWatch } from "@/hooks/use-domain-watch"
import { useSocialMedia } from "@/hooks/use-social-media"
import { useDataExposure } from "@/hooks/use-data-exposure"
import { useMaliciousSites } from "@/hooks/use-malicious-sites"
import { useFakeAds } from "@/hooks/use-fake-ads"
import { useFakeHiring } from "@/hooks/use-fake-hiring"
import { useRogueApps } from "@/hooks/use-rogue-apps"
import { useLeadGeneration } from "@/hooks/use-lead-generation"
import { useEmailFraud } from "@/hooks/use-email-fraud"
import { useFakeLocation } from "@/hooks/use-fake-location"
import { useMalware } from "@/hooks/use-malware"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { useOrganizations } from "@/hooks/use-organizations"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { apiToStatusMap } from "@/app/cubex/(cubex-app)/workspace/utils/finding-helpers"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"

function parseFindingDateOnly(created: string | undefined): string {
  if (!created || typeof created !== "string") return ""
  try {
    if (created.includes(" ")) {
      const [datePart] = created.split(" ")
      return datePart
    }
    const d = new Date(created)
    return isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10)
  } catch {
    return ""
  }
}

function isMonitoringStatus(status: string | undefined): boolean {
  if (!status || !status.trim()) return false
  const normalized = status.trim()
  return normalized === "Monitoring" || normalized === "MONITOR"
}

function parseRawFindingDateOnly(raw: any): string {
  return (
    parseFindingDateOnly(raw?.created) ||
    parseFindingDateOnly(raw?.createdAt) ||
    parseFindingDateOnly(raw?.date) ||
    parseFindingDateOnly(raw?.detectionDate) ||
    parseFindingDateOnly(raw?.detectedAt) ||
    parseFindingDateOnly(raw?.firstSeen) ||
    parseFindingDateOnly(raw?.discoveryDate)
  )
}

const ALL_ORG_MONITORING_ENDPOINTS = [
  "/domain-watch/impersonated-domains",
  "/social-media/brand-impersonation",
  "/social-media/vvip-impersonation",
  "/data-exposure/exposed-docs",
  "/data-exposure/exposed-emails",
  "/data-exposure/exposed-tokens",
  "/data-exposure/exposed-repos",
  "/data-exposure/exposed-buckets",
  "/data-exposure/exposed-pastes",
  "/malicious-sites/phishing",
  "/malicious-sites/bogus-site",
  "/malicious-sites/clone-site",
  "/malicious-sites/fake-survey",
  "/malicious-sites/malicious-redirect",
  "/malvertising/google-ads",
  "/malvertising/social-media-ads",
  "/incidents/fake-hiring",
  "/incidents/rogue-app",
  "/incidents/lead-generation",
  "/incidents/email-fraud",
  "/incidents/fake-location",
  "/incidents/malware",
] as const

/**
 * Returns the count of workspace findings with status "Monitoring" (or MONITOR)
 * across all sections and subsections, within the given date range.
 * Date range is inclusive (fromDate and toDate are YYYY-MM-DD).
 */
export function useWorkspaceMonitoringCount(fromDate: string, toDate: string): {
  count: number
  isLoading: boolean
} {
  const { organizations } = useOrganizations()
  const { isInternalUser, isLoading: isProfileLoading } = useCurrentUserProfile()
  const { selectedOrganizations, hasHydratedSelectedOrganizations } = useThreatHubUI()
  const isAllOrganizationsMode = selectedOrganizations.length === 0
  const isInternalAllOrganizationsMode = isAllOrganizationsMode && isInternalUser
  const disabledAllOrgOptions = useMemo(() => ({ enabled: false }), [])
  const { findings: domainWatchFindings, isLoading: isLoadingDomainWatch, refetch: refetchDomainWatch } = useDomainWatch(isAllOrganizationsMode ? disabledAllOrgOptions : undefined)
  const { findings: socialMediaFindings, isLoading: isLoadingSocialMedia, refetch: refetchSocialMedia } = useSocialMedia(isAllOrganizationsMode ? disabledAllOrgOptions : undefined)
  const { findings: dataExposureFindings, isLoading: isLoadingDataExposure, refetch: refetchDataExposure } = useDataExposure(isAllOrganizationsMode ? disabledAllOrgOptions : undefined)
  const { findings: maliciousSitesFindings, isLoading: isLoadingMaliciousSites, refetch: refetchMaliciousSites } = useMaliciousSites(isAllOrganizationsMode ? disabledAllOrgOptions : undefined)
  const { findings: fakeAdsFindings, isLoading: isLoadingFakeAds, refetch: refetchFakeAds } = useFakeAds(isAllOrganizationsMode ? disabledAllOrgOptions : undefined)
  const { findings: fakeHiringFindings, isLoading: isLoadingFakeHiring, refetch: refetchFakeHiring } = useFakeHiring(isAllOrganizationsMode ? disabledAllOrgOptions : undefined)
  const { findings: rogueAppsFindings, isLoading: isLoadingRogueApps, refetch: refetchRogueApps } = useRogueApps(isAllOrganizationsMode ? disabledAllOrgOptions : undefined)
  const { findings: leadGenerationFindings, isLoading: isLoadingLeadGeneration, refetch: refetchLeadGeneration } = useLeadGeneration(isAllOrganizationsMode ? disabledAllOrgOptions : undefined)
  const { findings: emailFraudFindings, isLoading: isLoadingEmailFraud, refetch: refetchEmailFraud } = useEmailFraud(isAllOrganizationsMode ? disabledAllOrgOptions : undefined)
  const { findings: fakeLocationFindings, isLoading: isLoadingFakeLocation, refetch: refetchFakeLocation } = useFakeLocation(isAllOrganizationsMode ? disabledAllOrgOptions : undefined)
  const { findings: malwareFindings, isLoading: isLoadingMalware, refetch: refetchMalware } = useMalware(isAllOrganizationsMode ? disabledAllOrgOptions : undefined)
  const previousHydrationState = useRef(hasHydratedSelectedOrganizations)
  const [allOrgCount, setAllOrgCount] = useState(0)
  const [isLoadingAllOrg, setIsLoadingAllOrg] = useState(false)
  const allOrgFetchIdRef = useRef(0)
  const clientNumericOrgIds = useMemo(
    () =>
      organizations
        .map((organization) => organization.numericId ?? Number(organization.id))
        .filter((numericId): numericId is number => Number.isFinite(numericId)),
    [organizations],
  )

  const allFindings = useMemo(
    () => [
      ...domainWatchFindings,
      ...socialMediaFindings,
      ...dataExposureFindings,
      ...maliciousSitesFindings,
      ...fakeAdsFindings,
      ...fakeHiringFindings,
      ...rogueAppsFindings,
      ...leadGenerationFindings,
      ...emailFraudFindings,
      ...fakeLocationFindings,
      ...malwareFindings,
    ],
    [
      domainWatchFindings,
      socialMediaFindings,
      dataExposureFindings,
      maliciousSitesFindings,
      fakeAdsFindings,
      fakeHiringFindings,
      rogueAppsFindings,
      leadGenerationFindings,
      emailFraudFindings,
      fakeLocationFindings,
      malwareFindings,
    ],
  )

  const count = useMemo(() => {
    return allFindings.filter((finding) => {
      const status = finding.status
      const uiStatus = status && apiToStatusMap[status] ? apiToStatusMap[status] : status
      if (!isMonitoringStatus(uiStatus) && !isMonitoringStatus(status)) return false
      const dateOnly = parseFindingDateOnly(finding.created)
      if (!dateOnly) return false
      return dateOnly >= fromDate && dateOnly <= toDate
    }).length
  }, [allFindings, fromDate, toDate])

  const isLoading =
    isLoadingDomainWatch ||
    isLoadingSocialMedia ||
    isLoadingDataExposure ||
    isLoadingMaliciousSites ||
    isLoadingFakeAds ||
    isLoadingFakeHiring ||
    isLoadingRogueApps ||
    isLoadingLeadGeneration ||
    isLoadingEmailFraud ||
    isLoadingFakeLocation ||
    isLoadingMalware

  const fetchMonitoringCountForEndpoint = useCallback(async (endpointBase: string): Promise<number> => {
    const limit = 100

    const countMatchingItems = (items: any[]) =>
      items.filter((item) => {
        const status = item?.status
        const uiStatus = status && apiToStatusMap[status] ? apiToStatusMap[status] : status
        if (!isMonitoringStatus(uiStatus) && !isMonitoringStatus(status)) return false
        const dateOnly = parseRawFindingDateOnly(item)
        if (!dateOnly) return false
        return dateOnly >= fromDate && dateOnly <= toDate
      }).length

    if (!isInternalAllOrganizationsMode) {
      const scopedCounts = await Promise.all(
        clientNumericOrgIds.map(async (numericOrgId) => {
          const response = await apiClient.get<any>(`${endpointBase}/organization/${numericOrgId}`, undefined, true)
          if (response.error) {
            throw new Error(response.error)
          }
          return countMatchingItems(extractArrayData(response))
        }),
      )
      return scopedCounts.reduce((sum, count) => sum + count, 0)
    }

    const firstResponse = await apiClient.get<any>(`${endpointBase}?page=1&limit=${limit}`, undefined, true)
    if (firstResponse.error) {
      throw new Error(firstResponse.error)
    }

    const firstItems = extractArrayData(firstResponse)
    const total = Number(firstResponse.data?.total ?? firstResponse.total ?? firstItems.length)
    const totalPages = Math.max(1, Math.ceil(total / limit))
    let matchCount = countMatchingItems(firstItems)

    if (totalPages > 1) {
      const remainingCounts = await Promise.all(
        Array.from({ length: totalPages - 1 }, (_, index) => index + 2).map(async (page) => {
          const response = await apiClient.get<any>(`${endpointBase}?page=${page}&limit=${limit}`, undefined, true)
          if (response.error) {
            throw new Error(response.error)
          }
          return countMatchingItems(extractArrayData(response))
        }),
      )

      matchCount += remainingCounts.reduce((sum, count) => sum + count, 0)
    }

    return matchCount
  }, [clientNumericOrgIds, fromDate, isInternalAllOrganizationsMode, toDate])

  useEffect(() => {
    if (!isAllOrganizationsMode) {
      setAllOrgCount(0)
      setIsLoadingAllOrg(false)
      return
    }

    if (!hasHydratedSelectedOrganizations || isProfileLoading) {
      return
    }

    if (!isInternalAllOrganizationsMode && clientNumericOrgIds.length === 0) {
      setAllOrgCount(0)
      setIsLoadingAllOrg(false)
      return
    }

    const fetchId = allOrgFetchIdRef.current + 1
    allOrgFetchIdRef.current = fetchId
    setIsLoadingAllOrg(true)

    Promise.all(ALL_ORG_MONITORING_ENDPOINTS.map((endpoint) => fetchMonitoringCountForEndpoint(endpoint)))
      .then((counts) => {
        if (allOrgFetchIdRef.current !== fetchId) return
        setAllOrgCount(counts.reduce((sum, count) => sum + count, 0))
      })
      .catch(() => {
        if (allOrgFetchIdRef.current !== fetchId) return
        setAllOrgCount(0)
      })
      .finally(() => {
        if (allOrgFetchIdRef.current === fetchId) {
          setIsLoadingAllOrg(false)
        }
      })
  }, [clientNumericOrgIds.length, fetchMonitoringCountForEndpoint, hasHydratedSelectedOrganizations, isAllOrganizationsMode, isInternalAllOrganizationsMode, isProfileLoading])

  useEffect(() => {
    if (isAllOrganizationsMode) {
      return
    }

    const hydrationJustCompleted = !previousHydrationState.current && hasHydratedSelectedOrganizations
    previousHydrationState.current = hasHydratedSelectedOrganizations

    if (!hydrationJustCompleted) {
      return
    }

    refetchDomainWatch()
    refetchSocialMedia()
    refetchDataExposure()
    refetchMaliciousSites()
    refetchFakeAds()
    refetchFakeHiring()
    refetchRogueApps()
    refetchLeadGeneration()
    refetchEmailFraud()
    refetchFakeLocation()
    refetchMalware()
  }, [
    hasHydratedSelectedOrganizations,
    refetchDataExposure,
    refetchDomainWatch,
    refetchEmailFraud,
    refetchFakeAds,
    refetchFakeHiring,
    refetchFakeLocation,
    refetchLeadGeneration,
    refetchMaliciousSites,
    refetchMalware,
    refetchRogueApps,
    refetchSocialMedia,
    isAllOrganizationsMode,
  ])

  return {
    count: isAllOrganizationsMode ? allOrgCount : count,
    isLoading: isAllOrganizationsMode ? isLoadingAllOrg : isLoading,
  }
}
