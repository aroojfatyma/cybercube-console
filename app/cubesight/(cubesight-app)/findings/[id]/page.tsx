"use client"

import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { ArrowLeft, Calendar, FileText, ShieldAlert, Wrench, ListChecks, RefreshCw } from "lucide-react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { useEffect, useState, useCallback } from "react"
import { usePermissions } from "@/hooks/use-permissions"
import { apiClient } from "@/lib/api-client"
import { store } from "@/store"
import type { Scan, ScanFinding } from "../types"
import { setCachedScans } from "../scans-cache"
import { toast } from "sonner"
import { isCreditLimitError } from "@/lib/credit-constants"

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
  const { isInternal: isInternalUser } = usePermissions()
  const [scan, setScan] = useState<Scan | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [rescanning, setRescanning] = useState(false)
  const [rescanCredit, setRescanCredit] = useState<{
    remaining: number
    consumed: number
    allocated: number
  } | null>(null)

  const fetchRescanCredit = useCallback(async () => {
    try {
      const orgId = scan?.orgId
      if (orgId == null || typeof orgId !== "number") {
        setRescanCredit(null)
        return
      }
      const balRes = await apiClient.get<
        Array<{ creditType?: string; allocated?: number; consumed?: number; remaining?: number; balance?: number }>
      >(`/subscriptions/organizations/${orgId}/credits/balances?platform=EASM`)
      const balances = Array.isArray((balRes as { data?: unknown }).data)
        ? (balRes as { data: Array<{ creditType?: string; allocated?: number; consumed?: number; remaining?: number; balance?: number }> }).data
        : []
      const issuesRescan = balances.find((b) => (b.creditType ?? "").toLowerCase() === "issues_rescan")
      if (issuesRescan != null) {
        const remaining = issuesRescan.remaining ?? issuesRescan.balance ?? 0
        const allocated = issuesRescan.allocated ?? 0
        const consumed = issuesRescan.consumed ?? (allocated - remaining)
        setRescanCredit({
          remaining: typeof remaining === "number" ? remaining : 0,
          consumed: typeof consumed === "number" ? consumed : 0,
          allocated: typeof allocated === "number" ? allocated : 0,
        })
        return
      }
      setRescanCredit(null)
    } catch {
      setRescanCredit(null)
    }
  }, [scan?.orgId])

  useEffect(() => {
    fetchRescanCredit()
  }, [fetchRescanCredit])

  async function handleRescan() {
    if (!scan) return
    if (rescanCredit !== null && rescanCredit.remaining <= 0) {
      toast.error("No rescan credits remaining", {
        description: "You have no issue rescan credits remaining. Contact your administrator to request more.",
      })
      return
    }
    setRescanning(true)
    const toastId = toast.loading("Starting rescan…")
    try {
      const token = store.getState().auth?.token
      const res = await fetch("/api/scans/run-by-targets", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          targets: [scan.asset_value],
          asset_input: scan.asset_type,
          org_id: scan.orgId,
          ...(scan.template ? { templates: [scan.template] } : {}),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.dismiss(toastId)
        const errMsg = data?.error ?? data?.message ?? "Rescan failed to start"
        if (isCreditLimitError(errMsg)) {
          toast.error("No rescan credits remaining", {
            description: "You have no issue rescan credits remaining. Contact your administrator to request more.",
          })
          fetchRescanCredit()
        } else {
          toast.error(errMsg)
        }
        return
      }
      const jobId = data?.jobId ?? data?.job_id ?? data?.id
      if (!jobId) {
        toast.dismiss(toastId)
        toast.error("No job ID returned")
        return
      }
      toast.dismiss(toastId)
      toast.info("Rescan running…", { description: "Polling every 10 seconds." })

      const maxPollAttempts = 180
      let pollAttempts = 0
      let jobFailed = false
      let resultScan: Scan | null = null

      while (pollAttempts < maxPollAttempts) {
        await new Promise((r) => setTimeout(r, 10000))
        try {
          const jobRes = await fetch(
            `/api/scans/jobs/${encodeURIComponent(String(jobId))}?t=${Date.now()}`,
            {
              method: "GET",
              headers: { Accept: "application/json", "Cache-Control": "no-cache", Pragma: "no-cache" },
              cache: "no-store",
            }
          )
          if (!jobRes.ok) continue
          const jobData = await jobRes.json()
          const raw = jobData?.status ?? jobData?.state ?? jobData?.job?.status ?? "pending"
          const normalized = String(raw).toLowerCase()

          if (normalized === "completed" || normalized === "complete" || normalized === "success") {
            const scanFromJob =
              jobData?.scan ??
              jobData?.result ??
              jobData?.data ??
              (Array.isArray(jobData?.scans) ? jobData.scans[0] : null)
            if (scanFromJob && typeof scanFromJob === "object" && (scanFromJob.id != null || scanFromJob.findings)) {
              resultScan = scanFromJob as Scan
            }
            if (!resultScan) {
              const list = await fetch("/api/scans", {
                method: "GET",
                headers: { Accept: "application/json" },
                cache: "no-store",
              })
                .then((r) => r.json().catch(() => ({})))
                .then((d) => (Array.isArray(d) ? d : d?.data ?? d?.scans ?? []))
              const scanId = jobData?.scanId ?? jobData?.scan_id ?? jobData?.id
              const found = scanId
                ? list.find((s: Scan) => s.id === Number(scanId) || String(s.id) === String(scanId))
                : list.find(
                    (s: Scan) =>
                      s.asset_value === scan.asset_value &&
                      (s.template === scan.template || !scan.template)
                  )
              resultScan = found ?? (list.length ? (list as Scan[]).slice(-1)[0] : null)
            }
            break
          }
          if (normalized === "failed" || normalized === "error") {
            toast.error(jobData?.message ?? jobData?.error ?? "Rescan failed")
            jobFailed = true
            break
          }
        } catch {
          // continue polling
        }
        pollAttempts++
      }

      if (jobFailed) {
        setRescanning(false)
        return
      }
      if (pollAttempts >= maxPollAttempts) {
        toast.warning("Rescan still in progress. The page will not auto-update.")
        setRescanning(false)
        return
      }

      if (resultScan) {
        setScan(resultScan)
        const listRes = await fetch("/api/scans", { method: "GET", headers: { Accept: "application/json" }, cache: "no-store" })
        const listData = await listRes.json().catch(() => ({}))
        const list = Array.isArray(listData) ? listData : listData?.data ?? listData?.scans ?? []
        const updated = list.find((s: Scan) => s.id === resultScan!.id) ?? resultScan
        setScan(updated)
        const next = list.some((s: Scan) => s.id === resultScan!.id) ? list : [...list, resultScan]
        setCachedScans("", next)
        if (scan.orgId != null) setCachedScans(String(scan.orgId), next.filter((s: Scan) => s.orgId === scan.orgId))
        toast.success("Rescan completed. Results updated.")
        fetchRescanCredit()
      } else {
        toast.warning("Rescan completed but result could not be loaded. Refreshing list.")
        const listRes = await fetch("/api/scans", { method: "GET", headers: { Accept: "application/json" }, cache: "no-store" })
        const listData = await listRes.json().catch(() => ({}))
        const list = Array.isArray(listData) ? listData : listData?.data ?? listData?.scans ?? []
        setCachedScans("", list)
        const numId = Number(id)
        const found = list.find((s: Scan) => s.id === numId || String(s.id) === id) ?? null
        if (found) setScan(found)
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Rescan failed"
      if (isCreditLimitError(msg)) {
        toast.error("No rescan credits remaining", {
          description: "You have no issue rescan credits remaining. Contact your administrator to request more.",
        })
        fetchRescanCredit()
      } else {
        toast.error(msg)
      }
    } finally {
      setRescanning(false)
    }
  }

  useEffect(() => {
    if (!id) {
      setLoading(false)
      setScan(null)
      return
    }
    setLoading(true)
    setError(null)
    const headers: HeadersInit = {
      Accept: "application/json",
      ...(isInternalUser ? { "X-Internal-User": "true" } : {}),
    }
    fetch(`/api/scans/${id}`, {
      method: "GET",
      headers,
      cache: "no-store",
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          const msg = data?.error ?? data?.message ?? `Failed to load scan (${res.status})`
          setError(typeof msg === "string" ? msg : String(msg))
          setScan(null)
          return
        }
        if (data?.error) {
          setError(typeof data.error === "string" ? data.error : String(data.error))
          setScan(null)
          return
        }
        const scanData = data?.id != null ? (data as Scan) : null
        setScan(scanData)
        if (!scanData) setError("Scan not found.")
      })
      .catch((err) => {
        setError(err?.message ?? "Failed to load scan")
        setScan(null)
      })
      .finally(() => setLoading(false))
  }, [id, isInternalUser])

  if (loading) {
    return (
      <div className="flex min-h-screen w-full min-w-0">
        <NavSidebar />
        <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)] transition-[margin] duration-200 ease-out">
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
            <Link href="/cubesight/findings">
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
  const primaryFinding = scan.findings?.[0] ?? null
  const info = primaryFinding?.info

  /** Prefer manual / scan payload in `findings[].info` over `issues_taxonomy` for what the user entered or the scanner reported for this row. */
  const displayTitle =
    (info?.name && String(info.name).trim()) || taxonomy?.issue_name || "Finding"
  const displaySeverity =
    (info?.severity && String(info.severity).trim()) ||
    taxonomy?.severity ||
    (typeof (scan as { severity?: unknown }).severity === "string"
      ? ((scan as { severity?: string }).severity ?? "").trim() || null
      : null)

  const descriptionFromFinding =
    typeof info?.description === "string" && info.description.trim() ? info.description.trim() : ""
  const impactFromFinding =
    typeof info?.impact === "string" && info.impact.trim() ? info.impact.trim() : ""
  const remediationFromFinding =
    typeof info?.remediation === "string" && info.remediation.trim() ? info.remediation.trim() : ""

  const hasStructuredTaxonomyImpact = Boolean(
    taxonomy?.impact && (taxonomy.impact.summary || taxonomy.impact.details)
  )
  const hasStructuredTaxonomyRemediation = Boolean(
    taxonomy?.remediation &&
      (taxonomy.remediation.summary ||
        (taxonomy.remediation.steps && taxonomy.remediation.steps.length > 0) ||
        (taxonomy.remediation.validation_steps && taxonomy.remediation.validation_steps.length > 0))
  )

  const primaryFindingHasRichInfo = Boolean(
    descriptionFromFinding ||
      impactFromFinding ||
      remediationFromFinding ||
      (info?.name && String(info.name).trim()) ||
      (info?.severity && String(info.severity).trim())
  )

  /** Additional rows only, when the first finding is already surfaced as the main content. */
  const findingsForListCard =
    scan.findings && scan.findings.length > 1
      ? scan.findings.slice(1)
      : !primaryFindingHasRichInfo && scan.findings && scan.findings.length > 0
        ? scan.findings
        : []

  return (
    <div className="flex min-h-screen w-full min-w-0">
      <NavSidebar />
      <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)] transition-[margin] duration-200 ease-out">
        <TopHeader />
        <main className="p-4 sm:p-6 max-w-6xl mx-auto min-w-0 w-full">
          <Link href="/cubesight/findings">
            <Button variant="ghost" size="sm" className="mb-4 -ml-2 text-muted-foreground hover:text-foreground">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Findings
            </Button>
          </Link>

          {/* Hero: title + asset + badges */}
          <header className="mb-8">
            <div className="flex flex-wrap items-center gap-2 text-sm mb-3">
              {displaySeverity != null && displaySeverity !== "" && getSeverityBadge(displaySeverity)}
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
              {isInternalUser && scan.source === "manual" && (
                <Badge variant="secondary" className="font-normal text-muted-foreground" title="Manually created (internal only)">
                  Manual
                </Badge>
              )}
              {isInternalUser && scan.source !== "manual" && (
                <Badge variant="outline" className="font-normal text-muted-foreground" title="From scan (internal only)">
                  Scanned
                </Badge>
              )}
              {taxonomy?.exposure_domain && (
                <Badge variant="outline" className="font-normal">{taxonomy.exposure_domain}</Badge>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                {displayTitle}
              </h1>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {rescanCredit !== null && (
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    {rescanCredit.consumed} / {rescanCredit.allocated} rescans used
                  </span>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRescan}
                  disabled={
                    rescanning ||
                    (rescanCredit !== null && rescanCredit.remaining <= 0)
                  }
                  className="shrink-0"
                >
                  <RefreshCw className={`mr-2 h-4 w-4 ${rescanning ? "animate-spin" : ""}`} />
                  Rescan
                </Button>
              </div>
            </div>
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
              {/* Primary content from findings[].info (manual / scan payload for this issue) */}
              {descriptionFromFinding && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <FileText className="h-4 w-4 text-muted-foreground" />
                      Description
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm leading-relaxed text-muted-foreground whitespace-pre-wrap">
                      {descriptionFromFinding}
                    </p>
                  </CardContent>
                </Card>
              )}

              {(impactFromFinding || hasStructuredTaxonomyImpact) && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <ShieldAlert className="h-4 w-4 text-amber-500" />
                      Impact
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    {impactFromFinding ? (
                      <p className="text-muted-foreground leading-relaxed whitespace-pre-wrap">{impactFromFinding}</p>
                    ) : (
                      <>
                        {taxonomy?.impact?.summary && (
                          <p className="font-medium">{taxonomy.impact.summary}</p>
                        )}
                        {taxonomy?.impact?.details && (
                          <p className="text-muted-foreground leading-relaxed">{taxonomy.impact.details}</p>
                        )}
                      </>
                    )}
                  </CardContent>
                </Card>
              )}

              {(remediationFromFinding || hasStructuredTaxonomyRemediation) && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Wrench className="h-4 w-4 text-green-600" />
                      Remediation
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    {remediationFromFinding ? (
                      <p className="text-muted-foreground leading-relaxed whitespace-pre-wrap">{remediationFromFinding}</p>
                    ) : (
                      taxonomy?.remediation && (
                        <>
                          {taxonomy.remediation.summary && (
                            <p className="font-medium">{taxonomy.remediation.summary}</p>
                          )}
                          {taxonomy.remediation.steps && taxonomy.remediation.steps.length > 0 && (
                            <ol className="list-decimal list-inside space-y-1.5 text-muted-foreground">
                              {taxonomy.remediation.steps.map((step, i) => (
                                <li key={i} className="pl-1">
                                  {step}
                                </li>
                              ))}
                            </ol>
                          )}
                          {taxonomy.remediation.validation_steps &&
                            taxonomy.remediation.validation_steps.length > 0 && (
                              <div className="pt-2 border-t">
                                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5">
                                  Validation
                                </p>
                                <ul className="list-disc list-inside space-y-0.5 text-muted-foreground text-xs">
                                  {taxonomy.remediation.validation_steps.map((step, i) => (
                                    <li key={i}>{step}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                        </>
                      )
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Extra finding rows (or full list when first finding has no structured info) */}
              {findingsForListCard.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <ListChecks className="h-4 w-4 text-muted-foreground" />
                      {primaryFindingHasRichInfo ? "Additional findings" : "Findings"}
                      <span className="text-sm font-normal text-muted-foreground">
                        ({findingsForListCard.length})
                      </span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {findingsForListCard.map((finding: ScanFinding, idx: number) => (
                      <div key={idx} className="rounded-lg border bg-muted/20 p-4 space-y-2">
                        {finding.info?.name && <p className="font-medium">{finding.info.name}</p>}
                        {finding.info?.severity && getSeverityBadge(finding.info.severity)}
                        {finding.info?.description && (
                          <p className="text-sm text-muted-foreground">{finding.info.description}</p>
                        )}
                        {finding.info?.impact && (
                          <p className="text-sm">
                            <span className="text-muted-foreground">Impact:</span> {finding.info.impact}
                          </p>
                        )}
                        {finding.info?.remediation && (
                          <p className="text-sm">
                            <span className="text-muted-foreground">Remediation:</span> {finding.info.remediation}
                          </p>
                        )}
                        {finding.host && (
                          <p className="text-xs font-mono text-muted-foreground">Host: {finding.host}</p>
                        )}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Taxonomy reference when issue metadata exists (classification, not the finding body) */}
              {taxonomy && (taxonomy.issue_key || taxonomy.issue_name) && (
                <Card className="border-dashed">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base text-muted-foreground">Issue taxonomy (reference)</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm text-muted-foreground">
                    {taxonomy.issue_name && taxonomy.issue_name !== displayTitle && (
                      <p>
                        <span className="font-medium text-foreground">Catalog name:</span> {taxonomy.issue_name}
                      </p>
                    )}
                    {taxonomy.issue_key && (
                      <p className="font-mono text-xs break-all">
                        <span className="font-medium text-foreground">Issue key:</span> {taxonomy.issue_key}
                      </p>
                    )}
                    {taxonomy.severity && taxonomy.severity !== displaySeverity && (
                      <p>
                        <span className="font-medium text-foreground">Catalog severity:</span> {taxonomy.severity}
                      </p>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Asset & errors (client-relevant only) */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    Details
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <dl className="grid gap-x-4 gap-y-1.5 sm:grid-cols-[120px_1fr] text-sm">
                    <dt className="text-muted-foreground">Asset</dt>
                    <dd className="font-mono break-all">{scan.asset_value || "—"}</dd>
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
                    <span className="text-muted-foreground">Detected</span>
                    <span>{scan.startedAt ? new Date(scan.startedAt).toLocaleString() : "—"}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Completed</span>
                    <span>{scan.completedAt ? new Date(scan.completedAt).toLocaleString() : "—"}</span>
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
