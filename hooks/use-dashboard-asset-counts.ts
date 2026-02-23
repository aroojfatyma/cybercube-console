"use client"

import { useEffect, useState, useMemo } from "react"
import { apiClient } from "@/lib/api-client"

export type DashboardAssetCounts = {
  domains: number
  hosts: number
  ips: number
  portsServices: number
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
 * Lightweight hook for dashboard only: fetches asset counts for 4 types in one batch.
 * Does not use Redux. Use when you only need counts (e.g. AssetsOverviewCard, LatestAssetsCard).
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
    ])
      .then(([dRes, hRes, iRes, pRes]) => {
        if (aborted) return
        const dList = filterByOrgIds(extractList(dRes) as Record<string, unknown>[], orgIds)
        const hList = filterByOrgIds(extractList(hRes) as Record<string, unknown>[], orgIds)
        const iList = filterByOrgIds(extractList(iRes) as Record<string, unknown>[], orgIds)
        const pList = filterByOrgIds(extractList(pRes) as Record<string, unknown>[], orgIds)
        const domains = dList.length
        const hosts = hList.length
        const ips = iList.length
        const portsServices = pList.length
        setCounts({
          domains,
          hosts,
          ips,
          portsServices,
          total: domains + hosts + ips + portsServices,
        })
      })
      .catch(() => {
        if (!aborted) setCounts({ domains: 0, hosts: 0, ips: 0, portsServices: 0, total: 0 })
      })
      .finally(() => {
        if (!aborted) setLoading(false)
      })
    return () => { aborted = true }
  }, [orgIdsKey])

  return { counts, loading }
}
