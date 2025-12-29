"use client"

import type { AssetListRow } from "@/types/assets"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Activity, Globe, Network, Server, Shield, X } from "lucide-react"

interface AssetDetailPanelProps {
  asset: AssetListRow
  onClose: () => void
}

export function AssetDetailPanel({ asset, onClose }: AssetDetailPanelProps) {
  const { detail } = asset
  const subdomain = detail.subdomain
  const dnsEntries = Object.entries(subdomain.dns).filter(([, values]) => values.length > 0)
  const technologies = new Set<string>()
  subdomain.services.forEach((svc) => {
    svc.http?.technologies.forEach((tech) => technologies.add(tech))
    if (svc.service) technologies.add(svc.service.toUpperCase())
  })

  return (
    <div className="fixed right-0 top-0 z-50 h-screen w-[640px] border-l border-border bg-card shadow-2xl">
      <div className="sticky top-0 flex items-center justify-between border-b border-border bg-card/95 px-6 py-4 backdrop-blur">
        <div>
          <p className="text-xs uppercase text-muted-foreground">{asset.organization}</p>
          <h2 className="text-xl font-semibold text-balance">{asset.name}</h2>
          <p className="text-sm text-muted-foreground">Category: {asset.category}</p>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="h-[calc(100vh-64px)] overflow-y-auto px-6 py-6">
        <div className="space-y-6 pb-10">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Overview</CardTitle>
              <CardDescription>Asset metadata and discovery info</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <InfoRow label="Host" value={subdomain.host} />
              <Separator />
              <InfoRow label="Primary Domain" value={asset.domain} />
              <Separator />
              <InfoRow label="IP Addresses" value={subdomain.ips.join(", ") || "N/A"} mono />
              <Separator />
              <InfoRow label="Risk Score" value={asset.riskScore.toString()} emphasis />
              <Separator />
              <InfoRow label="Category" value={asset.category.toUpperCase()} />
              <Separator />
              {detail.service && <InfoRow label="Port" value={`${detail.service.port} (${detail.service.service ?? "Service"})`} />}
              {detail.service && (
                <>
                  <Separator />
                  <InfoRow label="Protocol" value={detail.service.protocol.toUpperCase()} />
                </>
              )}
              {detail.ip && (
                <>
                  <Separator />
                  <InfoRow label="Endpoint" value={detail.ip} mono />
                </>
              )}
              {asset.tags.length > 0 && (
                <>
                  <Separator />
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-muted-foreground">Tags</p>
                    {asset.tags.map((tag) => (
                      <Badge key={tag} variant="outline" className="text-xs uppercase">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {dnsEntries.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Globe className="h-4 w-4" />
                  DNS Records
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {dnsEntries.map(([type, values]) => (
                  <div key={type}>
                    <p className="text-xs uppercase text-muted-foreground">{type}</p>
                    <p className="font-mono text-sm">{values.join(", ")}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Server className="h-4 w-4" />
                Ports & Services
              </CardTitle>
              <CardDescription>Discovered services on this asset</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {subdomain.services.length === 0 && <p className="text-sm text-muted-foreground">No services detected.</p>}
              {subdomain.services.map((svc) => (
                <div
                  key={`${svc.port}-${svc.service ?? "svc"}`}
                  className="rounded-md border border-border p-3 text-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold">
                      {svc.port} / {svc.protocol.toUpperCase()}
                    </span>
                    <Badge variant="outline">{svc.service ?? "Service"}</Badge>
                  </div>
                  {svc.banner && <p className="mt-1 text-xs text-muted-foreground">{svc.banner}</p>}
                  {svc.http?.statusCode && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      HTTP {svc.http.statusCode} {svc.http.title ? `• ${svc.http.title}` : ""}
                    </p>
                  )}
                  {svc.tls && (
                    <p className="text-xs text-muted-foreground">
                      TLS Issuer: {svc.tls.issuer ?? "Unknown"} · Protocols: {svc.tls.protocols.join(", ")}
                    </p>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Network className="h-4 w-4" />
                Technologies
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {technologies.size > 0 ? (
                [...technologies].map((tech) => (
                  <Badge key={tech} variant="outline">
                    {tech}
                  </Badge>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No technologies fingerprinted.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Shield className="h-4 w-4" />
                Issues
              </CardTitle>
              <CardDescription>Findings tied to this asset</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {subdomain.issues.length === 0 && <p className="text-sm text-muted-foreground">No issues recorded.</p>}
              {subdomain.issues.map((issue) => (
                <div key={issue.id} className="rounded-md border border-border p-3 text-sm">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-foreground">{issue.title}</p>
                    <Badge
                      variant={
                        issue.severity === "Critical"
                          ? "destructive"
                          : issue.severity === "High"
                            ? "secondary"
                            : "outline"
                      }
                    >
                      {issue.severity}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{issue.remediation}</p>
                  {issue.evidence && <p className="text-xs text-muted-foreground">Evidence: {issue.evidence}</p>}
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Activity className="h-4 w-4" />
                Cloud Exposures
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {subdomain.cloudExposures.length === 0 && (
                <p className="text-sm text-muted-foreground">No cloud exposures detected.</p>
              )}
              {subdomain.cloudExposures.map((exposure, index) => (
                <div key={`${exposure.bucket}-${index}`} className="rounded-md border border-border p-3 text-sm">
                  <p className="font-medium">{exposure.bucket}</p>
                  <p className="text-xs text-muted-foreground">
                    Type: {exposure.type.toUpperCase()} · Accessible: {exposure.accessible ? "Yes" : "No"}
                  </p>
                  {exposure.evidence && <p className="text-xs text-muted-foreground">Evidence: {exposure.evidence}</p>}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

function InfoRow({
  label,
  value,
  mono,
  emphasis,
}: {
  label: string
  value: string
  mono?: boolean
  emphasis?: boolean
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className={`${mono ? "font-mono" : ""} ${emphasis ? "font-semibold text-primary" : ""}`}>{value}</span>
    </div>
  )
}
