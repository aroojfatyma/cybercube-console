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

/**
 * Hook to get findings array based on section and subsection
 * Returns the appropriate findings array for duplicate checking
 */
export function useFindingsBySection(section: string, subsection: string = "") {
  // Get all findings from hooks
  const domainWatchData = useDomainWatch()
  const socialMediaData = useSocialMedia()
  const dataExposureData = useDataExposure()
  const maliciousSitesData = useMaliciousSites()
  const fakeAdsData = useFakeAds()
  const fakeHiringData = useFakeHiring()
  const rogueAppsData = useRogueApps()
  const leadGenerationData = useLeadGeneration()
  const emailFraudData = useEmailFraud()
  const fakeLocationData = useFakeLocation()
  const malwareData = useMalware()

  // Map section to findings array
  const findings = useMemo(() => {
    switch (section) {
      case "Domain Watch":
        return domainWatchData.findings || []
      
      case "Social Media":
        return socialMediaData.findings || []
      
      case "Data Exposure":
        return dataExposureData.findings || []
      
      case "Malicious Sites":
        return maliciousSitesData.findings || []
      
      case "Fake Ads":
        return fakeAdsData.findings || []
      
      case "Fake Hiring":
        return fakeHiringData.findings || []
      
      case "Rogue Apps":
        return rogueAppsData.findings || []
      
      case "Lead Generation":
        return leadGenerationData.findings || []
      
      case "Email Fraud":
        return emailFraudData.findings || []
      
      case "Fake Location":
        return fakeLocationData.findings || []
      
      case "Malware":
        return malwareData.findings || []
      
      default:
        return []
    }
  }, [
    section,
    domainWatchData.findings,
    socialMediaData.findings,
    dataExposureData.findings,
    maliciousSitesData.findings,
    fakeAdsData.findings,
    fakeHiringData.findings,
    rogueAppsData.findings,
    leadGenerationData.findings,
    emailFraudData.findings,
    fakeLocationData.findings,
    malwareData.findings,
  ])

  return findings
}
