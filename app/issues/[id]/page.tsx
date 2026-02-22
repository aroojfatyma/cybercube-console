"use client"

import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { ArrowLeft, Calendar, FileText, ShieldAlert, Wrench, ListChecks } from "lucide-react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { useEffect, useState } from "react"
import type { Scan, ScanFinding } from "../types"
import { getCachedScanById } from "../scans-cache"

function getSeverityBadge(severity: string) {
  const s = (severity ?? "").toLowerCase()
  switch (s) {
    case "critical":
      return <Badge variant="destructive">Critical</Badge>
    case "high":
      return <Badge className="bg-orange-500 text-white hover:bg-orange-600">High</Badge>
    case "medium":
      return <Badge className="bg-yellow-500 text-black hover:bg-yellow-600">Medium</Badge>
    case "low":
      return (
        <Badge variant="outline" className="border-chart-3 text-chart-3">
          Low
        </Badge>
      )
    case "info":
      return <Badge variant="secondary">Info</Badge>
    default:
      return <Badge variant="outline">{severity || "—"}</Badge>
  }
}

export default function IssueDetailPage() {
  const params = useParams()
  const id = params?.id as string
  const cachedScan = id ? getCachedScanById(id) : null
  const [scan, setScan] = useState<Scan | null>(cachedScan)
  const [loading, setLoading] = useState(!cachedScan)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    const fromCache = getCachedScanById(id)
    if (fromCache) {
      setScan(fromCache)
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    fetch("/api/scans", { method: "GET", headers: { Accept: "application/json" }, cache: "default" })
      .then((res) => res.json().catch(() => ({})))
      .then((data) => {
        const list = Array.isArray(data) ? data : []
        const numId = Number(id)
        const found = list.find((s: Scan) => s.id === numId || String(s.id) === id) ?? null
        setScan(found)
        if (!found && list.length > 0) setError("Scan not found.")
      })
      .catch((err) => {
        setError(err?.message ?? "Failed to load scan")
        setScan(null)
      })
      .finally(() => setLoading(false))
  }, [id])

  if (loading) {
    return (
      <div className="flex min-h-screen">
        <NavSidebar />
        <div className="md:ml-64 flex-1 w-full">
          <TopHeader />
          <main className="p-4 sm:p-6">
            <p className="text-muted-foreground">Loading scan…</p>
          </main>
        </div>
      </div>
    )
  }

  if (error || !scan) {
    return (
      <div className="flex min-h-screen">
        <NavSidebar />
        <div className="md:ml-64 flex-1 w-full">
          <TopHeader />
          <main className="p-4 sm:p-6">
            <Link href="/issues">
              <Button variant="ghost" className="mb-4">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Findings
              </Button>
            </Link>
            <p className="text-destructive">{error ?? "Scan not found."}</p>
          </main>
        </div>
      </div>
    )
  }

  const taxonomy = scan.issues_taxonomy
  const severity =
    taxonomy?.severity ?? scan.findings?.[0]?.info?.severity ?? (scan.findings?.length ? "—" : null)

  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="p-4 sm:p-6 max-w-6xl mx-auto">
          <Link href="/issues">
            <Button variant="ghost" size="sm" className="mb-4 -ml-2 text-muted-foreground hover:text-foreground">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Findings
            </Button>
          </Link>

          {/* Hero: title + asset + badges */}
          <header className="mb-8">
            <div className="flex flex-wrap items-center gap-2 text-sm mb-3">
              <span className="font-mono text-muted-foreground">#{scan.id}</span>
              <span className="text-muted-foreground">·</span>
              {severity != null && getSeverityBadge(severity)}
              <Badge variant="secondary" className="font-normal">
                {scan.asset_type}
              </Badge>
              <Badge
                variant="outline"
                className={
                  scan.status === "completed"
                    ? "text-green-600 border-green-600/50"
                    : scan.status === "failed"
                      ? "text-destructive border-destructive/50"
                      : scan.status === "running"
                        ? "text-amber-600 border-amber-600/50"
                        : ""
                }
              >
                {scan.status}
              </Badge>
              {taxonomy?.exposure_domain && (
                <Badge variant="outline" className="font-normal">{taxonomy.exposure_domain}</Badge>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
              {taxonomy?.issue_name ?? scan.issue_key.replace(/-/g, " ")}
            </h1>
            <p className="mt-2 text-muted-foreground break-all font-medium">
              {scan.asset_value}
            </p>
            {taxonomy?.issue_type && (
              <p className="mt-1 text-sm text-muted-foreground">
                {taxonomy.issue_type}
                {taxonomy.exposure_vector ? ` · ${taxonomy.exposure_vector}` : ""}
              </p>
            )}
          </header>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              {/* Impact */}
              {taxonomy?.impact && (taxonomy.impact.summary || taxonomy.impact.details) && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <ShieldAlert className="h-4 w-4 text-amber-500" />
                      Impact
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    {taxonomy.impact.summary && (
                      <p className="font-medium">{taxonomy.impact.summary}</p>
                    )}
                    {taxonomy.impact.details && (
                      <p className="text-muted-foreground leading-relaxed">{taxonomy.impact.details}</p>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Remediation */}
              {taxonomy?.remediation && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Wrench className="h-4 w-4 text-green-600" />
                      Remediation
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    {taxonomy.remediation.summary && (
                      <p className="font-medium">{taxonomy.remediation.summary}</p>
                    )}
                    {taxonomy.remediation.steps && taxonomy.remediation.steps.length > 0 && (
                      <ol className="list-decimal list-inside space-y-1.5 text-muted-foreground">
                        {taxonomy.remediation.steps.map((step, i) => (
                          <li key={i} className="pl-1">{step}</li>
                        ))}
                      </ol>
                    )}
                    {taxonomy.remediation.validation_steps && taxonomy.remediation.validation_steps.length > 0 && (
                      <div className="pt-2 border-t">
                        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5">Validation</p>
                        <ul className="list-disc list-inside space-y-0.5 text-muted-foreground text-xs">
                          {taxonomy.remediation.validation_steps.map((step, i) => (
                            <li key={i}>{step}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Taxonomy scan */}
              {(taxonomy?.scan || taxonomy?.scan_mapping) && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <FileText className="h-4 w-4 text-muted-foreground" />
                      Taxonomy scan
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    {taxonomy.scan && (
                      <dl className="grid gap-x-4 gap-y-1.5 sm:grid-cols-[auto_1fr]">
                        {taxonomy.scan.template != null && (
                          <>
                            <dt className="text-muted-foreground">Template</dt>
                            <dd className="font-mono break-all">{taxonomy.scan.template}</dd>
                          </>
                        )}
                        {taxonomy.scan.repo_root != null && (
                          <>
                            <dt className="text-muted-foreground">Repo</dt>
                            <dd>{taxonomy.scan.repo_root}</dd>
                          </>
                        )}
                        {taxonomy.scan.scanmethod != null && (
                          <>
                            <dt className="text-muted-foreground">Method</dt>
                            <dd>{taxonomy.scan.scanmethod}</dd>
                          </>
                        )}
                        {taxonomy.scan.mapping_note != null && (
                          <>
                            <dt className="text-muted-foreground">Note</dt>
                            <dd className="text-muted-foreground">{taxonomy.scan.mapping_note}</dd>
                          </>
                        )}
                      </dl>
                    )}
                    {taxonomy.scan_mapping?.templates?.length ? (
                      <p className="text-xs font-mono text-muted-foreground pt-1 border-t">
                        {taxonomy.scan_mapping.templates.join(", ")}
                      </p>
                    ) : null}
                  </CardContent>
                </Card>
              )}

              {/* Scan results (findings array) */}
              {scan.findings && scan.findings.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <ListChecks className="h-4 w-4 text-muted-foreground" />
                      Scan results
                      <span className="text-sm font-normal text-muted-foreground">
                        ({scan.findings.length})
                      </span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {scan.findings.map((finding: ScanFinding, idx: number) => (
                      <div key={idx} className="rounded-lg border bg-muted/20 p-4 space-y-2">
                        {finding.info?.name && <p className="font-medium">{finding.info.name}</p>}
                        {finding.info?.severity && getSeverityBadge(finding.info.severity)}
                        {finding.info?.description && (
                          <p className="text-sm text-muted-foreground">{finding.info.description}</p>
                        )}
                        {finding.info?.impact && (
                          <p className="text-sm"><span className="text-muted-foreground">Impact:</span> {finding.info.impact}</p>
                        )}
                        {finding.info?.remediation && (
                          <p className="text-sm"><span className="text-muted-foreground">Remediation:</span> {finding.info.remediation}</p>
                        )}
                        {finding.host && (
                          <p className="text-xs font-mono text-muted-foreground">Host: {finding.host}</p>
                        )}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Technical details */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    Technical details
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <dl className="grid gap-x-4 gap-y-1.5 sm:grid-cols-[120px_1fr] text-sm">
                    <dt className="text-muted-foreground">Template</dt>
                    <dd className="font-mono break-all">{scan.template || "—"}</dd>
                    <dt className="text-muted-foreground">Issue key</dt>
                    <dd className="font-mono">{scan.issue_key}</dd>
                    <dt className="text-muted-foreground">Asset ID</dt>
                    <dd className="font-mono">{scan.asset_id}</dd>
                    <dt className="text-muted-foreground">Asset value</dt>
                    <dd className="font-mono break-all">{scan.asset_value}</dd>
                  </dl>
                  {scan.error && (
                    <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 mt-2">
                      <p className="text-xs font-medium text-destructive mb-1">Error</p>
                      <p className="text-sm text-destructive">{scan.error}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Sidebar */}
            <div className="space-y-6 lg:sticky lg:top-6 lg:self-start">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Overview</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Status</span>
                    <span
                      className={
                        scan.status === "completed"
                          ? "text-green-600 font-medium"
                          : scan.status === "failed"
                            ? "text-destructive font-medium"
                            : scan.status === "running"
                              ? "text-amber-600 font-medium"
                              : "font-medium"
                      }
                    >
                      {scan.status}
                    </span>
                  </div>
                  <Separator />
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Score</span>
                    <span className="font-mono tabular-nums">{scan.finding_score ?? "—"}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Organization</span>
                    <span className="font-mono">{scan.orgId}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Completed</span>
                    <span>
                      {scan.completedAt
                        ? new Date(scan.completedAt).toLocaleString()
                        : scan.startedAt
                          ? "In progress"
                          : "—"}
                    </span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    Timeline
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Started</span>
                    <span>{scan.startedAt ? new Date(scan.startedAt).toLocaleString() : "—"}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Completed</span>
                    <span>{scan.completedAt ? new Date(scan.completedAt).toLocaleString() : "—"}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Created</span>
                    <span>{scan.createdAt ? new Date(scan.createdAt).toLocaleString() : "—"}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Updated</span>
                    <span>{scan.updatedAt ? new Date(scan.updatedAt).toLocaleString() : "—"}</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
