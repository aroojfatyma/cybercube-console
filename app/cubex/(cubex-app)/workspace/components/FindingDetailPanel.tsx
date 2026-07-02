"use client"

import { useEffect, useRef } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { X } from "lucide-react"
import {
  DetailRow,
  getDomainWatchDetailContext,
  renderDetailList,
} from "../utils/domain-watch-detail-utils"

type Finding = any

type FindingDetailPanelProps = {
  isOpen: boolean
  onClose: () => void
  finding: Finding | null
  isLoadingDomainDetails: boolean
  domainDetails: any
  reportedBy?: string | null
  getTagColor?: (tag: string) => string | undefined
}

export function FindingDetailPanel({
  isOpen,
  onClose,
  finding,
  isLoadingDomainDetails,
  domainDetails,
  reportedBy = null,
  getTagColor,
}: FindingDetailPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen) return

    const handleClickOutside = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        onClose()
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  const isDomainWatch = finding?.section === "Domain Watch"
  const domainContext = isDomainWatch ? getDomainWatchDetailContext(finding, domainDetails) : null

  return (
    <div
      ref={panelRef}
      className={`fixed right-0 top-0 z-40 h-full w-full max-w-xl border-l border-border bg-background/95 shadow-2xl backdrop-blur transition-transform duration-300 ${
        isOpen ? "translate-x-0" : "translate-x-full"
      } ${isOpen ? "pointer-events-auto" : "pointer-events-none"}`}
      role="dialog"
      aria-modal="false"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-border p-4">
          <div className="flex-1 min-w-0">
            <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Finding Panel</p>
            <p className="text-sm font-semibold text-foreground break-words">
              {finding ? (isDomainWatch ? domainContext?.domain || finding.title : finding.title) : "Select a finding"}
            </p>
            {finding && <p className="text-xs text-muted-foreground">ID {finding.id}</p>}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {!finding ? (
            <div className="rounded-lg border border-dashed border-border bg-muted/30 p-4 text-xs text-muted-foreground">
              Select a finding in the table to review details.
            </div>
          ) : isLoadingDomainDetails && finding.section === "Domain Watch" ? (
            <div className="rounded-lg border border-dashed border-border bg-muted/30 p-4 text-xs text-muted-foreground">
              Loading domain details...
            </div>
          ) : (
            <>
              {!isDomainWatch && (
              <Card className="border border-border bg-card/60">
                <CardHeader className="space-y-1">
                  <CardTitle className="text-base">Evidence</CardTitle>
                  <p className="text-xs text-muted-foreground">{finding.evidence?.text || "No evidence text"}</p>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-2">
                  {finding.evidence?.screenshots?.map((src: string, index: number) => (
                    <div
                      key={`${finding.id}-shot-${index}`}
                      className="overflow-hidden rounded-md border"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt="Evidence screenshot"
                        className="h-24 w-full object-cover"
                        loading="lazy"
                      />
                    </div>
                  )) || (
                    <div className="col-span-2 text-xs text-muted-foreground">No screenshots available</div>
                  )}
                </CardContent>
              </Card>
              )}

              <Card className="border border-border bg-card/60">
                <CardHeader className="space-y-1">
                  <CardTitle className="text-base">{isDomainWatch ? "Overview" : "Metadata"}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs text-muted-foreground">
                  {(finding.url || domainContext?.domain) && (
                    <div className="flex flex-col gap-1">
                      <span>{isDomainWatch ? "Domain" : "URL"}</span>
                      <span className="font-medium text-foreground break-words break-all">
                        {isDomainWatch ? domainContext?.domain : finding.url}
                      </span>
                    </div>
                  )}
                  {finding.subsection === "Exposed Emails" && (
                    <div className="flex items-center justify-between">
                      <span>Email</span>
                      <span className="font-medium text-foreground">
                        {finding.email !== null && finding.email !== undefined && finding.email.trim() 
                          ? finding.email 
                          : "N/A"}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span>Platform</span>
                    <span className="font-medium text-foreground">{finding.metadata?.platform || "N/A"}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Finding type</span>
                    <span className="font-medium text-foreground">{finding.metadata?.type || "N/A"}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Source</span>
                    <span className="font-medium text-foreground">{finding.source || "N/A"}</span>
                  </div>
                  {isDomainWatch && domainContext && (
                    <>
                      <DetailRow label="First seen" value={domainContext.firstSeen} />
                      <DetailRow label="Last seen" value={domainContext.lastSeen} />
                      <DetailRow label="Source count" value={String(domainContext.sourceCount ?? 0)} />
                      <DetailRow label="Detection" value={domainContext.detectionMechanism} />
                    </>
                  )}
                  {reportedBy && (
                    <div className="flex items-center justify-between">
                      <span>Reported By</span>
                      <span className="font-medium text-foreground">{reportedBy}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span>Created</span>
                    <span className="font-medium text-foreground">{finding.created || "N/A"}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Last modified</span>
                    <span className="font-medium text-foreground">{finding.modified || "N/A"}</span>
                  </div>
                  {finding.subsection === "Clone Site" && (
                    <div className="flex items-center justify-between">
                      <span>Similarity %</span>
                      <span className="font-medium text-foreground">
                        {finding.similarityPercent !== null && finding.similarityPercent !== undefined 
                          ? `${finding.similarityPercent}%` 
                          : "N/A"}
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="border border-border bg-card/60">
                <CardHeader className="space-y-1">
                  <CardTitle className="text-base">Analyst Notes</CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  {finding.notes || domainDetails?.notes || "No notes available"}
                </CardContent>
              </Card>

              {isDomainWatch && domainContext && (
                <>
                  {(domainContext.riskScore != null || domainContext.riskLevel || domainContext.scoreReasons.length > 0) && (
                    <Card className="border border-border bg-card/60">
                      <CardHeader className="space-y-1">
                        <CardTitle className="text-base">Risk scoring</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2 text-xs text-muted-foreground">
                        <DetailRow
                          label="Score"
                          value={
                            domainContext.riskScore != null
                              ? `${domainContext.riskScore}${domainContext.riskLevel ? ` (${domainContext.riskLevel})` : ""}`
                              : domainContext.riskLevel
                          }
                        />
                        <DetailRow label="Matched keyword" value={domainContext.matchedKeyword} />
                        <DetailRow label="Generated query" value={domainContext.generatedQuery} />
                        {domainContext.scoreReasons.length > 0 && (
                          <div className="space-y-1">
                            <span>Reasons</span>
                            <ul className="list-disc space-y-1 pl-4 text-foreground">
                              {domainContext.scoreReasons.map((reason) => (
                                <li key={reason}>{reason}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )}

                  <Card className="border border-border bg-card/60">
                    <CardHeader className="space-y-1">
                      <CardTitle className="text-base">Network</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 text-xs text-muted-foreground">
                      <DetailRow label="IP" value={domainContext.ip} />
                      <DetailRow label="ASN" value={domainContext.asn} />
                      <DetailRow label="ASN name" value={domainContext.asnName} />
                      <DetailRow label="Country" value={domainContext.country} />
                    </CardContent>
                  </Card>

                  <Card className="border border-border bg-card/60">
                    <CardHeader className="space-y-1">
                      <CardTitle className="text-base">DNS & records</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 text-xs text-muted-foreground">
                      {renderDetailList("Nameservers", domainContext.nameserver)}
                      {renderDetailList("DNS records", domainContext.dnsRecords)}
                      {renderDetailList("MX", domainContext.mx)}
                      {renderDetailList("CNAME", domainContext.cname)}
                      {domainContext.nameserver.length === 0 &&
                        domainContext.dnsRecords.length === 0 &&
                        domainContext.mx.length === 0 &&
                        domainContext.cname.length === 0 && (
                          <span>No DNS details available</span>
                        )}
                    </CardContent>
                  </Card>

                  {(domainContext.sources.length > 0 || domainContext.domainWords.length > 0) && (
                    <Card className="border border-border bg-card/60">
                      <CardHeader className="space-y-1">
                        <CardTitle className="text-base">Sources & words</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3 text-xs text-muted-foreground">
                        {renderDetailList("Sources", domainContext.sources)}
                        {renderDetailList("Domain words", domainContext.domainWords)}
                      </CardContent>
                    </Card>
                  )}
                </>
              )}

              {domainDetails && finding.section === "Domain Watch" && (
                <>
                  {domainDetails.whois && (
                    <Card className="border border-border bg-card/60">
                      <CardHeader className="space-y-1">
                        <CardTitle className="text-base">WHOIS</CardTitle>
                      </CardHeader>
                      <CardContent className="text-xs text-muted-foreground">
                        {typeof domainDetails.whois === "string" ? (
                          <div className="font-mono break-all">{domainDetails.whois}</div>
                        ) : (
                          <div className="space-y-2">
                            {domainDetails.whois.registrar && (
                              <div className="flex justify-between">
                                <span>Registrar:</span>
                                <span className="font-medium text-foreground">{domainDetails.whois.registrar}</span>
                              </div>
                            )}
                            {domainDetails.whois.registrant && (
                              <div className="flex justify-between">
                                <span>Registrant:</span>
                                <span>{domainDetails.whois.registrant}</span>
                              </div>
                            )}
                            {domainDetails.whois.registrantEmail && (
                              <div className="flex justify-between">
                                <span>Email:</span>
                                <span className="font-mono">{domainDetails.whois.registrantEmail}</span>
                              </div>
                            )}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )}

                  {domainDetails.certificate && (
                    <Card className="border border-border bg-card/60">
                      <CardHeader className="space-y-1">
                        <CardTitle className="text-base">Certificate</CardTitle>
                      </CardHeader>
                      <CardContent className="text-xs text-muted-foreground">
                        {typeof domainDetails.certificate === "string" ? (
                          <div className="font-mono break-all">{domainDetails.certificate}</div>
                        ) : (
                          <div className="space-y-2">
                            {domainDetails.certificate.issuer && (
                              <div className="flex justify-between">
                                <span>Issuer:</span>
                                <span>{domainDetails.certificate.issuer}</span>
                              </div>
                            )}
                            {domainDetails.certificate.validTo && (
                              <div className="flex justify-between">
                                <span>Valid To:</span>
                                <span>{new Date(domainDetails.certificate.validTo).toLocaleDateString()}</span>
                              </div>
                            )}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )}
                </>
              )}

              {isDomainWatch && domainContext && domainContext.sourceTags.length > 0 && (
                <Card className="border border-border bg-card/60">
                  <CardHeader className="space-y-1">
                    <CardTitle className="text-base">Domain Tags</CardTitle>
                    <p className="text-xs text-muted-foreground">Imported from domain discovery</p>
                  </CardHeader>
                  <CardContent className="flex flex-wrap gap-2">
                    {domainContext.sourceTags.map((tag) => (
                      <Badge key={tag} variant="secondary" className="font-mono text-[11px]">
                        {tag}
                      </Badge>
                    ))}
                  </CardContent>
                </Card>
              )}

              <Card className="border border-border bg-card/60">
                <CardHeader className="space-y-1">
                  <CardTitle className="text-base">{isDomainWatch ? "CubeX Tags" : "Tags"}</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  {(() => {
                    const tags = (
                      isDomainWatch && domainContext
                        ? domainContext.tags
                        : Array.isArray(finding.metadata?.tags)
                          ? finding.metadata.tags
                          : Array.isArray(finding.tags)
                            ? finding.tags
                            : []
                    )
                      .map((tag: unknown) => String(tag || "").trim())
                      .filter((tag: string) => tag.length > 0)
                    if (tags.length === 0) {
                      return (
                        <span className="text-xs text-muted-foreground">
                          {isDomainWatch ? "No CubeX tags" : "No tags"}
                        </span>
                      )
                    }
                    return tags.map((tag: string) => (
                      <Badge key={tag} variant="outline" className="gap-1">
                        <span
                          className="inline-block h-2 w-2 rounded-full"
                          style={{ backgroundColor: getTagColor?.(tag) || "currentColor" }}
                        />
                        {tag}
                      </Badge>
                    ))
                  })()}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
