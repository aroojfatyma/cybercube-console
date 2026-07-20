"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import type { AssetRow } from "@/app/cubesight/(cubesight-app)/assets/page"
import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { ThirdPartyDetailView } from "@/components/cubesight/assets/third-party-view"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useAssets } from "@/hooks/use-assets"
import { useOrganizations } from "@/hooks/use-organizations"
import { usePermissions } from "@/hooks/use-permissions"
import { transformAssets } from "@/lib/asset-transform"

export default function ThirdPartyWebsiteDetailPage() {
  const params = useParams()
  const router = useRouter()
  const websiteId = params?.id as string
  const { organizations, selectedOrganization } = useOrganizations()
  const { can } = usePermissions()

  const [row, setRow] = useState<AssetRow | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const { getOne } = useAssets({ assetType: "thirdPartyWebsites", enabled: false })

  const canEditAsset = can("CubeSight", "Assets", "Edit asset")
  const canRemoveAsset = can("CubeSight", "Assets", "Remove asset")
  const canRequestAssetRemoval = can("CubeSight", "Assets", "Request asset removal")

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      if (!websiteId) {
        setError("Invalid third-party website id")
        setLoading(false)
        return
      }

      setLoading(true)
      setError(null)
      try {
        const asset = await getOne(parseInt(websiteId, 10))
        if (cancelled) return
        if (!asset) {
          setError("Third-party website not found")
          setRow(null)
          return
        }

        const orgName = selectedOrganization?.name || organizations[0]?.name || "Unknown"
        const transformed = transformAssets([asset], "thirdPartyWebsites", orgName)[0] as AssetRow
        setRow(transformed)
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load third-party website")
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
  }, [websiteId, getOne, organizations, selectedOrganization?.name])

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

  const handleViewComparison = useCallback(() => {
    router.push("/cubesight/assets?tab=thirdPartyWebsites")
  }, [router])

  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="w-full flex-1 md:ml-64">
        <TopHeader />
        <main className="p-4 sm:p-6">
          <Link href="/cubesight/assets?tab=thirdPartyWebsites">
            <Button variant="ghost" className="mb-4 h-8 px-2 text-sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Third-Party Websites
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
              <p className="text-sm font-medium text-foreground">{error || "Third-party website not found"}</p>
              <Link
                href="/cubesight/assets?tab=thirdPartyWebsites"
                className="mt-3 inline-block text-sm text-primary hover:underline"
              >
                Return to Third-Party Websites list
              </Link>
            </div>
          )}

          {!loading && row && (
            <ThirdPartyDetailView
              row={row}
              onQuickFilterNavigate={handleQuickFilterNavigate}
              onViewComparison={handleViewComparison}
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
