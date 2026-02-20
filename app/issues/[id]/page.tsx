"use client"

import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Separator } from "@/components/ui/separator"
import { ArrowLeft, AlertTriangle, Calendar, Download, Edit, FileText, Shield } from "lucide-react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import type { ApiIssue } from "../types"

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
  const router = useRouter()
  const id = params?.id as string
  const [issue, setIssue] = useState<ApiIssue | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchIssue = useCallback(() => {
    if (!id) return
    setLoading(true)
    setError(null)
    fetch("/api/issues", { method: "GET", headers: { Accept: "application/json" }, cache: "no-store" })
      .then((res) => res.json().catch(() => ({})))
      .then((data) => {
        const list = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : Array.isArray(data?.issues) ? data.issues : []
        const numId = Number(id)
        const found = list.find((i: ApiIssue) => i.id === numId || String(i.id) === id)
        setIssue(found ?? null)
        if (!found && list.length > 0) setError("Issue not found.")
      })
      .catch((err) => {
        setError(err?.message ?? "Failed to load issue")
        setIssue(null)
      })
      .finally(() => setLoading(false))
  }, [id])

  useEffect(() => {
    fetchIssue()
  }, [fetchIssue])

  if (loading) {
    return (
      <div className="flex min-h-screen">
        <NavSidebar />
        <div className="md:ml-64 flex-1 w-full">
          <TopHeader />
          <main className="p-4 sm:p-6">
            <p className="text-muted-foreground">Loading issue…</p>
          </main>
        </div>
      </div>
    )
  }

  if (error || !issue) {
    return (
      <div className="flex min-h-screen">
        <NavSidebar />
        <div className="md:ml-64 flex-1 w-full">
          <TopHeader />
          <main className="p-4 sm:p-6">
            <Link href="/issues">
              <Button variant="ghost" className="mb-4">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Issues
              </Button>
            </Link>
            <p className="text-destructive">{error ?? "Issue not found."}</p>
          </main>
        </div>
      </div>
    )
  }

  const impact = issue.impact
  const remediation = issue.remediation
  const scan = issue.scan
  const scanMapping = issue.scan_mapping

  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="p-4 sm:p-6">
          <Link href="/issues">
            <Button variant="ghost" className="mb-4">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Issues
            </Button>
          </Link>

          {/* Header */}
          <div className="mb-4 sm:mb-6 flex flex-col sm:flex-row items-start justify-between gap-4">
            <div className="flex items-start gap-3 sm:gap-4 flex-1 min-w-0">
              <div className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-lg bg-destructive/10 shrink-0">
                <AlertTriangle className="h-5 w-5 sm:h-6 sm:w-6 text-destructive" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs sm:text-sm text-muted-foreground">ID {issue.id}</span>
                  <span className="font-mono text-xs text-muted-foreground">{issue.issue_key}</span>
                  {getSeverityBadge(issue.severity)}
                  <Badge variant="outline">{issue.issue_type}</Badge>
                  <Badge variant="outline">{issue.asset_input}</Badge>
                </div>
                <h1 className="mt-1 text-xl sm:text-2xl md:text-3xl font-bold text-balance wrap-break-word">{issue.issue_name}</h1>
                {(issue.exposure_vector || issue.exposure_domain) && (
                  <p className="mt-2 text-sm text-muted-foreground">
                    {issue.exposure_vector}
                    {issue.exposure_domain ? ` • ${issue.exposure_domain}` : ""}
                  </p>
                )}
                {(issue.createdAt || issue.updatedAt) && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Created {issue.createdAt ? new Date(issue.createdAt).toLocaleString() : "—"}
                    {issue.updatedAt ? ` • Updated ${new Date(issue.updatedAt).toLocaleString()}` : ""}
                  </p>
                )}
              </div>
            </div>
            <div className="flex gap-2 shrink-0">
              <Button variant="outline" size="icon" className="h-9 w-9 sm:h-10 sm:w-10">
                <Download className="h-4 w-4" />
              </Button>
              <Link href={`/issues/${issue.id}/edit`}>
                <Button variant="outline" size="icon" className="h-9 w-9 sm:h-10 sm:w-10">
                  <Edit className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>

          {/* Key meta */}
          <div className="mb-6 grid gap-4 grid-cols-2 md:grid-cols-4">
            <Card>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Severity</p>
                  <div className="mt-1">{getSeverityBadge(issue.severity)}</div>
                </div>
                <Shield className="h-8 w-8 text-muted-foreground" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Type</p>
                  <p className="text-sm font-semibold">{issue.issue_type}</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Asset Input</p>
                  <p className="text-sm font-semibold">{issue.asset_input}</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Updated</p>
                  <p className="text-sm font-medium">
                    {issue.updatedAt ? new Date(issue.updatedAt).toLocaleDateString() : "—"}
                  </p>
                </div>
                <Calendar className="h-8 w-8 text-muted-foreground" />
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <Tabs defaultValue="impact" className="space-y-4">
                <TabsList>
                  <TabsTrigger value="impact">Impact</TabsTrigger>
                  <TabsTrigger value="remediation">Remediation</TabsTrigger>
                  <TabsTrigger value="scan">Scan</TabsTrigger>
                </TabsList>

                <TabsContent value="impact" className="space-y-4">
                  <Card>
                    <CardHeader>
                      <CardTitle>Impact</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {impact?.summary && (
                        <>
                          <p className="text-sm font-medium text-muted-foreground">Summary</p>
                          <p className="text-sm">{impact.summary}</p>
                        </>
                      )}
                      {impact?.details && (
                        <>
                          <Separator />
                          <p className="text-sm font-medium text-muted-foreground">Details</p>
                          <p className="text-sm whitespace-pre-wrap">{impact.details}</p>
                        </>
                      )}
                      {!impact?.summary && !impact?.details && (
                        <p className="text-sm text-muted-foreground">No impact information available.</p>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="remediation" className="space-y-4">
                  <Card>
                    <CardHeader>
                      <CardTitle>Remediation</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {remediation?.summary && (
                        <div>
                          <p className="text-sm font-medium text-muted-foreground">Summary</p>
                          <p className="text-sm mt-1">{remediation.summary}</p>
                        </div>
                      )}
                      {remediation?.steps && remediation.steps.length > 0 && (
                        <>
                          <Separator />
                          <p className="text-sm font-medium text-muted-foreground">Steps</p>
                          <ol className="list-decimal list-inside space-y-2 text-sm">
                            {remediation.steps.map((step, idx) => (
                              <li key={idx}>{step}</li>
                            ))}
                          </ol>
                        </>
                      )}
                      {remediation?.validation_steps && remediation.validation_steps.length > 0 && (
                        <>
                          <Separator />
                          <p className="text-sm font-medium text-muted-foreground">Validation steps</p>
                          <ol className="list-decimal list-inside space-y-2 text-sm">
                            {remediation.validation_steps.map((step, idx) => (
                              <li key={idx}>{step}</li>
                            ))}
                          </ol>
                        </>
                      )}
                      {!remediation?.summary && !(remediation?.steps?.length) && !(remediation?.validation_steps?.length) && (
                        <p className="text-sm text-muted-foreground">No remediation information available.</p>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="scan" className="space-y-4">
                  <Card>
                    <CardHeader>
                      <CardTitle>Scan</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {scan?.template && (
                        <div className="flex justify-between gap-2">
                          <span className="text-sm text-muted-foreground">Template</span>
                          <span className="font-mono text-sm">{scan.template}</span>
                        </div>
                      )}
                      {scan?.repo_root && (
                        <>
                          <Separator />
                          <div className="flex justify-between gap-2">
                            <span className="text-sm text-muted-foreground">Repo root</span>
                            <span className="text-sm">{scan.repo_root}</span>
                          </div>
                        </>
                      )}
                      {scan?.scanmethod && (
                        <>
                          <Separator />
                          <div className="flex justify-between gap-2">
                            <span className="text-sm text-muted-foreground">Scan method</span>
                            <span className="text-sm">{scan.scanmethod}</span>
                          </div>
                        </>
                      )}
                      {scan?.mapping_note && (
                        <>
                          <Separator />
                          <p className="text-sm text-muted-foreground">Mapping note</p>
                          <p className="text-sm mt-1">{scan.mapping_note}</p>
                        </>
                      )}
                      {!scan?.template && !scan?.repo_root && !scan?.scanmethod && !scan?.mapping_note && (
                        <p className="text-sm text-muted-foreground">No scan information available.</p>
                      )}
                    </CardContent>
                  </Card>

                  {(scanMapping?.matched_by != null || scanMapping?.template_id || scanMapping?.template_name) && (
                    <Card>
                      <CardHeader>
                        <CardTitle>Scan mapping</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        {scanMapping.matched_by != null && (
                          <div className="flex justify-between gap-2">
                            <span className="text-sm text-muted-foreground">Matched by</span>
                            <span className="text-sm">{String(scanMapping.matched_by)}</span>
                          </div>
                        )}
                        {scanMapping.template_id && (
                          <>
                            <Separator />
                            <div className="flex justify-between gap-2">
                              <span className="text-sm text-muted-foreground">Template ID</span>
                              <span className="font-mono text-sm">{scanMapping.template_id}</span>
                            </div>
                          </>
                        )}
                        {scanMapping.template_name && (
                          <>
                            <Separator />
                            <div className="flex justify-between gap-2">
                              <span className="text-sm text-muted-foreground">Template name</span>
                              <span className="text-sm">{scanMapping.template_name}</span>
                            </div>
                          </>
                        )}
                      </CardContent>
                    </Card>
                  )}
                </TabsContent>
              </Tabs>
            </div>

            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between gap-2">
                    <span className="text-sm text-muted-foreground">Issue key</span>
                    <span className="font-mono text-sm">{issue.issue_key}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between gap-2">
                    <span className="text-sm text-muted-foreground">Exposure vector</span>
                    <span className="text-sm">{issue.exposure_vector}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between gap-2">
                    <span className="text-sm text-muted-foreground">Exposure domain</span>
                    <span className="text-sm">{issue.exposure_domain}</span>
                  </div>
                  {issue.source_sheet && (
                    <>
                      <Separator />
                      <div className="flex justify-between gap-2">
                        <span className="text-sm text-muted-foreground">Source sheet</span>
                        <span className="text-sm">{issue.source_sheet}</span>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
