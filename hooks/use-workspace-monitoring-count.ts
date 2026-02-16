"use client"

import { useMemo } from "react"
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
import { apiToStatusMap } from "@/app/cubex/workspace/utils/finding-helpers"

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

/**
 * Returns the count of workspace findings with status "Monitoring" (or MONITOR)
 * across all sections and subsections, within the given date range.
 * Date range is inclusive (fromDate and toDate are YYYY-MM-DD).
 */
export function useWorkspaceMonitoringCount(fromDate: string, toDate: string): {
  count: number
  isLoading: boolean
} {
  const { findings: domainWatchFindings, isLoading: isLoadingDomainWatch } = useDomainWatch()
  const { findings: socialMediaFindings, isLoading: isLoadingSocialMedia } = useSocialMedia()
  const { findings: dataExposureFindings, isLoading: isLoadingDataExposure } = useDataExposure()
  const { findings: maliciousSitesFindings, isLoading: isLoadingMaliciousSites } = useMaliciousSites()
  const { findings: fakeAdsFindings, isLoading: isLoadingFakeAds } = useFakeAds()
  const { findings: fakeHiringFindings, isLoading: isLoadingFakeHiring } = useFakeHiring()
  const { findings: rogueAppsFindings, isLoading: isLoadingRogueApps } = useRogueApps()
  const { findings: leadGenerationFindings, isLoading: isLoadingLeadGeneration } = useLeadGeneration()
  const { findings: emailFraudFindings, isLoading: isLoadingEmailFraud } = useEmailFraud()
  const { findings: fakeLocationFindings, isLoading: isLoadingFakeLocation } = useFakeLocation()
  const { findings: malwareFindings, isLoading: isLoadingMalware } = useMalware()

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

  return { count, isLoading }
}
