"use client"

import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { ArrowLeft, AlertTriangle, Calendar, FileText } from "lucide-react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import type { Scan, ScanFinding } from "../types"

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
  const [scan, setScan] = useState<Scan | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchScan = useCallback(() => {
    if (!id) return
    setLoading(true)
    setError(null)
    const query = new URLSearchParams()
    query.set("org_id", "")
    fetch(`/api/scans?${query.toString()}`, { method: "GET", headers: { Accept: "application/json" }, cache: "no-store" })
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

  useEffect(() => {
    fetchScan()
  }, [fetchScan])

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

  const severityFromFindings =
    scan.findings?.[0]?.info?.severity ?? (scan.findings?.length ? "—" : null)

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

          {/* Header: main finding + asset */}
          <div className="mb-6">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="font-mono text-xs text-muted-foreground">#{scan.id}</span>
              {severityFromFindings != null && getSeverityBadge(severityFromFindings)}
              <Badge variant="outline">{scan.asset_type}</Badge>
              <Badge
                variant="outline"
                className={
                  scan.status === "completed"
                    ? "text-green-600"
                    : scan.status === "failed"
                      ? "text-destructive"
                      : scan.status === "running"
                        ? "text-amber-600"
                        : ""
                }
              >
                {scan.status}
              </Badge>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-balance">
              {scan.issue_key.replace(/-/g, " ")}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground font-mono break-all">
              {scan.asset_value}
            </p>
          </div>

          {/* Summary row */}
          <div className="mb-6 grid gap-3 grid-cols-2 sm:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Status</p>
                <p
                  className={`mt-1 text-sm font-semibold ${
                    scan.status === "completed"
                      ? "text-green-600"
                      : scan.status === "failed"
                        ? "text-destructive"
                        : scan.status === "running"
                          ? "text-amber-600"
                          : ""
                  }`}
                >
                  {scan.status}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Score</p>
                <p className="mt-1 text-sm font-semibold font-mono tabular-nums">
                  {scan.finding_score != null ? scan.finding_score : "—"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Org</p>
                <p className="mt-1 text-sm font-mono">{scan.orgId}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Completed</p>
                <p className="mt-1 text-sm">
                  {scan.completedAt
                    ? new Date(scan.completedAt).toLocaleString()
                    : scan.startedAt
                      ? "In progress"
                      : "—"}
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              {/* Finding details (impact, remediation) – primary content */}
              {scan.findings && scan.findings.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Finding details</CardTitle>
                    <p className="text-sm text-muted-foreground">
                      {scan.findings.length} result{scan.findings.length !== 1 ? "s" : ""} from this scan
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {scan.findings.map((finding: ScanFinding, idx: number) => (
                      <div key={idx} className="rounded-lg border bg-muted/30 p-4 space-y-3">
                        {finding.info?.name && (
                          <p className="font-medium">{finding.info.name}</p>
                        )}
                        {finding.info?.severity && (
                          <div>{getSeverityBadge(finding.info.severity)}</div>
                        )}
                        {finding.info?.description && (
                          <p className="text-sm text-muted-foreground">{finding.info.description}</p>
                        )}
                        {finding.info?.impact && (
                          <div>
                            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Impact</p>
                            <p className="text-sm">{finding.info.impact}</p>
                          </div>
                        )}
                        {finding.info?.remediation && (
                          <div>
                            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Remediation</p>
                            <p className="text-sm">{finding.info.remediation}</p>
                          </div>
                        )}
                        {finding.host && (
                          <p className="text-xs font-mono text-muted-foreground">Host: {finding.host}</p>
                        )}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Scan / technical details */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    Scan info
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid gap-2 sm:grid-cols-[120px_1fr] text-sm">
                    <span className="text-muted-foreground">Template</span>
                    <span className="font-mono break-all">{scan.template || "—"}</span>
                    <span className="text-muted-foreground">Issue key</span>
                    <span className="font-mono">{scan.issue_key}</span>
                    <span className="text-muted-foreground">Asset ID</span>
                    <span className="font-mono">{scan.asset_id}</span>
                    <span className="text-muted-foreground">Asset value</span>
                    <span className="font-mono break-all">{scan.asset_value}</span>
                  </div>
                  {scan.error && (
                    <div className="mt-3 rounded-md bg-destructive/10 border border-destructive/20 p-3">
                      <p className="text-xs font-medium text-destructive uppercase tracking-wide mb-1">Error</p>
                      <p className="text-sm text-destructive">{scan.error}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Sidebar: timeline + ids */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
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
