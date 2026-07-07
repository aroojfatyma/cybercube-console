"use client"

import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useToast } from "@/components/ui/use-toast"
import { useOrganizations } from "@/hooks/use-organizations"
import { useClientActiveSubscription } from "@/hooks/use-client-active-subscription"
import { Activity, Building2, Gauge, ListChecks, Loader2, Radar } from "lucide-react"
import { useEffect, useState } from "react"
import { apiClient } from "@/lib/api-client"
import { getClientActiveSubscriptionId } from "@/lib/client-active-subscription"

const formatTimestamp = (timestamp?: string) => {
  if (!timestamp) return "Never"
  return new Date(timestamp).toLocaleString()
}

export default function OrganizationsPage() {
  const { organizations, triggerScan, selectedOrganization, selectOrganization } = useOrganizations()
  const { toast } = useToast()
  const { activeSubscriptionId: subscriptionId } = useClientActiveSubscription()
  const [profileUserType, setProfileUserType] = useState<string | null>(null)
  const [issuesRescanBalance, setIssuesRescanBalance] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    const activeSubId = subscriptionId ?? getClientActiveSubscriptionId()
    const query =
      activeSubId != null ? { subscriptionId: String(activeSubId) } : undefined
    apiClient.get<{ userType?: string; subscriptionId?: number }>("/auth/profile", query).then((res) => {
      if (cancelled || res.error) return
      const data = res.data as { userType?: string; subscriptionId?: number }
      setProfileUserType(data?.userType ?? null)
    })
    return () => { cancelled = true }
  }, [subscriptionId])

  useEffect(() => {
    if (profileUserType?.toLowerCase() !== "client" || subscriptionId == null) {
      setIssuesRescanBalance(null)
      return
    }
    let cancelled = false
    apiClient.get<Array<{ creditType?: string; balance?: number; remaining?: number }>>(`/subscriptions/${subscriptionId}/credits/balances`).then((res) => {
      if (cancelled || res.error || !Array.isArray(res.data)) return
      const issuesRescan = res.data.find(
        (b) => (b.creditType ?? "").toLowerCase() === "issues_rescan"
      )
      const rem = issuesRescan?.remaining ?? issuesRescan?.balance
      setIssuesRescanBalance(typeof rem === "number" ? rem : 0)
    })
    return () => { cancelled = true }
  }, [profileUserType, subscriptionId])

  const isClientUser = profileUserType != null && profileUserType.toLowerCase() === "client"
  const canRunIssueScan = !isClientUser || (issuesRescanBalance != null && issuesRescanBalance > 0)

  const scopedOrganizations = selectedOrganization ? [selectedOrganization] : organizations

  const totalAssets = scopedOrganizations.reduce(
    (sum, org) => sum + (org.lastAssetScanResult?.subdomains.length ?? org.assets),
    0,
  )
  const totalIssues = scopedOrganizations.reduce(
    (sum, org) => sum + (org.lastIssueScanResult?.issues.length ?? 0),
    0,
  )
  const runningScans = scopedOrganizations.filter(
    (org) => org.assetScanStatus === "Running" || org.issueScanStatus === "Running",
  ).length

  const handleScan = async (orgId: string, _type: "assets" | "issues", orgName: string) => {
    if (_type === "issues" && !canRunIssueScan) {
      toast({
        title: "No credits",
        description: "Issue re-scan requires credits. Contact your administrator to top up.",
        variant: "destructive",
      })
      return
    }
    try {
      selectOrganization(orgId)
      await triggerScan(orgId, _type)
      toast({
        title: "Scan request queued (demo)",
        description: `We'll update ${orgName} with mock scan results shortly.`,
      })
    } catch (error: any) {
      toast({
        title: "Scan failed",
        description: error?.message ?? "Unable to run scan with current settings.",
        variant: "destructive",
      })
    }
  }

  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="space-y-4 sm:space-y-6 p-4 sm:p-6">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-bold text-balance">Organizations</h1>
              {selectedOrganization && (
                <Badge variant="secondary" className="text-sm font-medium">
                  Viewing {selectedOrganization.name}
                </Badge>
              )}
            </div>
            <p className="mt-1 text-muted-foreground">
              Monitor every workspace enrolled on the platform and launch ad-hoc scans on demand.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="space-y-1">
                <CardTitle className="text-sm text-muted-foreground">
                  {selectedOrganization ? "Active organization" : "Managed organizations"}
                </CardTitle>
                <div className="text-3xl font-bold">{scopedOrganizations.length}</div>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="space-y-1">
                <CardTitle className="text-sm text-muted-foreground">Total Assets</CardTitle>
                <div className="text-3xl font-bold">{totalAssets}</div>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="space-y-1">
                <CardTitle className="text-sm text-muted-foreground">Critical Issues</CardTitle>
                <div className="text-3xl font-bold">{totalIssues}</div>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="space-y-1">
                <CardTitle className="text-sm text-muted-foreground">Active Scans</CardTitle>
                <div className="text-3xl font-bold">{runningScans}</div>
              </CardHeader>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                Active Workspaces
              </CardTitle>
              <CardDescription>Trigger targeted scans or inspect the latest telemetry.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {scopedOrganizations.map((org) => {
                const assetReport = org.lastAssetScanResult
                const issueReport = org.lastIssueScanResult
                return (
                  <div key={org.id} className="rounded-xl border border-border p-4">
                    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-lg font-semibold">{org.name}</h3>
                          <Badge variant={org.status === "Active" ? "default" : "outline"}>{org.status}</Badge>
                          <Badge variant="secondary" className="capitalize">
                            {org.industry}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {assetReport ? assetReport.subdomains.length : org.assets} assets ·{" "}
                          {issueReport ? issueReport.issues.length : 0} critical issues · Contact {org.primaryContact}
                        </p>
                        <p className="text-xs text-muted-foreground">Primary domain: {org.primaryDomain ?? "Not set"}</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {org.assetScanStatus === "Running" && (
                            <Badge variant="outline" className="flex items-center gap-1 text-xs">
                              <Loader2 className="h-3 w-3 animate-spin" />
                              Asset scan running
                            </Badge>
                          )}
                          {org.issueScanStatus === "Running" && (
                            <Badge variant="outline" className="flex items-center gap-1 text-xs">
                              <Loader2 className="h-3 w-3 animate-spin" />
                              Issue scan running
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="bg-transparent"
                          disabled={org.assetScanStatus === "Running"}
                          onClick={() => handleScan(org.id, "assets", org.name)}
                        >
                          {org.assetScanStatus === "Running" ? (
                            <>
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              Scanning...
                            </>
                          ) : (
                            <>
                              <Radar className="mr-2 h-4 w-4" />
                              Asset Scan
                            </>
                          )}
                        </Button>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="bg-transparent"
                                  disabled={org.issueScanStatus === "Running" || !canRunIssueScan}
                                  onClick={() => handleScan(org.id, "issues", org.name)}
                                >
                                  {org.issueScanStatus === "Running" ? (
                                    <>
                                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                      Scanning...
                                    </>
                                  ) : (
                                    <>
                                      <Activity className="mr-2 h-4 w-4" />
                                      Issue Scan
                                    </>
                                  )}
                                </Button>
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>
                              {!canRunIssueScan && isClientUser
                                ? "No issue re-scan credits available"
                                : org.issueScanStatus === "Running"
                                  ? "Scan in progress"
                                  : "Run an issue scan for this organization"}
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                    </div>
                    <Separator className="my-4" />
                    <div className="grid gap-4 text-sm text-muted-foreground md:grid-cols-3">
                      <div className="flex items-center gap-2">
                        <Gauge className="h-4 w-4" />
                        <div>
                          <p className="font-medium text-foreground">Asset scans</p>
                          <p>Status: {org.assetScanStatus}</p>
                          <p>Last run: {formatTimestamp(org.lastAssetScan)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <ListChecks className="h-4 w-4" />
                        <div>
                          <p className="font-medium text-foreground">Issue scans</p>
                          <p>Status: {org.issueScanStatus}</p>
                          <p>Last run: {formatTimestamp(org.lastIssueScan)}</p>
                        </div>
                      </div>
                      <div>
                        <p className="font-medium text-foreground">Service tier</p>
                        <p className="text-muted-foreground">{org.tier}</p>
                        <p className="text-muted-foreground">Onboarded {new Date(org.createdAt).toLocaleDateString()}</p>
                      </div>
                    </div>

                    <div className="mt-5 grid gap-6 md:grid-cols-2">
                      <div>
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-semibold text-foreground">Asset discoveries</p>
                          {assetReport && (
                            <span className="text-xs text-muted-foreground">
                              {assetReport.subdomains.length} assets · Risk {assetReport.aggregate.overallRiskScore}
                            </span>
                          )}
                        </div>
                        <div className="mt-2 rounded-lg border border-dashed border-border p-3">
                          {assetReport ? (
                            <ul className="space-y-2">
                              {assetReport.subdomains.slice(0, 5).map((subdomain) => (
                                <li key={subdomain.host} className="rounded bg-muted/30 p-2">
                                  <p className="text-sm font-medium text-foreground">{subdomain.host}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {subdomain.ips.join(", ") || "No IPs"} · Ports{" "}
                                    {subdomain.services.map((svc) => svc.port).join(", ") || "n/a"} · Risk{" "}
                                    {subdomain.riskScore}
                                  </p>
                                </li>
                              ))}
                              {assetReport.subdomains.length > 5 && (
                                <li className="text-xs text-muted-foreground">
                                  +{assetReport.subdomains.length - 5} more assets (view JSON output)
                                </li>
                              )}
                            </ul>
                          ) : (
                            <p className="text-sm text-muted-foreground">
                              Run an asset scan to enumerate subdomains and technologies.
                            </p>
                          )}
                        </div>
                      </div>
                      <div>
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-semibold text-foreground">Issue findings</p>
                          {issueReport && (
                            <span className="text-xs text-muted-foreground">
                              {issueReport.issues.length} issues detected
                            </span>
                          )}
                        </div>
                        <div className="mt-2 rounded-lg border border-dashed border-border p-3">
                          {issueReport && issueReport.issues.length > 0 ? (
                            <ul className="space-y-2">
                              {issueReport.issues.slice(0, 5).map((issue) => (
                                <li key={issue.id} className="rounded bg-muted/30 p-2">
                                  <div className="flex items-center justify-between">
                                    <p className="text-sm font-medium text-foreground">{issue.title}</p>
                                    <Badge
                                      variant={issue.severity === "Critical" ? "destructive" : "secondary"}
                                      className="text-xs"
                                    >
                                      {issue.severity}
                                    </Badge>
                                  </div>
                                  <p className="text-xs text-muted-foreground">{issue.remediation}</p>
                                </li>
                              ))}
                              {issueReport.issues.length > 5 && (
                                <li className="text-xs text-muted-foreground">
                                  +{issueReport.issues.length - 5} more issues in scan output
                                </li>
                              )}
                            </ul>
                          ) : (
                            <p className="text-sm text-muted-foreground">
                              Run an issue scan to populate this section with the latest findings.
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
              {organizations.length === 0 && (
                <div className="rounded-lg border border-dashed border-border p-6 text-center text-muted-foreground">
                  No organizations yet. Add one from the Organization Settings page to get started.
                </div>
              )}
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  )
}
