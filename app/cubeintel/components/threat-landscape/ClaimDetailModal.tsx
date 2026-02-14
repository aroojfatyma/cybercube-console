"use client"

import { useState } from "react"
import Image from "next/image"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Loader2, X, Edit, Trash2, Sparkles } from "lucide-react"
import { format } from "date-fns"
import { fetchWithAuth } from "@/lib/utils"
import type { ClaimListItem } from "./types"

function formatPublishedDate(dateString: string): string {
  try {
    const date = new Date(dateString)
    return format(date, "yyyy-MM-dd HH:mm") + " UTC"
  } catch {
    return dateString
  }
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

function escapeHtml(text: string): string {
  if (!text) return ""
  const map: { [key: string]: string } = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }
  return text.replace(/[&<>"']/g, (char) => map[char])
}

function parseMarkdownBold(text: string): string {
  if (!text) return ""
  const escaped = escapeHtml(text)
  return escaped.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
}

function parseAIReport(report: string) {
  const sections: Record<string, string | undefined> = {}
  const execSummaryMatch = report.match(
    /(?:1\.\s*)?Executive Summary[:\-]?\s*([\s\S]+?)(?=\n\n|\n(?:2\.|Claim Details))/i
  )
  if (execSummaryMatch) sections.executiveSummary = execSummaryMatch[1].trim()
  const claimDetailsMatch = report.match(
    /(?:2\.\s*)?Claim Details[:\-]?\s*([\s\S]+?)(?=\n\n|\n(?:3\.|Victim Information))/i
  )
  if (claimDetailsMatch) sections.claimDetails = claimDetailsMatch[1].trim()
  const victimInfoMatch = report.match(
    /(?:3\.\s*)?Victim Information[:\-]?\s*([\s\S]+?)(?=\n\n|\n(?:4\.|Attack Type))/i
  )
  if (victimInfoMatch) sections.victimInformation = victimInfoMatch[1].trim()
  const attackTypeMatch = report.match(
    /(?:4\.\s*)?Attack Type and Technical Highlights[:\-]?\s*([\s\S]+?)(?=\n\n|\n(?:5\.|Assessment))/i
  )
  if (attackTypeMatch) sections.attackTypeAndTechnicalHighlights = attackTypeMatch[1].trim()
  const assessmentMatch = report.match(
    /(?:5\.\s*)?Assessment[:\-]?\s*([\s\S]+?)(?=\n\n|\n(?:6\.|Visibility))/i
  )
  if (assessmentMatch) sections.assessment = assessmentMatch[1].trim()
  const visibilityMatch = report.match(
    /(?:6\.\s*)?Visibility[:\-]?\s*([\s\S]+?)(?=\n\n|\n(?:7\.|Notes and Limitations))/i
  )
  if (visibilityMatch) sections.visibility = visibilityMatch[1].trim()
  const notesMatch = report.match(
    /(?:7\.\s*)?Notes and Limitations[:\-]?\s*([\s\S]+?)$/i
  )
  if (notesMatch) sections.notesAndLimitations = notesMatch[1].trim()
  return sections
}

export default function ClaimDetailModal({
  claim,
  onClose,
  onDeleted,
}: {
  claim: ClaimListItem | null
  onClose: () => void
  onDeleted?: () => void
}) {
  const [selectedClaimImages, setSelectedClaimImages] = useState<string[]>([])
  const [loadingImages, setLoadingImages] = useState(false)
  const [imageLoadError, setImageLoadError] = useState<string | null>(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [claimToDelete, setClaimToDelete] = useState<ClaimListItem | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [showAIReport, setShowAIReport] = useState(false)
  const [aiReportData, setAiReportData] = useState<{
    claim: ClaimListItem
    report: string
    generatedAt: string
  } | null>(null)
  const [generatingReport, setGeneratingReport] = useState(false)
  const [reportError, setReportError] = useState<string | null>(null)

  if (!claim) return null

  const handleLoadScreenshots = async () => {
    if (!claim.imageUuids?.length) return
    setLoadingImages(true)
    setSelectedClaimImages([])
    setImageLoadError(null)
    try {
      const imagePromises = claim.imageUuids.map(async (uuid) => {
        try {
          const response = await fetchWithAuth(`/api/threat/image?uuid=${uuid}`)
          if (!response.ok) return null
          const data = await response.json()
          if (data.image) {
            let imageData = data.image
            if (!imageData.startsWith("data:")) imageData = `data:image/png;base64,${imageData}`
            return imageData
          }
          return null
        } catch {
          return null
        }
      })
      const images = await Promise.all(imagePromises)
      const validImages = images.filter((img): img is string => img !== null)
      if (validImages.length === 0 && claim.imageUuids.length > 0) {
        setImageLoadError("Failed to load screenshots. They may not be available.")
      } else if (validImages.length < claim.imageUuids.length) {
        setImageLoadError(`Loaded ${validImages.length} of ${claim.imageUuids.length} screenshots.`)
      }
      setSelectedClaimImages(validImages)
    } catch {
      setImageLoadError("An error occurred while loading screenshots. Please try again.")
    } finally {
      setLoadingImages(false)
    }
  }

  const handleDelete = async () => {
    if (!claimToDelete) return
    setSaving(true)
    try {
      const response = await fetchWithAuth(`/api/threat/claim/${claimToDelete.id}`, {
        method: "DELETE",
      })
      if (response.ok) {
        setShowDeleteConfirm(false)
        setClaimToDelete(null)
        setDeleteError(null)
        onClose()
        onDeleted?.()
      } else {
        const errorData = await response.json()
        setDeleteError(errorData.error || "Failed to delete claim")
      }
    } catch (err: unknown) {
      setDeleteError(err instanceof Error ? err.message : "Failed to delete claim")
    } finally {
      setSaving(false)
    }
  }

  const handleAIReport = async () => {
    setGeneratingReport(true)
    setReportError(null)
    setShowAIReport(true)
    setAiReportData(null)
    try {
      const response = await fetchWithAuth("/api/ai/report", {
        method: "POST",
        body: JSON.stringify({ claimId: claim.id }),
      })
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to generate AI report")
      }
      const data = await response.json()
      setAiReportData({
        claim: data.claim,
        report: data.report,
        generatedAt: data.generatedAt,
      })
    } catch (err: unknown) {
      setReportError(err instanceof Error ? err.message : "Failed to generate AI report")
    } finally {
      setGeneratingReport(false)
    }
  }

  const parsed = aiReportData ? parseAIReport(aiReportData.report) : null
  const hasParsedSections =
    parsed &&
    (parsed.executiveSummary ||
      parsed.claimDetails ||
      parsed.victimInformation ||
      parsed.attackTypeAndTechnicalHighlights ||
      parsed.assessment ||
      parsed.visibility ||
      parsed.notesAndLimitations)

  return (
    <>
      {/* Claim Detail Modal */}
      <div
        className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
        onClick={onClose}
      >
        <Card
          className="bg-card border-border w-full max-w-4xl max-h-[90vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex-1">
              <div className="mb-2">
                <Badge className={getCategoryBadgeClass(claim.category)}>
                  {claim.category.toUpperCase()}
                </Badge>
              </div>
              <CardTitle className="text-xl font-bold mb-2">{claim.title}</CardTitle>
              <p className="text-sm text-muted-foreground">By: {claim.threatActor}</p>
              <p className="text-xs text-muted-foreground mt-1">
                Published: {formatPublishedDate(claim.publishedDate)}
              </p>
              {claim.source && (
                <p className="text-xs text-muted-foreground mt-1">
                  Source:{" "}
                  <span className="text-foreground">
                    {claim.source.charAt(0).toUpperCase() + claim.source.slice(1)}
                  </span>
                </p>
              )}
            </div>
            <Button variant="ghost" onClick={onClose} className="text-muted-foreground hover:text-foreground">
              <X className="w-4 h-4" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-6">
            {claim.content && (
              <div>
                <h3 className="text-sm font-medium mb-2">CLAIM CONTENT</h3>
                <p className="text-sm whitespace-pre-wrap">{claim.content}</p>
              </div>
            )}

            <div>
              <h3 className="text-sm font-medium mb-2">VICTIM INFORMATION</h3>
              <div className="space-y-3 text-sm">
                {claim.victimRegion && (
                  <div>
                    <div className="text-xs font-semibold text-muted-foreground mb-1">REGION</div>
                    <div>{claim.victimRegion}</div>
                  </div>
                )}
                {claim.victimIndustry && (
                  <div>
                    <div className="text-xs font-semibold text-muted-foreground mb-1">INDUSTRY</div>
                    <div>{claim.victimIndustry}</div>
                  </div>
                )}
                {claim.country && (
                  <div>
                    <div className="text-xs font-semibold text-muted-foreground mb-1">COUNTRY</div>
                    <div>{claim.country}</div>
                  </div>
                )}
                {claim.subregion && (
                  <div>
                    <div className="text-xs font-semibold text-muted-foreground mb-1">SUBREGION</div>
                    <div>{claim.subregion}</div>
                  </div>
                )}
                {claim.victimName && (
                  <div>
                    <div className="text-xs font-semibold text-muted-foreground mb-1">VICTIM NAME</div>
                    <div>{claim.victimName}</div>
                  </div>
                )}
                {claim.victimDomain && (
                  <div>
                    <div className="text-xs font-semibold text-muted-foreground mb-1">VICTIM DOMAIN</div>
                    <div>{claim.victimDomain}</div>
                  </div>
                )}
              </div>
            </div>

            {claim.claimUrl && (
              <div>
                <h3 className="text-sm font-medium mb-2">CLAIM URL</h3>
                <a
                  href={claim.claimUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-primary hover:underline break-all"
                >
                  {claim.claimUrl}
                </a>
              </div>
            )}

            {claim.tags && claim.tags.length > 0 && (
              <div>
                <h3 className="text-sm font-medium mb-2">TAGS</h3>
                <div className="flex flex-wrap gap-2">
                  {claim.tags.map((tag, index) => (
                    <Badge key={index} variant="outline" className="text-xs">
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {claim.imageUuids && claim.imageUuids.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-medium">SCREENSHOT</h3>
                  {selectedClaimImages.length === 0 && !loadingImages && !imageLoadError && (
                    <Button onClick={handleLoadScreenshots} className="text-xs" size="sm">
                      Load Screenshot
                    </Button>
                  )}
                </div>
                {loadingImages ? (
                  <div className="w-full h-96 flex items-center justify-center bg-muted rounded-lg">
                    <Loader2 className="w-8 h-8 animate-spin text-primary" />
                  </div>
                ) : imageLoadError ? (
                  <div className="w-full h-48 flex flex-col items-center justify-center bg-muted rounded-lg space-y-2">
                    <p className="text-sm text-destructive">{imageLoadError}</p>
                    {selectedClaimImages.length > 0 && (
                      <p className="text-xs text-muted-foreground">Partial images loaded below</p>
                    )}
                  </div>
                ) : selectedClaimImages.length > 0 ? (
                  <div className="space-y-4">
                    {selectedClaimImages.map((imageData, index) => (
                      <div
                        key={index}
                        className="w-full h-96 relative rounded-lg overflow-hidden bg-muted"
                      >
                        <Image
                          src={imageData}
                          alt={`${claim.title} - Screenshot ${index + 1}`}
                          fill
                          className="object-contain"
                          unoptimized
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="w-full h-48 flex items-center justify-center bg-muted rounded-lg">
                    <p className="text-sm text-muted-foreground">
                      Click &quot;Load Screenshot&quot; to view images
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="flex gap-2 pt-4 border-t border-border">
              <Button
                variant="outline"
                onClick={() => {}}
                disabled={!claim.isManual || saving}
              >
                <Edit className="w-4 h-4 mr-2" />
                Edit Claim
              </Button>
              <Button
                variant="outline"
                className="border-destructive text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => {
                  setClaimToDelete(claim)
                  setDeleteError(null)
                  setShowDeleteConfirm(true)
                }}
                disabled={!claim.isManual || saving}
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Delete Claim
              </Button>
              <Button variant="outline" onClick={handleAIReport} disabled={generatingReport}>
                {generatingReport ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 mr-2" />
                    AI Report
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Delete Confirmation */}
      {showDeleteConfirm && claimToDelete && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[60]">
          <Card className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <CardHeader>
              <CardTitle>Delete Claim</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Are you sure you want to delete the claim &quot;{claimToDelete.title}&quot;? This
                action cannot be undone.
              </p>
              {deleteError && (
                <p className="text-sm text-destructive">{deleteError}</p>
              )}
              <div className="flex gap-2 pt-4">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    setShowDeleteConfirm(false)
                    setClaimToDelete(null)
                    setDeleteError(null)
                  }}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button
                  className="flex-1 bg-destructive hover:bg-destructive/90 text-destructive-foreground"
                  onClick={handleDelete}
                  disabled={saving}
                >
                  {saving ? "Deleting..." : "Delete"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* AI Report Modal */}
      {showAIReport && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[70]"
          onClick={() => {
            setShowAIReport(false)
            setAiReportData(null)
            setReportError(null)
          }}
        >
          <Card
            className="bg-card border-border w-full max-w-5xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader className="flex flex-row items-center justify-between border-b border-border">
              <div className="flex-1">
                <div className="flex flex-col items-center mb-4">
                  <h2 className="text-xl font-bold tracking-wider">THREAT INTELLIGENCE REPORT</h2>
                  {aiReportData && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Generated: {formatPublishedDate(aiReportData.generatedAt)}
                    </p>
                  )}
                </div>
              </div>
              <Button
                variant="ghost"
                onClick={() => {
                  setShowAIReport(false)
                  setAiReportData(null)
                  setReportError(null)
                }}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-6 p-6">
              {generatingReport ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Loader2 className="w-12 h-12 animate-spin text-primary mb-4" />
                  <p className="text-muted-foreground">Generating AI Report...</p>
                </div>
              ) : reportError ? (
                <div className="bg-destructive/10 border border-destructive rounded-lg p-4">
                  <p className="text-destructive text-sm">{reportError}</p>
                  <Button
                    variant="outline"
                    className="mt-4 border-destructive text-destructive hover:bg-destructive/10"
                    onClick={() => {
                      setReportError(null)
                      handleAIReport()
                    }}
                  >
                    Try Again
                  </Button>
                </div>
              ) : aiReportData ? (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-sm font-medium tracking-wider mb-3">CLAIM OVERVIEW</h3>
                    <div className="bg-muted/50 rounded-lg p-4 space-y-2">
                      <p className="text-sm">{aiReportData.claim.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {aiReportData.claim.category} · {aiReportData.claim.threatActor}
                      </p>
                    </div>
                  </div>
                  <div>
                    <h3 className="text-sm font-medium tracking-wider mb-3">CLAIM CONTENT</h3>
                    <div className="bg-muted/50 rounded-lg p-4">
                      <p className="text-sm whitespace-pre-wrap">{aiReportData.claim.content}</p>
                    </div>
                  </div>
                  <div className="border-t border-border pt-6">
                    <h3 className="text-lg font-bold tracking-wider mb-4 flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-primary" />
                      AI-POWERED ANALYSIS
                    </h3>
                    {hasParsedSections && parsed ? (
                      <div className="space-y-6">
                        {parsed.executiveSummary && (
                          <div>
                            <h4 className="text-sm font-medium mb-2">EXECUTIVE SUMMARY</h4>
                            <div
                              className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary text-sm leading-relaxed"
                              dangerouslySetInnerHTML={{
                                __html: parseMarkdownBold(parsed.executiveSummary),
                              }}
                            />
                          </div>
                        )}
                        {parsed.claimDetails && (
                          <div>
                            <h4 className="text-sm font-medium mb-2">CLAIM DETAILS</h4>
                            <div
                              className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary text-sm leading-relaxed whitespace-pre-wrap"
                              dangerouslySetInnerHTML={{
                                __html: parseMarkdownBold(parsed.claimDetails),
                              }}
                            />
                          </div>
                        )}
                        {parsed.victimInformation && (
                          <div>
                            <h4 className="text-sm font-medium mb-2">VICTIM INFORMATION</h4>
                            <div
                              className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary text-sm leading-relaxed"
                              dangerouslySetInnerHTML={{
                                __html: parseMarkdownBold(parsed.victimInformation),
                              }}
                            />
                          </div>
                        )}
                        {parsed.attackTypeAndTechnicalHighlights && (
                          <div>
                            <h4 className="text-sm font-medium mb-2">ATTACK TYPE AND TECHNICAL HIGHLIGHTS</h4>
                            <div
                              className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary text-sm leading-relaxed"
                              dangerouslySetInnerHTML={{
                                __html: parseMarkdownBold(parsed.attackTypeAndTechnicalHighlights),
                              }}
                            />
                          </div>
                        )}
                        {parsed.assessment && (
                          <div>
                            <h4 className="text-sm font-medium mb-2">ASSESSMENT</h4>
                            <div
                              className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary text-sm leading-relaxed"
                              dangerouslySetInnerHTML={{
                                __html: parseMarkdownBold(parsed.assessment),
                              }}
                            />
                          </div>
                        )}
                        {parsed.visibility && (
                          <div>
                            <h4 className="text-sm font-medium mb-2">VISIBILITY</h4>
                            <div
                              className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary text-sm leading-relaxed"
                              dangerouslySetInnerHTML={{
                                __html: parseMarkdownBold(parsed.visibility),
                              }}
                            />
                          </div>
                        )}
                        {parsed.notesAndLimitations && (
                          <div>
                            <h4 className="text-sm font-medium mb-2">NOTES AND LIMITATIONS</h4>
                            <div
                              className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary text-sm leading-relaxed"
                              dangerouslySetInnerHTML={{
                                __html: parseMarkdownBold(parsed.notesAndLimitations),
                              }}
                            />
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="bg-muted/50 rounded-lg p-4">
                        <p className="text-sm whitespace-pre-wrap leading-relaxed">
                          {aiReportData.report}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      )}
    </>
  )
}
