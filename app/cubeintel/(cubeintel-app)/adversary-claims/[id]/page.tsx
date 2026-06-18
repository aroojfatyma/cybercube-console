"use client"

import Image from "next/image"
import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { useParams } from "next/navigation"
import { format } from "date-fns"
import { ExternalLink, Loader2 } from "lucide-react"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { fetchWithAuth } from "@/lib/utils"
import { CubeIntelEditorialGuard } from "@/components/cubeintel/cubeintel-permission-guard"

type ClaimDetails = {
  id: string
  title: string
  category: string
  threatActor: string
  content: string
  publishedDate: string
  victimRegion?: string
  victimIndustry?: string
  victimName?: string
  victimDomain?: string
  country?: string
  subregion?: string
  imageUuids?: string[]
  tags?: string[]
  source?: string
  claimUrl?: string
  isManual?: boolean
}

function getCategoryBadgeClass(category: string): string {
  const lower = category.toLowerCase()
  if (lower.includes("ransomware")) return "bg-red-500"
  if (lower.includes("data breach")) return "bg-orange-500"
  if (lower.includes("data leak")) return "bg-amber-500"
  if (lower.includes("malware")) return "bg-yellow-500"
  if (lower.includes("ddos")) return "bg-purple-500"
  if (lower.includes("phishing")) return "bg-blue-500"
  if (lower.includes("defacement")) return "bg-cyan-500"
  if (lower.includes("combo list")) return "bg-pink-500"
  if (lower.includes("logs")) return "bg-indigo-500"
  if (lower.includes("alert")) return "bg-green-500"
  if (lower.includes("initial access")) return "bg-violet-500"
  return "bg-neutral-600"
}

function formatPublishedDate(dateString: string): string {
  try {
    return `${format(new Date(dateString), "yyyy-MM-dd HH:mm")} UTC`
  } catch {
    return dateString
  }
}

function DetailRow({ label, value }: { label: string; value?: string }) {
  if (!value) return null
  return (
    <div>
      <div className="text-xs font-semibold text-muted-foreground mb-1">{label}</div>
      <div>{value}</div>
    </div>
  )
}

