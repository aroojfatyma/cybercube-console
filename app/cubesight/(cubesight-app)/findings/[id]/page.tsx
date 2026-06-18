"use client"

import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { ArrowLeft, Calendar, FileText, ShieldAlert, Wrench, RefreshCw } from "lucide-react"
import Link from "next/link"
import { useParams, useSearchParams } from "next/navigation"
import { useEffect, useState, useCallback } from "react"
import { useCubeSightRbac } from "@/hooks/use-cubesight-rbac"
import { useOrganizations } from "@/hooks/use-organizations"
import { apiClient } from "@/lib/api-client"
import {
  applyCreditRowConsumption,
  creditDisplayRemaining,
  fetchCreditSummaryForOrganization,
  fetchCreditSummaryFromMeSubscriptions,
  type CreditRowSummary,
} from "@/lib/me-subscription-credits"
import { store } from "@/store"
import type { Scan, ScanFinding } from "../types"
import { extractCveLabelsFromFinding } from "@/lib/cubesight-finding-cve"
import { setCachedScans } from "../scans-cache"
import { toast } from "sonner"
import { isCreditLimitError } from "@/lib/credit-constants"
import { notifyCreditError } from "@/lib/credit-error-toast"

/** e.g. Potential CVE (CVE-2024-25117) Detected on Port (80) */
function formatPotentialCveDetectedTitle(raw: Record<string, unknown> | null): string | null {
  if (!raw) return null
  const topCve = typeof raw.cve_id === "string" ? raw.cve_id.trim() : ""
  const labels = extractCveLabelsFromFinding(raw)
  const cve = topCve || labels[0] || ""
  if (!cve) return null
  const portVal = raw.port
  const portStr =
    typeof portVal === "number" && Number.isFinite(portVal)
      ? String(portVal)
      : typeof portVal === "string" && portVal.trim() !== ""
        ? portVal.trim()
        : null
  if (portStr != null) {
    return `Potential CVE (${cve}) Detected on Port (${portStr})`
  }
  return `Potential CVE (${cve}) Detected`
}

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
  const searchParams = useSearchParams()
  const id = params?.id as string
  const cveIdFromUrl = searchParams.get("cve_id")?.trim() ?? ""
  const { isInternalActor, canRescanIssues } = useCubeSightRbac()
  const { organizations } = useOrganizations()
  const [scan, setScan] = useState<Scan | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [rescanning, setRescanning] = useState(false)
  const [rescanCredit, setRescanCredit] = useState<CreditRowSummary | null>(null)
  const [rescanCreditLoading, setRescanCreditLoading] = useState(false)

  const fetchRescanCredit = useCallback(async (options?: { silent?: boolean }) => {
    const silent = options?.silent === true
    if (!silent) setRescanCreditLoading(true)
    try {
      if (isInternalActor && scan?.orgId != null && Number.isFinite(scan.orgId) && scan.orgId >= 1) {
        const result = await fetchCreditSummaryForOrganization(scan.orgId, "issues_rescan", "EASM")
        if (result.error && !silent) notifyCreditError(result.error)
        setRescanCredit(result.summary)
      } else if (!isInternalActor) {
        const row = await fetchCreditSummaryFromMeSubscriptions("issues_rescan")
        setRescanCredit(row)
      } else {
        setRescanCredit(null)
      }
    } catch {
      setRescanCredit(null)
    } finally {
      if (!silent) setRescanCreditLoading(false)
    }
  }, [isInternalActor, scan?.orgId])

  useEffect(() => {
    void fetchRescanCredit()
  }, [fetchRescanCredit])

  async function handleRescan() {
    if (!canRescanIssues || !scan) return
    if (isInternalActor && (scan.orgId == null || !Number.isFinite(scan.orgId) || scan.orgId < 1)) {
      toast.error("Cannot rescan", { description: "This finding has no organization for credit billing." })
      return
    }
    if (rescanCredit != null && !rescanCredit.unlimited && rescanCredit.remaining <= 0) {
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
        if (notifyCreditError(errMsg)) {
          void fetchRescanCredit()
        } else {
          toast.error(errMsg, { duration: 3000 })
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

      const priorRemaining =
        rescanCredit != null && !rescanCredit.unlimited ? rescanCredit.remaining : null
      setRescanCredit((prev) => applyCreditRowConsumption(prev, 1, priorRemaining))
      void fetchRescanCredit({ silent: true })

      const maxPollAttempts = 180
      let pollAttempts = 0
      let jobFailed = false
      let resultScan: Scan | null = null

      while (pollAttempts < maxPollAttempts) {
        await new Promise((r) => setTimeout(r, 10000))
        try {
          const jobRes = await fetch(
            `/api/scans/jobs/${encodeURIComponent(String(jobId))}`,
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
        void fetchRescanCredit()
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
        void fetchRescanCredit({ silent: true })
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
      if (notifyCreditError(msg)) {
        void fetchRescanCredit()
      } else {
        toast.error(msg, { duration: 3000 })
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
      ...(isInternalActor ? { "X-Internal-User": "true" } : {}),
    }
    const scanUrl = `/api/scans/${id}`

    const run = async () => {
      try {
        const scanRes = await fetch(scanUrl, { method: "GET", headers, cache: "no-store" })
        const scanJson = await scanRes.json().catch(() => ({}))
        if (!scanRes.ok) {
          const msg = scanJson?.error ?? scanJson?.message ?? `Failed to load scan (${scanRes.status})`
          setError(typeof msg === "string" ? msg : String(msg))
          setScan(null)
          return
        }
        if (scanJson?.error) {
          setError(typeof scanJson.error === "string" ? scanJson.error : String(scanJson.error))
          setScan(null)
          return
        }
        const scanData = scanJson?.id != null ? (scanJson as Scan) : null
        setScan(scanData)
        if (!scanData) {
          setError("Scan not found.")
          return
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Failed to load scan")
        setScan(null)
      } finally {
        setLoading(false)
      }
    }

    void run()
  }, [id, isInternalActor, cveIdFromUrl])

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

  const wantCve = cveIdFromUrl.trim()

  const matchFindingByCveId = (list: Record<string, unknown>[] | undefined): ScanFinding | null => {
    if (!list?.length || !wantCve) return null
    const upper = wantCve.toUpperCase()
    for (const raw of list) {
      const labels = extractCveLabelsFromFinding(raw)
      if (labels.some((c) => c.toUpperCase() === upper)) return raw as ScanFinding
    }
    return null
  }

  let primaryFinding: ScanFinding | null = null
  if (wantCve) {
    primaryFinding = matchFindingByCveId(scan.findings as Record<string, unknown>[] | undefined)
  }
  if (!primaryFinding) {
    primaryFinding = scan.findings?.[0] ?? null
  }

  const rawFinding =
    primaryFinding != null && typeof primaryFinding === "object"
      ? (primaryFinding as Record<string, unknown>)
      : null

  const info = primaryFinding?.info

  const remediationStepsFromCve = Array.isArray(rawFinding?.remediation)
    ? (rawFinding?.remediation as unknown[]).filter((x): x is string => typeof x === "string" && x.trim() !== "")
    : []

  /** Prefer manual / scan payload in `findings[].info` over `issues_taxonomy` for what the user entered or the scanner reported for this row. */
  const passiveCveTitle = formatPotentialCveDetectedTitle(rawFinding)
  const displayTitle =
    passiveCveTitle ??
    ((info?.name && String(info.name).trim()) ||
      (typeof rawFinding?.issue_name === "string" && rawFinding.issue_name.trim()) ||
      taxonomy?.issue_name ||
      "Finding")
  const displaySeverity =
    (info?.severity && String(info.severity).trim()) ||
    (typeof rawFinding?.severity === "string" && rawFinding.severity.trim()) ||
    taxonomy?.severity ||
    (typeof (scan as { severity?: unknown }).severity === "string"
      ? ((scan as { severity?: string }).severity ?? "").trim() || null
      : null)

  const descriptionFromFinding =
    (typeof info?.description === "string" && info.description.trim()) ||
    (typeof rawFinding?.summary === "string" && rawFinding.summary.trim()) ||
    ""

  const impactFromFinding =
    (typeof info?.impact === "string" && info.impact.trim()) ||
    (typeof rawFinding?.impact === "string" && rawFinding.impact.trim()) ||
    ""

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

  const showRemediationCard =
    Boolean(remediationFromFinding) ||
    remediationStepsFromCve.length > 0 ||
    hasStructuredTaxonomyRemediation

  const rescanMissingBillingOrg =
    isInternalActor &&
    (scan.orgId == null || !Number.isFinite(scan.orgId) || scan.orgId < 1)

  const rescanBillingOrgDisplayName =
    isInternalActor && scan.orgId != null && Number.isFinite(scan.orgId) && scan.orgId >= 1
      ? (organizations.find((o) => {
          const n = o.numericId ?? Number(o.id)
          return Number.isFinite(n) && n === scan.orgId
        })?.name ?? null)
      : null

  const issueRescanCreditsRemaining = creditDisplayRemaining(rescanCredit)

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
              {isInternalActor && scan.source === "manual" && (
                <Badge variant="secondary" className="font-normal text-muted-foreground" title="Manually created (internal only)">
                  Manual
                </Badge>
              )}
              {isInternalActor && scan.source !== "manual" && (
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
                {canRescanIssues && (rescanCreditLoading || rescanCredit != null || isInternalActor) && (
                  <div
                    className="flex w-auto max-w-[min(32rem,90vw)] shrink-0 items-center gap-2 rounded-2xl border border-border/60 bg-background/45 px-3 py-1.5 shadow-sm backdrop-blur-sm"
                    aria-live="polite"
                  >
                    <div className="min-w-0 flex-1">
                      {rescanCreditLoading ? (
                        <p className="text-xs text-muted-foreground">Issue rescan credits…</p>
                      ) : rescanMissingBillingOrg ? (
                        <p className="text-xs text-muted-foreground">
                          No organization for issue rescan credits
                        </p>
                      ) : (
                        <>
                          <p className="text-[11px] leading-tight text-muted-foreground">
                            Issue rescan credits remaining
                          </p>
                          {rescanBillingOrgDisplayName && (
                            <p className="truncate text-xs font-semibold leading-tight text-foreground">
                              {rescanBillingOrgDisplayName}
                            </p>
                          )}
                        </>
                      )}
                    </div>
                    {!rescanCreditLoading && !rescanMissingBillingOrg && (
                      <div className="flex shrink-0 items-center gap-2 pl-2 pr-0.5">
                        <div className="h-6 w-px shrink-0 bg-border/70" aria-hidden />
                        <span
                          className={`flex min-w-[1.75rem] items-center justify-center px-1.5 text-center text-lg font-semibold tabular-nums leading-none ${
                            issueRescanCreditsRemaining <= 0 && !rescanCredit?.unlimited
                              ? "text-destructive"
                              : "text-violet-400"
                          }`}
                        >
                          {issueRescanCreditsRemaining}
                        </span>
                      </div>
                    )}
                  </div>
                )}
                {canRescanIssues && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleRescan}
                    disabled={
                      rescanning ||
                      (rescanCredit != null && !rescanCredit.unlimited && rescanCredit.remaining <= 0)
                    }
                    className="shrink-0"
                  >
                    <RefreshCw className={`mr-2 h-4 w-4 ${rescanning ? "animate-spin" : ""}`} />
                    Rescan
                  </Button>
                )}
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

              {showRemediationCard && (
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
                    ) : remediationStepsFromCve.length > 0 ? (
                      <ol className="list-decimal list-inside space-y-1.5 text-muted-foreground">
                        {remediationStepsFromCve.map((step, i) => (
                          <li key={i} className="pl-1">
                            {step}
                          </li>
                        ))}
                      </ol>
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
                    )
                    }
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
                  <dl className="grid gap-x-4 gap-y-1.5 sm:grid-cols-[minmax(0,140px)_1fr] text-sm">
                    <dt className="text-muted-foreground">Asset</dt>
                    <dd className="font-mono break-all">{scan.asset_value || "—"}</dd>
                    {rawFinding &&
                      (typeof rawFinding.port === "number" ||
                        (typeof rawFinding.port === "string" && rawFinding.port.trim() !== "")) && (
                        <>
                          <dt className="text-muted-foreground">Port</dt>
                          <dd className="font-mono tabular-nums">{String(rawFinding.port)}</dd>
                        </>
                      )}
                    {rawFinding && typeof rawFinding.cve_id === "string" && rawFinding.cve_id.trim() !== "" && (
                      <>
                        <dt className="text-muted-foreground">CVE ID</dt>
                        <dd className="font-mono break-all">{rawFinding.cve_id.trim()}</dd>
                      </>
                    )}
                    {rawFinding &&
                      typeof rawFinding.cvss_score === "number" &&
                      Number.isFinite(rawFinding.cvss_score) && (
                        <>
                          <dt className="text-muted-foreground">CVSS score</dt>
                          <dd className="font-mono tabular-nums">{rawFinding.cvss_score}</dd>
                        </>
                      )}
                    {rawFinding && typeof rawFinding.product === "string" && rawFinding.product.trim() !== "" && (
                      <>
                        <dt className="text-muted-foreground">Product</dt>
                        <dd className="wrap-break-word">{rawFinding.product}</dd>
                      </>
                    )}
                    {rawFinding &&
                      typeof rawFinding.product_version === "string" &&
                      rawFinding.product_version.trim() !== "" && (
                        <>
                          <dt className="text-muted-foreground">Product version</dt>
                          <dd className="font-mono wrap-break-word">{rawFinding.product_version}</dd>
                        </>
                      )}
                    {rawFinding && typeof rawFinding.cpe === "string" && rawFinding.cpe.trim() !== "" && (
                      <>
                        <dt className="text-muted-foreground">CPE</dt>
                        <dd className="font-mono text-xs wrap-break-word">{rawFinding.cpe}</dd>
                      </>
                    )}
                    {rawFinding && typeof rawFinding.cpe23 === "string" && rawFinding.cpe23.trim() !== "" && (
                      <>
                        <dt className="text-muted-foreground">CPE 2.3</dt>
                        <dd className="font-mono text-xs wrap-break-word">{rawFinding.cpe23}</dd>
                      </>
                    )}
                    {rawFinding && typeof rawFinding.transport === "string" && rawFinding.transport.trim() !== "" && (
                      <>
                        <dt className="text-muted-foreground">Transport</dt>
                        <dd>{rawFinding.transport}</dd>
                      </>
                    )}
                    {rawFinding && typeof rawFinding.confidence === "string" && rawFinding.confidence.trim() !== "" && (
                      <>
                        <dt className="text-muted-foreground">Confidence</dt>
                        <dd>{rawFinding.confidence}</dd>
                      </>
                    )}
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
