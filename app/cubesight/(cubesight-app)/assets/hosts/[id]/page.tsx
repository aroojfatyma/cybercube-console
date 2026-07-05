"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import type { AssetRow } from "@/app/cubesight/(cubesight-app)/assets/page"
import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { HostDetailView } from "@/components/cubesight/assets/hosts-view"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useAssets } from "@/hooks/use-assets"
import { useOrganizations } from "@/hooks/use-organizations"
import { usePermissions } from "@/hooks/use-permissions"
import { transformAssets } from "@/lib/asset-transform"

export default function HostnameDetailPage() {
  const params = useParams()
  const router = useRouter()
  const hostId = params?.id as string
  const { organizations, selectedOrganization } = useOrganizations()
  const { can } = usePermissions()

  const [row, setRow] = useState<AssetRow | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const { getOne } = useAssets({ assetType: "hosts", enabled: false })
  const ipsRes = useAssets({ assetType: "ips", enabled: true })
  const portsRes = useAssets({ assetType: "portsServices", enabled: true })

  const canEditAsset = can("CubeSight", "Assets", "Edit asset")
  const canRemoveAsset = can("CubeSight", "Assets", "Remove asset")
  const canRequestAssetRemoval = can("CubeSight", "Assets", "Request asset removal")

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      if (!hostId) {
        setError("Invalid hostname id")
        setLoading(false)
        return
      }

      setLoading(true)
      setError(null)
      try {
        const asset = await getOne(parseInt(hostId, 10))
        if (cancelled) return
        if (!asset) {
          setError("Hostname not found")
          setRow(null)
          return
        }

        const orgName = selectedOrganization?.name || organizations[0]?.name || "Unknown"
        let transformed = transformAssets([asset], "hosts", orgName)[0] as AssetRow
        const ipList = Array.isArray(ipsRes?.data) ? ipsRes.data : []
        const matchingIps = ipList.filter((ip: { hostname_id?: string }) => ip.hostname_id === transformed.name)
        const ip =
          matchingIps.find((i: { ip_address?: string }) => i.ip_address === (transformed as { resolvedIp?: string }).resolvedIp) ||
          matchingIps[0]

        if (ip) {
          const asnName = ip.completeWhoIsResponse?.network?.asn?.asn_name ?? ""
          transformed = {
            ...transformed,
            asn: ip.asn_number?.toString() || ip.asn || (transformed as { asn?: string }).asn,
            asnOwner: ip.asn_org || (transformed as { asnOwner?: string }).asnOwner,
            asnOrg: ip.asn_org || (transformed as { asnOrg?: string }).asnOrg,
            asnName: asnName || (transformed as { asnName?: string }).asnName,
            country: ip.country || (transformed as { country?: string }).country,
            region: ip.region || (transformed as { region?: string }).region,
            cloudProvider: ip.cloud_provider || (transformed as { cloudProvider?: string }).cloudProvider,
            hostingInfo: ip.cloud_provider || ip.isp_name || (transformed as { hostingInfo?: string }).hostingInfo,
            isp: ip.isp_name || (transformed as { isp?: string }).isp,
            ispName: ip.isp_name || (transformed as { ispName?: string }).ispName,
            ptrRecord: ip.ptr_record != null ? String(ip.ptr_record) : ((transformed as { ptrRecord?: string }).ptrRecord ?? ""),
          }
        }

        setRow(transformed)
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load hostname")
          setRow(null)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [hostId, getOne, ipsRes?.data, organizations, selectedOrganization?.name])

  const portsByHostname = useMemo(() => {
    const ipsRaw = Array.isArray(ipsRes?.data) ? ipsRes.data : []
    const portsRaw = Array.isArray(portsRes?.data) ? portsRes.data : []
    const ipIdToHostnames = new Map<string, Set<string>>()
    const hostToPorts = new Map<string, Set<string>>()

    for (const ip of ipsRaw) {
      const ipId = (ip as { id?: number | string })?.id
      if (ipId == null) continue
      const ipIdKey = String(ipId)
      const hostnameCandidates = [
        (ip as { hostname_id?: string }).hostname_id,
        (ip as { hostname?: { hostname?: string } | string }).hostname &&
        typeof (ip as { hostname?: { hostname?: string } }).hostname === "object"
          ? (ip as { hostname?: { hostname?: string } }).hostname?.hostname
          : (ip as { hostname?: string }).hostname,
      ]
        .map((value) => (typeof value === "string" ? value.trim() : ""))
        .filter(Boolean)

      if (hostnameCandidates.length === 0) continue
      if (!ipIdToHostnames.has(ipIdKey)) ipIdToHostnames.set(ipIdKey, new Set())
      const hostSet = ipIdToHostnames.get(ipIdKey)!
      for (const hostname of hostnameCandidates) hostSet.add(hostname)
    }

    for (const portRow of portsRaw) {
      const ipId = (portRow as { ip_id?: number | string; ip?: { id?: number } })?.ip_id ?? (portRow as { ip?: { id?: number } })?.ip?.id
      if (ipId == null) continue
      const ipIdKey = String(ipId)
      const hostnames = ipIdToHostnames.get(ipIdKey)
      if (!hostnames || hostnames.size === 0) continue

      const portValueRaw =
        (portRow as { port?: number | string }).port != null
          ? String((portRow as { port?: number | string }).port)
          : typeof (portRow as { service_name?: string }).service_name === "string"
            ? (portRow as { service_name?: string }).service_name
            : typeof (portRow as { service?: string }).service === "string"
              ? (portRow as { service?: string }).service
              : ""
      const portValue = (portValueRaw ?? "").trim()
      if (!portValue) continue

      for (const hostname of hostnames) {
        if (!hostToPorts.has(hostname)) hostToPorts.set(hostname, new Set())
        hostToPorts.get(hostname)!.add(portValue)
      }
    }

    return hostToPorts
  }, [ipsRes?.data, portsRes?.data])

  const handleQuickFilterNavigate = useCallback(
    (targetType: string, filterKey: string, value: string) => {
      const normalizedValue = value.trim()
      if (!normalizedValue) return
      const params = new URLSearchParams()
      params.set("tab", targetType)
      params.append(`f_${filterKey}`, normalizedValue)
      router.push(`/cubesight/assets?${params.toString()}`)
    },
    [router],
  )

  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="w-full flex-1 md:ml-64">
        <TopHeader />
        <main className="p-4 sm:p-6">
          <Link href="/cubesight/assets?tab=hosts">
            <Button variant="ghost" className="mb-4 h-8 px-2 text-sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Hostnames
            </Button>
          </Link>

          {loading && (
            <div className="space-y-4">
              <Skeleton className="h-48 w-full rounded-2xl" />
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <Skeleton className="h-56 rounded-2xl" />
                <Skeleton className="h-56 rounded-2xl" />
                <Skeleton className="h-56 rounded-2xl" />
              </div>
            </div>
          )}

          {!loading && (error || !row) && (
            <div className="rounded-2xl border border-border/70 bg-card/50 py-16 text-center">
              <p className="text-sm font-medium text-foreground">{error || "Hostname not found"}</p>
              <Link href="/cubesight/assets?tab=hosts" className="mt-3 inline-block text-sm text-primary hover:underline">
                Return to hostnames list
              </Link>
            </div>
          )}

          {!loading && row && (
            <HostDetailView
              row={row}
              portsByHostname={portsByHostname}
              onQuickFilterNavigate={handleQuickFilterNavigate}
              canEdit={canEditAsset}
              canDelete={canRemoveAsset}
              canRequestRemoval={canRequestAssetRemoval}
              router={router}
            />
          )}
        </main>
      </div>
    </div>
  )
}