function ClaimDetailsPageContent() {
  const params = useParams<{ id: string }>()
  const claimId = Array.isArray(params?.id) ? params.id[0] : params?.id
  const [claim, setClaim] = useState<ClaimDetails | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedClaimImages, setSelectedClaimImages] = useState<string[]>([])
  const [loadingImages, setLoadingImages] = useState(false)
  const [imageLoadError, setImageLoadError] = useState<string | null>(null)

  useEffect(() => {
    if (!claimId) return

    let cancelled = false

    const loadClaim = async () => {
      setLoading(true)
      setError(null)
      setClaim(null)
      setSelectedClaimImages([])
      setImageLoadError(null)

      try {
        const response = await fetchWithAuth(`/api/threat/claim/${encodeURIComponent(claimId)}`)
        const data = await response.json().catch(() => ({}))

        if (!response.ok) {
          throw new Error(data.error || "Failed to load claim details")
        }

        if (!cancelled) {
          setClaim((data as { data?: ClaimDetails }).data ?? null)
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load claim details")
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void loadClaim()

    return () => {
      cancelled = true
    }
  }, [claimId])

  useEffect(() => {
    if (!claim?.imageUuids?.length) return

    let cancelled = false

    const loadScreenshots = async () => {
      setLoadingImages(true)
      setImageLoadError(null)

      try {
        const images = await Promise.all(
          claim.imageUuids!.map(async (uuid) => {
            try {
              const response = await fetchWithAuth(`/api/threat/image?uuid=${encodeURIComponent(uuid)}`)
              if (!response.ok) return null
              const data = await response.json()
              if (!data.image) return null
              return data.image.startsWith("data:") ? data.image : `data:image/png;base64,${data.image}`
            } catch {
              return null
            }
          })
        )

        if (cancelled) return

        const validImages = images.filter((image): image is string => Boolean(image))
        setSelectedClaimImages(validImages)

        if (validImages.length === 0) {
          setImageLoadError("Screenshot is not available.")
        } else if (validImages.length < claim.imageUuids!.length) {
          setImageLoadError(`Loaded ${validImages.length} of ${claim.imageUuids!.length} screenshots.`)
        }
      } catch {
        if (!cancelled) {
          setImageLoadError("Failed to load screenshots.")
        }
      } finally {
        if (!cancelled) {
          setLoadingImages(false)
        }
      }
    }

    void loadScreenshots()

    return () => {
      cancelled = true
    }
  }, [claim])

  const pageActions = useMemo(
    () => (
      <div className="flex items-center gap-2">
        <Button asChild size="sm" variant="outline" className="bg-transparent">
          <Link href="/cubeintel/adversary-claims">Back to claims</Link>
        </Button>
        {claim?.claimUrl ? (
          <Button asChild size="sm" variant="outline" className="bg-transparent">
            <a href={claim.claimUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="mr-2 h-4 w-4" />
              Open source
            </a>
          </Button>
        ) : null}
      </div>
    ),
    [claim?.claimUrl]
  )

  if (loading) {
    return (
      <div className="space-y-6">
        <CubeIntelPageHeader
          title="Claim Details"
          description="Single source of truth for adversary claim evidence."
        />
        <Card>
          <CardContent className="flex min-h-[240px] items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </CardContent>
        </Card>
      </div>
    )
  }

  if (error || !claim) {
    return (
      <div className="space-y-6">
        <CubeIntelPageHeader
          title="Claim Details"
          description="Single source of truth for adversary claim evidence."
          actions={pageActions}
        />
        <Card>
          <CardContent className="space-y-3 pt-6">
            <p className="text-sm text-destructive">{error || "Claim not found."}</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <CubeIntelPageHeader
        title="Claim Details"
        description="Single source of truth for adversary claim evidence."
        actions={pageActions}
      />

      <Card>
        <CardContent className="space-y-6 pt-6">
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {claim.category ? (
                <Badge className={getCategoryBadgeClass(claim.category)}>{claim.category.toUpperCase()}</Badge>
              ) : null}
              {claim.isManual ? <Badge variant="outline">Manual</Badge> : null}
            </div>
            <h2 className="text-2xl font-semibold text-foreground">{claim.title}</h2>
            <div className="mt-2 space-y-1 text-sm text-muted-foreground">
              <p>By: {claim.threatActor || "Unknown"}</p>
              <p>Published: {formatPublishedDate(claim.publishedDate)}</p>
              {claim.source ? (
                <p>
                  Source: <span className="text-foreground">{claim.source}</span>
                </p>
              ) : null}
            </div>
          </div>

          {claim.content ? (
            <div>
              <h3 className="text-sm font-medium mb-2">CLAIM CONTENT</h3>
              <p className="text-sm whitespace-pre-wrap text-muted-foreground">{claim.content}</p>
            </div>
          ) : null}

          <div>
            <h3 className="text-sm font-medium mb-3">VICTIM INFORMATION</h3>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 text-sm">
              <DetailRow label="REGION" value={claim.victimRegion} />
              <DetailRow label="INDUSTRY" value={claim.victimIndustry} />
              <DetailRow label="COUNTRY" value={claim.country} />
              <DetailRow label="SUBREGION" value={claim.subregion} />
              <DetailRow label="VICTIM NAME" value={claim.victimName} />
              <DetailRow label="VICTIM DOMAIN" value={claim.victimDomain} />
            </div>
          </div>

          {claim.tags?.length ? (
            <div>
              <h3 className="text-sm font-medium mb-2">TAGS</h3>
              <div className="flex flex-wrap gap-2">
                {claim.tags.map((tag) => (
                  <Badge key={tag} variant="outline" className="text-xs">
                    {tag}
                  </Badge>
                ))}
              </div>
            </div>
          ) : null}

          <div>
            <h3 className="text-sm font-medium mb-2">SCREENSHOTS</h3>
            {loadingImages ? (
              <div className="flex h-48 items-center justify-center rounded-lg bg-muted">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : selectedClaimImages.length > 0 ? (
              <div className="space-y-4">
                {selectedClaimImages.map((imageData, index) => (
                  <div key={`${claim.id}-image-${index}`} className="relative h-96 overflow-hidden rounded-lg bg-muted">
                    <Image
                      src={imageData}
                      alt={`${claim.title} screenshot ${index + 1}`}
                      fill
                      className="object-contain"
                      unoptimized
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex h-48 items-center justify-center rounded-lg bg-muted">
                <p className="text-sm text-muted-foreground">{imageLoadError || "Screenshot is not available."}</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default function ClaimDetailsPage() {
  return (
    <CubeIntelEditorialGuard>
      <ClaimDetailsPageContent />
    </CubeIntelEditorialGuard>
  )
}
