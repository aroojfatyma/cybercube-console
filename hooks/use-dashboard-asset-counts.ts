"use client"

import { useEffect, useState, useMemo } from "react"
import { apiClient } from "@/lib/api-client"

export type DashboardAssetCounts = {
  domains: number
  hosts: number
  ips: number
  portsServices: number
  /** Sum of domains + hosts + ips + portsServices (for Latest Assets card) */
  totalFour: number
  /** Sum of ALL asset tabs (all 12 types) for Total Assets Overview center bubble */
  total: number
}

function extractList(res: { data?: unknown }): unknown[] {
  let raw = res?.data
  if (raw && typeof raw === "object" && !Array.isArray(raw) && "data" in raw) {
    raw = (raw as { data: unknown }).data
  }
  return Array.isArray(raw) ? raw : []
}

function filterByOrgIds<T extends Record<string, unknown>>(list: T[], orgIds: string[] | undefined): T[] {
  if (!orgIds || orgIds.length === 0) return list
  return list.filter((item) => {
    const itemOrgId = item.org_id
    const nestedOrgId = item.organization && typeof item.organization === "object" && "org_id" in item.organization
      ? (item.organization as { org_id?: unknown }).org_id
      : undefined
    const nestedId = item.organization && typeof item.organization === "object" && "id" in item.organization
      ? (item.organization as { id?: unknown }).id
      : undefined
    return orgIds.some((selectedId) => {
      const s = String(selectedId)
      if (itemOrgId != null && String(itemOrgId) === s) return true
      if (nestedOrgId != null && String(nestedOrgId) === s) return true
      if (nestedId != null && String(nestedId) === s) return true
      return false
    })
  })
}

/**
 * Lightweight hook for dashboard only: fetches asset counts for all tabs in one batch.
 * Total = sum of all 12 asset types (for Total Assets Overview). Latest Assets card uses the first 4.
 */
export function useDashboardAssetCounts(orgIds: string[] | undefined): {
  counts: DashboardAssetCounts
  loading: boolean
} {
  const [loading, setLoading] = useState(true)
  const [counts, setCounts] = useState<DashboardAssetCounts>({
    domains: 0,
    hosts: 0,
    ips: 0,
    portsServices: 0,
    totalFour: 0,
    total: 0,
  })

  const orgIdsKey = useMemo(() => (orgIds?.length ? orgIds.slice().sort().join(",") : ""), [orgIds])

  useEffect(() => {
    let aborted = false
    setLoading(true)
    Promise.all([
      apiClient.getDomains(),
      apiClient.getHostnames(),
      apiClient.getIps(),
      apiClient.getOpenPorts(),
      apiClient.getCertificates(),
      apiClient.getWebsites(),
      apiClient.getTechnologies(),
      apiClient.getDnsRecords(),
      apiClient.getCardBins(),
      apiClient.getExecutives(),
      apiClient.getThirdPartyWebsites(),
      apiClient.getSocialMediaProfiles(),
    ])
      .then(([dRes, hRes, iRes, pRes, cRes, wRes, tRes, dnRes, bRes, eRes, tpRes, sRes]) => {
        if (aborted) return
        const toLen = (res: { data?: unknown }) =>
          filterByOrgIds(extractList(res) as Record<string, unknown>[], orgIds).length
        const domains = toLen(dRes)
        const hosts = toLen(hRes)
        const ips = toLen(iRes)
        const portsServices = toLen(pRes)
        const certificates = toLen(cRes)
        const webAssets = toLen(wRes)
        const technologies = toLen(tRes)
        const dns = toLen(dnRes)
        const bins = toLen(bRes)
        const executives = toLen(eRes)
        const thirdPartyWebsites = toLen(tpRes)
        const social = toLen(sRes)
        const totalFour = domains + hosts + ips + portsServices
        const total =
          totalFour +
          certificates +
          webAssets +
          technologies +
          dns +
          bins +
          executives +
          thirdPartyWebsites +
          social
        setCounts({
          domains,
          hosts,
          ips,
          portsServices,
          totalFour,
          total,
        })
      })
      .catch(() => {
        if (!aborted)
          setCounts({
            domains: 0,
            hosts: 0,
            ips: 0,
            portsServices: 0,
            totalFour: 0,
            total: 0,
          })
      })
      .finally(() => {
        if (!aborted) setLoading(false)
      })
    return () => {
      aborted = true
    }
  }, [orgIdsKey])

  return { counts, loading }
}
