"use client"

import { useState, useEffect, useCallback } from "react"
import Link from "next/link"
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Checkbox } from "@/components/ui/checkbox"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { AlertCircle, CheckCircle2, ChevronDown, CircleDashed, Clock3, Loader2, PlayCircle, RefreshCw, Scan, ScrollText, SkipForward, XCircle } from "lucide-react"
import { OrganizationAvatar } from "@/components/organization/organization-avatar"
import { OrganizationCountryBadge } from "@/components/organization/organization-country-badge"
import { usePermissions } from "@/hooks/use-permissions"
import { useSettingsRbac } from "@/hooks/use-settings-rbac"
import { SettingsAccessGuard } from "@/components/global-settings/settings-access-guard"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { useOrganizations } from "@/hooks/use-organizations"
import { useAppDispatch } from "@/store/hooks"
import { clearDashboardCache } from "@/store/slices/dashboardSlice"
import { clearCacheByPattern } from "@/store/slices/apiCacheSlice"
import { apiClient } from "@/lib/api-client"
import {
  pollAssetEnrichmentJob,
  type AssetEnrichmentAuditLog,
} from "@/lib/cs-asset-enrichment"
import {
  domainManagementRowsFromOrganization,
  extractHostnameListFromOrganization,
  normalizeGlobalSettingsOrganizationPayload,
} from "@/lib/global-settings-organization-domains"
import {
  getOrgCountries,
  getOrgIndustries,
  getOrgRegions,
  getOrgSubRegions,
} from "@/lib/organization-geo-filters"
import { fetchWithAuth } from "@/lib/utils"
import { toast } from "sonner"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DeleteConfirmationModal } from "@/components/shared/delete-confirmation-modal"
import { Label } from "@/components/ui/label"

interface Organization {
  id?: number
  org_id?: string | number
  organization_id?: string | number
  brandName?: string
  brand_name?: string
  name?: string
  logoUrl?: string | null
  logo_url?: string | null
  domain?: string
  country?: string | string[]
  countries?: string[]
  region?: string
  regions?: string[]
  subRegions?: string[]
  industry?: string | string[]
  industries?: string[]
  domains?: string[]
  status?: string
  subscription?: string
  updatedAt?: string
  createdAt?: string
  rawData?: {
    domains?: Array<{
      name?: {
        name?: string
        supplier?: number
      }
      supplier?: number
    }>
    [key: string]: any
  }
}

export default function OrganizationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const urlParams = useParams()
  const { canEditOrganization, canManageEasmInitialScan, canSeeAuditLogs, isClient: isClientUser } = usePermissions()
  const { canSeeOrganizations, isLoading: settingsRbacLoading } = useSettingsRbac()
  const canConfigureInitialScan = canManageEasmInitialScan
  const { profile, isLoading: profileLoading } = useCurrentUserProfile()
  const { refetchOrganizations } = useOrganizations()
  const dispatch = useAppDispatch()
  const idFromRoute = (urlParams?.id as string) ?? null
  const [activeTab, setActiveTab] = useState("overview")
  const [organization, setOrganization] = useState<Organization | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [resolvedParams, setResolvedParams] = useState<{ id: string } | null>(null)
  const [refetchTrigger, setRefetchTrigger] = useState(0)
  const [domains, setDomains] = useState<any[]>([])
  const [isLoadingDomains, setIsLoadingDomains] = useState(false)
  const [isAddDomainDialogOpen, setIsAddDomainDialogOpen] = useState(false)
  const [newDomains, setNewDomains] = useState("")
  const [isAddingDomains, setIsAddingDomains] = useState(false)
  const [scanFrequency, setScanFrequency] = useState("daily")
  const [findingsScanFrequency, setFindingsScanFrequency] = useState("daily")
  const [ipCveScanFrequency, setIpCveScanFrequency] = useState("daily")
  const [portIssuesScanFrequency, setPortIssuesScanFrequency] = useState("daily")
  const [findingsScanAssetInputs, setFindingsScanAssetInputs] = useState<string[]>(["Domain"])
  const [findingsScanStatus, setFindingsScanStatus] = useState<string | null>(null)
  const [isScanning, setIsScanning] = useState(false)
  const [isFindingsScanning, setIsFindingsScanning] = useState(false)
  const [isIpCveScanning, setIsIpCveScanning] = useState(false)
  const [isPortIssuesScanning, setIsPortIssuesScanning] = useState(false)
  const [enrichmentScanAudits, setEnrichmentScanAudits] = useState<
    Array<{
      jobId: string
      assetType?: string
      target?: string
      status?: string
      triggeredAt?: string
      completedAt?: string | null
      error?: string | null
      auditTrail: Array<{
        step?: string
        status?: string
        domain?: string | null
        hostname?: string | null
        message?: string | null
        recordedAt?: string
      }>
    }>
  >([])
  const [isLoadingEnrichmentAudits, setIsLoadingEnrichmentAudits] = useState(false)
  const [enrichmentAuditsError, setEnrichmentAuditsError] = useState<string | null>(null)
  const [domainToRemove, setDomainToRemove] = useState<{ id: number; name: string } | null>(null)
  const [isRemovingDomain, setIsRemovingDomain] = useState(false)
  const [assignedSubscriptions, setAssignedSubscriptions] = useState<Array<{ id: number; subscriptionName?: string; name?: string; status?: string }>>([])

  useEffect(() => {
    params.then(setResolvedParams)
  }, [params])

  // Client users: only allow viewing organizations in their accessible list
  useEffect(() => {
    if (!resolvedParams?.id || !isClientUser || profileLoading || !profile?.id) return
    const checkAccess = async () => {
      try {
        const res = await apiClient.get<Array<{ id?: number; org_id?: number | string; organization_id?: number | string }>>(
          `/organizations/user/${profile.id}/accessible`
        )
        const list = Array.isArray(res?.data) ? res.data : []
        const idStr = resolvedParams.id
        const isAccessible = list.some(
          (org) =>
            String(org.id) === idStr ||
            String(org.org_id) === idStr ||
            String(org.organization_id) === idStr
        )
        if (!isAccessible) {
          router.replace('/global-settings/organizations')
        }
      } catch {
        router.replace('/global-settings/organizations')
      }
    }
    checkAccess()
  }, [resolvedParams?.id, isClientUser, profileLoading, profile?.id, router])

  // Helper function to get org_id from organization response (prioritize org_id field)
  const getOrgIdFromOrganization = useCallback((org: Organization | null): string | number | null => {
    if (!org) return null
    // Prioritize org_id from the API response
    return org.org_id ?? org.organization_id ?? org.id ?? null
  }, [])

  const FINDINGS_SCAN_ASSET_OPTIONS: { value: string; label: string }[] = [
    { value: 'Domain', label: 'Domain' },
    { value: 'Hostname', label: 'Hostname' },
    { value: 'IP', label: 'IP' },
    { value: 'Website', label: 'Website' },
  ]
  const findingsScanLabelByValue = Object.fromEntries(FINDINGS_SCAN_ASSET_OPTIONS.map((o) => [o.value, o.label]))

  const findingsAssetInputForApi = (v: string) => (v === 'Website' ? 'Web' : v)

  useEffect(() => {
    if (!resolvedParams) return
    
    const fetchOrganization = async () => {
      setIsLoading(true)
      try {
        const response = await apiClient.get<Organization>(`/organizations/${resolvedParams.id}`)
        
        if (response.error) {
          const isForbidden = response.status === 403 || /access|forbidden/i.test(response.error)
          const msg = isForbidden
            ? 'You do not have access to this organization.'
            : (response.error || 'Failed to fetch organization')
          toast.error(msg)
          router.push('/global-settings/organizations')
        } else if (response.data) {
          setOrganization(normalizeGlobalSettingsOrganizationPayload(response.data as Record<string, unknown>) as Organization)
          const orgId = response.data.id ?? resolvedParams.id
          if (orgId != null) {
            try {
              const subRes = await apiClient.get<Array<{ id: number; subscriptionName?: string; name?: string; status?: string }>>(
                `/subscriptions/by-organization/${orgId}`,
              )
              if (!subRes.error && Array.isArray(subRes.data)) {
                setAssignedSubscriptions(subRes.data)
              }
            } catch {
              setAssignedSubscriptions([])
            }
          }
        }
      } catch (err: any) {
        toast.error(err.message || 'Failed to fetch organization')
        router.push('/global-settings/organizations')
      } finally {
        setIsLoading(false)
      }
    }

    fetchOrganization()
  }, [resolvedParams, router, refetchTrigger])

  // Refetch when returning from edit so view shows latest data immediately
  useEffect(() => {
    if (searchParams.get("updated") !== "1" || !resolvedParams?.id) return
    // Invalidate API cache so refetch returns fresh data, not cached response
    dispatch(clearCacheByPattern({ pattern: `/api/organizations/${resolvedParams.id}` }))
    setRefetchTrigger((prev) => prev + 1)
    router.replace(pathname ?? `/global-settings/organizations/${resolvedParams.id}`)
  }, [searchParams, resolvedParams?.id, pathname, router, dispatch])

  // Open tab from ?tab= query (e.g. Edit page "Domains & Brand Names" link, or initial scan deep link)
  useEffect(() => {
    const tab = searchParams.get("tab")
    if (tab === "domains") setActiveTab("domains")
    else if (tab === "initial-scan" && canManageEasmInitialScan) setActiveTab("initial-scan")
  }, [searchParams, canManageEasmInitialScan])

  useEffect(() => {
    if (!canManageEasmInitialScan && activeTab === "initial-scan") {
      setActiveTab("overview")
    }
  }, [canManageEasmInitialScan, activeTab])

  const syncDomainsFromOrganization = useCallback((org?: Organization | null) => {
    if (!org) {
      setDomains([])
      return
    }
    setIsLoadingDomains(true)
    try {
      setDomains(domainManagementRowsFromOrganization(org))
    } finally {
      setIsLoadingDomains(false)
    }
  }, [])

  useEffect(() => {
    if (organization) {
      syncDomainsFromOrganization(organization)
    }
  }, [organization, syncDomainsFromOrganization])

  const loadEnrichmentAuditLogs = useCallback(async (organizationId: string) => {
    const byNewest = (a?: string | null, b?: string | null) => {
      const aTime = a ? new Date(a).getTime() : 0
      const bTime = b ? new Date(b).getTime() : 0
      return bTime - aTime
    }

    setIsLoadingEnrichmentAudits(true)
    setEnrichmentAuditsError(null)
    try {
      const response = await apiClient.getOrganizationScanAuditLogs(organizationId)
      if (response.error) {
        // Fallback for users who can view latest job audit but not full scan audit trail
        const latest = await apiClient.getLatestOrganizationEnrichmentAuditLogs(organizationId)
        if (latest.error) {
          throw new Error(response.error || latest.error)
        }
        const job = latest.data?.job
        const logs = Array.isArray(latest.data?.auditLogs) ? latest.data.auditLogs : []
        setEnrichmentScanAudits(
          job
            ? [
                {
                  jobId: String(job.jobId ?? ""),
                  assetType: job.asset_type,
                  target: job.target,
                  status: job.status,
                  triggeredAt: job.createdAt,
                  completedAt: job.completedAt,
                  error: job.error,
                  auditTrail: logs
                    .map((log: AssetEnrichmentAuditLog) => ({
                      step: log.step,
                      status: log.status,
                      domain: log.domain,
                      hostname: log.hostname,
                      message: log.message,
                      recordedAt: log.createdAt ?? log.recordedAt,
                    }))
                    .sort((a, b) => byNewest(a.recordedAt, b.recordedAt)),
                },
              ]
            : [],
        )
        return
      }

      const scans = Array.isArray(response.data?.scans) ? response.data.scans : []
      const latestScan = scans
        .map((scan: {
          jobId?: string
          assetType?: string
          target?: string
          status?: string
          triggeredAt?: string
          completedAt?: string | null
          error?: string | null
          auditTrail?: Array<{
            step?: string
            status?: string
            domain?: string | null
            hostname?: string | null
            message?: string | null
            recordedAt?: string
          }>
        }) => ({
          jobId: String(scan.jobId ?? ""),
          assetType: scan.assetType,
          target: scan.target,
          status: scan.status,
          triggeredAt: scan.triggeredAt,
          completedAt: scan.completedAt,
          error: scan.error,
          auditTrail: (Array.isArray(scan.auditTrail) ? scan.auditTrail : [])
            .slice()
            .sort((a, b) => byNewest(a.recordedAt, b.recordedAt)),
        }))
        .sort((a, b) => byNewest(a.triggeredAt, b.triggeredAt))[0]

      setEnrichmentScanAudits(latestScan ? [latestScan] : [])
    } catch (err: unknown) {
      setEnrichmentScanAudits([])
      setEnrichmentAuditsError(
        err instanceof Error ? err.message : "Failed to load enrichment audit logs",
      )
    } finally {
      setIsLoadingEnrichmentAudits(false)
    }
  }, [])

  useEffect(() => {
    if (activeTab !== "audit" || !resolvedParams?.id || !canSeeAuditLogs) return
    void loadEnrichmentAuditLogs(resolvedParams.id)
  }, [activeTab, resolvedParams?.id, canSeeAuditLogs, loadEnrichmentAuditLogs])

  const handleAddDomains = async () => {
    if (!resolvedParams?.id || !newDomains.trim()) {
      toast.error('Please enter at least one domain')
      return
    }
    const orgId = getOrgIdFromOrganization(organization) || resolvedParams.id
    if (!orgId) {
      toast.error('Organization ID not found')
      return
    }
    setIsAddingDomains(true)
    try {
      const domainList = newDomains.split(',').map(d => d.trim()).filter(d => d.length > 0)
      const response = await apiClient.post(`/organizations/${orgId}/domains`, {
        domains: domainList,
      })
      if (response.error) {
        toast.error(response.error)
      } else {
        const result = response.data
        const added = result?.added ?? (Array.isArray(result) ? result : [])
        if (added.length > 0) {
          const newItems = added.map((d: { id?: number; domain?: string; name?: string; isShared?: boolean }) => ({
            id: d.id,
            domain: d.domain ?? d.name,
            name: d.domain ?? d.name,
            status: d.isShared ? "pending" : "active",
            isShared: d.isShared ?? false,
          }))
          setDomains((prev) => [...prev, ...newItems])
        } else {
          setRefetchTrigger((p) => p + 1)
        }
        toast.success('Domains added successfully')
        setIsAddDomainDialogOpen(false)
        setNewDomains("")
        refetchOrganizations()
        dispatch(clearDashboardCache())

        // Trigger asset enrichment for each added domain and poll status
        for (const domain of domainList) {
          try {
            const orgIdString = typeof orgId === 'string' ? orgId : String(orgId)
            const scanResponse = await apiClient.enrichDomainAssets(domain, orgIdString)

            if (scanResponse.error) {
              console.warn(`Failed to trigger enrichment for domain ${domain}:`, scanResponse.error)
              continue
            }

            const jobId = scanResponse.data?.jobId
            if (!jobId) {
              console.warn(`No job ID returned for domain ${domain} enrichment`)
              continue
            }

            toast.info(`Asset enrichment for "${domain}" has started. Checking status every 10 seconds...`)

            const { status, data, timedOut } = await pollAssetEnrichmentJob(jobId, {
              onStatus: (normalizedStatus) => {
                if (normalizedStatus === 'running') {
                  toast.info(`Asset enrichment for "${domain}" is running. This may take a few minutes.`)
                }
              },
            })

            if (status === 'completed' || status === 'success') {
              toast.success(`Asset enrichment for "${domain}" completed successfully.`)
            } else if (status === 'failed' || status === 'error') {
              toast.error(
                data?.job?.error ||
                  data?.message ||
                  `Enrichment failed for ${domain}`,
              )
            } else if (timedOut) {
              toast.warning(`Enrichment for ${domain} is still pending after 10 minutes`)
            }
          } catch (err: any) {
            console.warn(`Failed to enrich domain ${domain}:`, err)
          }
        }
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to add domains')
    } finally {
      setIsAddingDomains(false)
    }
  }

  const openRemoveDomainModal = (domain: { id: number; domain?: string; name?: string }) => {
    setDomainToRemove({
      id: domain.id,
      name: domain.domain || domain.name || String(domain.id),
    })
  }

  const confirmRemoveDomain = async () => {
    if (!domainToRemove) return
    const domainId = domainToRemove.id
    setIsRemovingDomain(true)
    try {
      const response = await apiClient.delete(`/organizations/domains/${domainId}`)
      if (response.error) {
        toast.error(response.error)
      } else {
        setDomains((prev) => prev.filter((d) => d.id !== domainId))
        setDomainToRemove(null)
        toast.success('Domain removed successfully')
        refetchOrganizations()
        dispatch(clearDashboardCache())
        setRefetchTrigger((p) => p + 1)
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to remove domain')
    } finally {
      setIsRemovingDomain(false)
    }
  }

  if (isLoading || !organization) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  const orgId = getOrgIdFromOrganization(organization) || resolvedParams?.id || 'N/A'
  const orgName = organization.brandName || organization.brand_name || organization.name || 'Unnamed Organization'
  const regions = getOrgRegions(organization)
  const countries = getOrgCountries(organization)
  const industries = getOrgIndustries(organization)
  const subRegions = getOrgSubRegions(organization)

  const formatEnrichmentScanTarget = (target?: string | null) => {
    if (!target?.trim()) return "Enrichment job"
    const trimmed = target.trim()
    // Backend stores org-batch jobs as `org:<id>` or `org:<id>:certificates`
    const orgTargetMatch = trimmed.match(/^org:([^:]+)(?::(.+))?$/i)
    if (orgTargetMatch) {
      const suffix = orgTargetMatch[2]?.trim()
      if (suffix) {
        return `${orgName} (${suffix.replace(/[_-]+/g, " ")})`
      }
      return orgName
    }
    return trimmed
  }

  const formatEnrichmentStepLabel = (step?: string | null) => {
    if (!step?.trim()) return "—"
    return step
      .split(/[_-]+/)
      .filter(Boolean)
      .map((part) => {
        const upper = part.toUpperCase()
        if (["DNS", "IP", "PTR", "TLS", "WAF", "WHOIS"].includes(upper)) return upper
        return part.charAt(0).toUpperCase() + part.slice(1)
      })
      .join(" ")
  }

  const enrichmentAuditStatusTone = (status?: string | null) => {
    const normalized = String(status || "").toLowerCase()
    if (normalized === "completed" || normalized === "success") {
      return { icon: CheckCircle2 }
    }
    if (normalized === "failed" || normalized === "error") {
      return { icon: XCircle }
    }
    if (normalized === "skipped") {
      return { icon: SkipForward }
    }
    if (normalized === "started" || normalized === "running" || normalized === "pending" || normalized === "in_progress") {
      return { icon: PlayCircle }
    }
    return { icon: CircleDashed }
  }

  const countEnrichmentAuditStatuses = (
    trail: Array<{ status?: string | null }>,
  ): {
    started: number
    completed: number
    failed: number
    skipped: number
    running: number
    other: number
    total: number
  } => {
    const counts = {
      started: 0,
      completed: 0,
      failed: 0,
      skipped: 0,
      running: 0,
      other: 0,
      total: trail.length,
    }
    for (const entry of trail) {
      const status = String(entry.status || "").toLowerCase()
      if (status === "started") counts.started += 1
      else if (status === "completed" || status === "success") counts.completed += 1
      else if (status === "failed" || status === "error") counts.failed += 1
      else if (status === "skipped") counts.skipped += 1
      else if (status === "running" || status === "in_progress" || status === "pending") counts.running += 1
      else if (status) counts.other += 1
    }
    return counts
  }

  const enrichmentAuditStatusTotals = enrichmentScanAudits.reduce(
    (acc, scan) => {
      const counts = countEnrichmentAuditStatuses(scan.auditTrail)
      acc.started += counts.started
      acc.completed += counts.completed
      acc.failed += counts.failed
      acc.skipped += counts.skipped
      acc.running += counts.running
      acc.other += counts.other
      acc.total += counts.total
      return acc
    },
    { started: 0, completed: 0, failed: 0, skipped: 0, running: 0, other: 0, total: 0 },
  )

  const latestEnrichmentScan = enrichmentScanAudits[0] ?? null

  return (
    <SettingsAccessGuard allowed={canSeeOrganizations} isLoading={settingsRbacLoading}>
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <OrganizationAvatar organization={organization} size="xl" />
        <div>
          <h1 className="text-3xl font-bold">{orgName}</h1>
          <p className="text-sm text-muted-foreground">Brand ID {orgId}</p>
        </div>
        <Badge variant="default">{organization.status || 'Active'}</Badge>
        {organization.subscription && (
          <Badge variant="outline">{organization.subscription}</Badge>
        )}
        {canEditOrganization && (
          <div className="ml-auto">
            <Button 
              size="sm" 
              variant="outline" 
              className="bg-transparent"
              asChild
            >
              <Link href={`/global-settings/organizations/${idFromRoute ?? resolvedParams?.id ?? organization?.id ?? orgId}/edit`}>
                Edit Organization
              </Link>
            </Button>
          </div>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="domains">Domains</TabsTrigger>
          {canManageEasmInitialScan && (
            <TabsTrigger value="initial-scan">Initial Scan</TabsTrigger>
          )}
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Organization Profile</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-border bg-muted/20 p-3 md:col-span-2 flex items-center gap-4">
                <OrganizationAvatar organization={organization} size="lg" />
                <div>
                  <p className="text-xs text-muted-foreground">Organization</p>
                  <p className="mt-1 text-lg font-semibold text-foreground">{orgName}</p>
                </div>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Countries</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {countries.length > 0 ? (
                    countries.map((country, idx) => (
                      <OrganizationCountryBadge key={idx} country={country} />
                    ))
                  ) : (
                    <span className="text-sm text-muted-foreground">N/A</span>
                  )}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Industries</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {industries.length > 0 ? (
                    industries.map((industry, idx) => (
                      <Badge key={idx} variant="outline">
                        {industry}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-sm text-muted-foreground">N/A</span>
                  )}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Regions</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {regions.length > 0 ? (
                    regions.map((region, idx) => (
                      <Badge key={idx} variant="outline">
                        {region}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-sm text-muted-foreground">N/A</span>
                  )}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Sub-Regions</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {subRegions.length > 0 ? (
                    subRegions.map((subRegion, idx) => (
                      <Badge key={idx} variant="outline">
                        {subRegion}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-sm text-muted-foreground">N/A</span>
                  )}
                </div>
              </div>
              {assignedSubscriptions.length > 0 && (
                <div className="rounded-lg border border-border bg-muted/20 p-3 md:col-span-2">
                  <p className="text-xs text-muted-foreground">Assigned subscriptions</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {assignedSubscriptions.map((sub) => (
                      <Link key={sub.id} href={`/global-settings/subscriptions/${sub.id}`}>
                        <Badge variant="secondary" className="cursor-pointer hover:bg-muted">
                          {sub.subscriptionName ?? sub.name ?? "Unnamed subscription"}
                          {sub.status ? ` (${sub.status})` : ""}
                        </Badge>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="domains" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <CardTitle>Domains & Brand Names</CardTitle>
              {canEditOrganization && (
                <Button size="sm" onClick={() => setIsAddDomainDialogOpen(true)}>Add Domain</Button>
              )}
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border border-border bg-card/60">
                {isLoadingDomains ? (
                  <div className="flex items-center justify-center p-8">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Domain</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {domains.length > 0 ? (
                        domains.map((domain: any) => (
                          <TableRow key={domain.id || domain.domain} className="text-sm">
                            <TableCell className="font-semibold text-foreground">{domain.domain || domain.name}</TableCell>
                            <TableCell>
                              <Badge variant={domain.status === 'approved' || domain.isShared === false ? "default" : "secondary"}>
                                {domain.status === 'pending' ? 'Pending' : domain.isShared ? 'Shared' : 'Active'}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {domain.isShared ? 'Shared Domain' : 'Organization Domain'}
                            </TableCell>
                            <TableCell>
                              {domain.fromRawData ? (
                                <span className="text-xs text-muted-foreground">From Organization Data</span>
                              ) : canEditOrganization ? (
                                <Button 
                                  size="sm" 
                                  variant="ghost"
                                  onClick={() => openRemoveDomainModal(domain)}
                                >
                                  Remove
                                </Button>
                              ) : (
                                <span className="text-xs text-muted-foreground">—</span>
                              )}
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center text-muted-foreground">
                            No domains configured
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {canManageEasmInitialScan && (
        <TabsContent value="initial-scan" className="mt-4 space-y-4">
          {/* Assets initial scan */}
          <Card>
            <CardHeader>
              <CardTitle>Assets – Initial Scan</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="scanFrequency">Frequency</Label>
                {canConfigureInitialScan ? (
                  <Select value={scanFrequency} onValueChange={setScanFrequency}>
                    <SelectTrigger id="scanFrequency" className="w-full md:w-[300px]">
                      <SelectValue placeholder="Select frequency" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hourly">Hourly</SelectItem>
                      <SelectItem value="daily">Daily</SelectItem>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="text-sm text-muted-foreground capitalize">{scanFrequency}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  Runs asset enrichment for this organization (domains, DNS, hostnames, IPs, open ports, certificates, websites, technologies, social media, mobile apps).
                </p>
              </div>
              {canConfigureInitialScan && (
              <div className="pt-4">
                <Button
                  onClick={async () => {
                    if (!resolvedParams?.id) {
                      toast.error('Organization ID not found')
                      return
                    }

                    const domainList = domainManagementRowsFromOrganization(organization)
                    if (domainList.length === 0) {
                      toast.error('No domains found for this organization. Please add domains first.')
                      return
                    }

                    setIsScanning(true)
                    let scanToastId: string | number | undefined
                    try {
                      const orgScanResponse = await apiClient.enrichOrganizationAssets(resolvedParams.id)

                      if (orgScanResponse.error) {
                        toast.error(
                          orgScanResponse.error ||
                            orgScanResponse.message ||
                            'Failed to start asset enrichment',
                        )
                        return
                      }

                      const jobId =
                        orgScanResponse.data?.jobId ||
                        (orgScanResponse.data as { job_id?: string } | undefined)?.job_id ||
                        null

                      if (!jobId) {
                        toast.warning('Enrichment started but no job ID was returned for polling.')
                        return
                      }

                      scanToastId = toast.loading('Asset enrichment running…', {
                        duration: Number.POSITIVE_INFINITY,
                        description: (
                          <div className="mt-2 w-full">
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                              <div
                                className="h-full rounded-full bg-primary"
                                style={{
                                  width: '40%',
                                  animation: 'scan-running-bar 1.5s ease-in-out infinite',
                                }}
                              />
                            </div>
                          </div>
                        ),
                      })

                      const { status, data, timedOut } = await pollAssetEnrichmentJob(jobId)

                      if (scanToastId != null) toast.dismiss(scanToastId)

                      if (status === 'completed' || status === 'success') {
                        toast.success('Asset enrichment completed.')
                      } else if (status === 'failed' || status === 'error') {
                        toast.error(
                          data?.job?.error ||
                            data?.message ||
                            'Asset enrichment failed',
                        )
                      } else if (timedOut) {
                        toast.warning(
                          'Asset enrichment is still running after 10 minutes. Check Audit Log later for status.',
                        )
                      }
                    } catch (err: any) {
                      if (scanToastId != null) toast.dismiss(scanToastId)
                      toast.error(err.message || 'Failed to start asset enrichment')
                    } finally {
                      setIsScanning(false)
                    }
                  }}
                  disabled={isScanning}
                  className="w-full sm:w-auto"
                >
                  {isScanning ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Enriching Assets...
                    </>
                  ) : (
                    <>
                      <Scan className="mr-2 h-4 w-4" />
                      Start Scan
                    </>
                  )}
                </Button>
              </div>
              )}
            </CardContent>
          </Card>

          {/* Findings initial scan */}
          <Card>
            <CardHeader>
              <CardTitle>Findings – Initial Scan</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="findingsScanFrequency">Frequency</Label>
                {canConfigureInitialScan ? (
                  <Select value={findingsScanFrequency} onValueChange={setFindingsScanFrequency}>
                    <SelectTrigger id="findingsScanFrequency" className="w-full md:w-[300px]">
                      <SelectValue placeholder="Select frequency" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hourly">Hourly</SelectItem>
                      <SelectItem value="daily">Daily</SelectItem>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="text-sm text-muted-foreground capitalize">{findingsScanFrequency}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  Set how often the initial scan should run for findings (issues) for this organization.
                </p>
              </div>
              {canConfigureInitialScan && (
                <div className="pt-4 flex flex-wrap items-center gap-3">
                  <div className="space-y-2">
                    <Label>Asset types</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" className="w-full sm:w-[260px] justify-between" disabled={isFindingsScanning}>
                          <span className="truncate">
                            {findingsScanAssetInputs.length === 0
                              ? "Select types..."
                              : findingsScanAssetInputs.length <= 2
                                ? findingsScanAssetInputs.map((v) => findingsScanLabelByValue[v] ?? v).join(", ")
                                : `${findingsScanAssetInputs.length} types selected`}
                          </span>
                          <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[260px] p-2" align="start">
                        <div className="max-h-[280px] overflow-y-auto space-y-2">
                          {FINDINGS_SCAN_ASSET_OPTIONS.map((option) => (
                            <label
                              key={option.value}
                              className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm cursor-pointer hover:bg-accent"
                            >
                              <Checkbox
                                checked={findingsScanAssetInputs.includes(option.value)}
                                onCheckedChange={(checked) => {
                                  if (checked) {
                                    setFindingsScanAssetInputs((prev) => [...prev, option.value].sort())
                                  } else {
                                    setFindingsScanAssetInputs((prev) => prev.filter((t) => t !== option.value))
                                  }
                                }}
                              />
                              {option.label}
                            </label>
                          ))}
                        </div>
                        <p className="text-xs text-muted-foreground mt-2 pt-2 border-t">Scan can run for multiple types at once.</p>
                      </PopoverContent>
                    </Popover>
                    <p className="text-xs text-muted-foreground">Types sent as asset_input; one scan job per type.</p>
                  </div>
                  <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-end">
                    <Button
                      onClick={async () => {
                        if (!resolvedParams?.id) {
                          toast.error('Organization ID not found')
                          return
                        }
                        const orgId = getOrgIdFromOrganization(organization) || resolvedParams.id
                        if (!orgId) {
                          toast.error('Organization ID not found')
                          return
                        }
                        const numericOrgId = typeof organization?.id === 'number' ? organization.id : Number(resolvedParams.id)
                        if (!numericOrgId || Number.isNaN(numericOrgId)) {
                          toast.error('Organization ID must be numeric for findings scan.')
                          return
                        }
                        if (findingsScanAssetInputs.length === 0) {
                          toast.error('Select at least one asset type.')
                          return
                        }
                        setIsFindingsScanning(true)
                        setFindingsScanStatus('Initiating...')
                        const orgIdStr = String(orgId)
                        let atLeastOneStarted = false
                        try {
                          // Process one asset type at a time: start scan → poll until complete → then next type
                          for (const assetInput of findingsScanAssetInputs) {
                            let targets: string[] = []
                            try {
                              if (assetInput === 'Domain') {
                                targets = extractHostnameListFromOrganization(organization)
                              } else if (assetInput === 'Hostname') {
                                const res = await apiClient.getHostnames(orgIdStr, { page: 1, limit: 100 })
                                const raw = res?.data
                                const list = Array.isArray(raw) ? raw : (raw && typeof raw === 'object' && Array.isArray((raw as any).data)) ? (raw as any).data : []
                                targets = list.map((h: any) => h.hostname || h.name).filter(Boolean)
                              } else if (assetInput === 'IP') {
                                const res = await apiClient.get(`/cs-ips?org_id=${encodeURIComponent(orgIdStr)}`, undefined, true)
                                const raw = res?.data
                                const list = Array.isArray(raw) ? raw : (raw && typeof raw === 'object' && Array.isArray((raw as any).data)) ? (raw as any).data : (Array.isArray((res as any)?.data?.items) ? (res as any).data.items : [])
                                targets = list.map((i: any) => i.ip_address || i.ip || i.name).filter(Boolean)
                              } else if (assetInput === 'Website') {
                                const res = await apiClient.get(`/cs-websites?org_id=${encodeURIComponent(orgIdStr)}`, undefined, true)
                                const raw = res?.data
                                const list = Array.isArray(raw) ? raw : (raw && typeof raw === 'object' && Array.isArray((raw as any).data)) ? (raw as any).data : []
                                targets = list.map((w: any) => w.url || w.hostname || w.name).filter(Boolean)
                              }
                            } catch (err: any) {
                              console.warn(`[Findings scan] Failed to fetch targets for ${assetInput}:`, err?.message ?? err)
                              toast.warning(`${assetInput}: could not load targets (${err?.message ?? 'request failed'}). Skipping.`)
                              continue
                            }
                            if (!targets || targets.length === 0) {
                              toast.warning(`${assetInput}: no targets found. Add assets for this type or it will be skipped.`)
                              continue
                            }
                            const res = await fetchWithAuth('/api/scans/run-by-targets', {
                              method: 'POST',
                              body: JSON.stringify({
                                asset_input: findingsAssetInputForApi(assetInput),
                                org_id: numericOrgId,
                                initial_scan: true,
                                ...(targets.length > 0 ? { targets } : {}),
                              }),
                            })
                            const data = await res.json().catch(() => ({}))
                            if (!res.ok) {
                              toast.error(data?.error ?? data?.message ?? `Scan (${assetInput}) failed`)
                              continue
                            }
                            const jobId = data?.jobId ?? data?.job_id ?? data?.id
                            if (!jobId) {
                              toast.warning(`${assetInput}: no job ID returned. Skipping.`)
                              continue
                            }
                            atLeastOneStarted = true
                            setFindingsScanStatus(`${assetInput}: starting...`)
                            const scanToastId = toast.loading(
                              `${assetInput} scan running…`,
                              {
                                duration: Number.POSITIVE_INFINITY,
                                description: (
                                  <div className="mt-2 w-full">
                                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                      <div
                                        className="h-full rounded-full bg-primary"
                                        style={{
                                          width: '40%',
                                          animation: 'scan-running-bar 1.5s ease-in-out infinite',
                                        }}
                                      />
                                    </div>
                                  </div>
                                ),
                              }
                            )
                            let pollAttempts = 0
                            const maxPollAttempts = 180
                            let jobFailed = false
                            while (pollAttempts < maxPollAttempts) {
                              await new Promise((r) => setTimeout(r, 10000))
                              try {
                                const jobRes = await fetchWithAuth(`/api/scans/jobs/${encodeURIComponent(jobId)}`, {
                                  method: 'GET',
                                  headers: { Accept: 'application/json', 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
                                  cache: 'no-store',
                                })
                                if (!jobRes.ok) continue
                                const jobData = await jobRes.json()
                                const raw = jobData?.status ?? jobData?.state ?? jobData?.job?.status ?? 'pending'
                                const normalized = String(raw).toLowerCase()
                                if (normalized === 'completed' || normalized === 'complete' || normalized === 'success') {
                                  setFindingsScanStatus(`${assetInput}: complete`)
                                  toast.dismiss(scanToastId)
                                  toast.success(`${assetInput} scan completed.`)
                                  break
                                }
                                if (normalized === 'failed' || normalized === 'error') {
                                  toast.dismiss(scanToastId)
                                  toast.error(jobData?.message ?? jobData?.error ?? `${assetInput} scan failed: ${raw}`)
                                  jobFailed = true
                                  break
                                }
                                setFindingsScanStatus(`${assetInput}: ${raw}`)
                              } catch {
                                setFindingsScanStatus(`${assetInput}: checking...`)
                              }
                              pollAttempts++
                            }
                            if (pollAttempts >= maxPollAttempts && !jobFailed) {
                              toast.dismiss(scanToastId)
                              toast.warning(`${assetInput} scan still in progress. Moving to next type.`)
                            }
                          }
                          if (!atLeastOneStarted) {
                            toast.error('No scan jobs started. Add assets for the selected types or try other types.')
                          } else {
                            setFindingsScanStatus('All done')
                          }
                        } catch (err: any) {
                          toast.error(err?.message ?? 'Failed to initiate findings scan')
                        } finally {
                          setFindingsScanStatus(null)
                          setIsFindingsScanning(false)
                        }
                      }}
                      disabled={isFindingsScanning}
                      className="w-full sm:w-auto"
                    >
                      {isFindingsScanning ? (
                        'Scanning…'
                      ) : (
                        <>
                          <Scan className="mr-2 h-4 w-4" />
                          Start Findings Scan
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* IP-CVE initial scan (findings on IPs; taxonomy asset_input IP-CVE) */}
          <Card>
            <CardHeader>
              <CardTitle>IP-CVE – Initial Scan</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="ipCveScanFrequency">Frequency</Label>
                {canConfigureInitialScan ? (
                  <Select value={ipCveScanFrequency} onValueChange={setIpCveScanFrequency}>
                    <SelectTrigger id="ipCveScanFrequency" className="w-full md:w-[300px]">
                      <SelectValue placeholder="Select frequency" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hourly">Hourly</SelectItem>
                      <SelectItem value="daily">Daily</SelectItem>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="text-sm text-muted-foreground capitalize">{ipCveScanFrequency}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  Starts a CVE offline job for every IP in cs_ip for this organization. Polls job status until completion (same as other initial scans).
                </p>
              </div>
              {canConfigureInitialScan && (
                <div className="pt-4">
                  <Button
                    onClick={async () => {
                      if (!resolvedParams?.id) {
                        toast.error('Organization ID not found')
                        return
                      }
                      const orgId = getOrgIdFromOrganization(organization) || resolvedParams.id
                      if (!orgId) {
                        toast.error('Organization ID not found')
                        return
                      }
                      const numericOrgId = typeof organization?.id === 'number' ? organization.id : Number(resolvedParams.id)
                      if (!numericOrgId || Number.isNaN(numericOrgId)) {
                        toast.error('Organization ID must be numeric for IP-CVE scan.')
                        return
                      }
                      setIsIpCveScanning(true)
                      try {
                        const runRes = await fetchWithAuth('/api/scans/cve-offline/by-organization', {
                          method: 'POST',
                          body: JSON.stringify({ organization_id: numericOrgId }),
                        })
                        const data = await runRes.json().catch(() => ({}))
                        if (!runRes.ok) {
                          toast.error(data?.error ?? data?.message ?? 'IP-CVE scan failed')
                          return
                        }
                        const jobId = data?.jobId ?? data?.job_id ?? data?.id
                        if (!jobId) {
                          toast.warning('No job ID returned from IP-CVE scan.')
                          return
                        }
                        const scanToastId = toast.loading('IP-CVE scan running…', {
                          duration: Number.POSITIVE_INFINITY,
                          description: (
                            <div className="mt-2 w-full">
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                <div
                                  className="h-full rounded-full bg-primary"
                                  style={{
                                    width: '40%',
                                    animation: 'scan-running-bar 1.5s ease-in-out infinite',
                                  }}
                                />
                              </div>
                            </div>
                          ),
                        })
                        let pollAttempts = 0
                        const maxPollAttempts = 180
                        let jobFailed = false
                        while (pollAttempts < maxPollAttempts) {
                          await new Promise((r) => setTimeout(r, 10000))
                          try {
                            const jobRes = await fetchWithAuth(`/api/scans/jobs/${encodeURIComponent(jobId)}`, {
                              method: 'GET',
                              headers: { Accept: 'application/json', 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
                              cache: 'no-store',
                            })
                            if (!jobRes.ok) continue
                            const jobData = await jobRes.json()
                            const raw = jobData?.status ?? jobData?.state ?? jobData?.job?.status ?? 'pending'
                            const normalized = String(raw).toLowerCase()
                            if (normalized === 'completed' || normalized === 'complete' || normalized === 'success') {
                              toast.dismiss(scanToastId)
                              toast.success('IP-CVE scan completed.')
                              break
                            }
                            if (normalized === 'failed' || normalized === 'error') {
                              toast.dismiss(scanToastId)
                              toast.error(jobData?.message ?? jobData?.error ?? `IP-CVE scan failed: ${raw}`)
                              jobFailed = true
                              break
                            }
                          } catch {
                            /* continue polling */
                          }
                          pollAttempts++
                        }
                        if (pollAttempts >= maxPollAttempts && !jobFailed) {
                          toast.dismiss(scanToastId)
                          toast.warning('IP-CVE scan still in progress. Check jobs API for status.')
                        }
                      } catch (err: any) {
                        toast.error(err?.message ?? 'Failed to initiate IP-CVE scan')
                      } finally {
                        setIsIpCveScanning(false)
                      }
                    }}
                    disabled={isIpCveScanning}
                    className="w-full sm:w-auto"
                  >
                    {isIpCveScanning ? (
                      'Scanning…'
                    ) : (
                      <>
                        <Scan className="mr-2 h-4 w-4" />
                        Start IP-CVE Scan
                      </>
                    )}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Port Issues initial scan */}
          <Card>
            <CardHeader>
              <CardTitle>Port Issues – Initial Scan</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="portIssuesScanFrequency">Frequency</Label>
                {canConfigureInitialScan ? (
                  <Select value={portIssuesScanFrequency} onValueChange={setPortIssuesScanFrequency}>
                    <SelectTrigger id="portIssuesScanFrequency" className="w-full md:w-[300px]">
                      <SelectValue placeholder="Select frequency" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hourly">Hourly</SelectItem>
                      <SelectItem value="daily">Daily</SelectItem>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="text-sm text-muted-foreground capitalize">{portIssuesScanFrequency}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  Starts a passive port issues job for all organization IPs. Polls job status until completion (same as IP-CVE scan).
                </p>
              </div>
              {canConfigureInitialScan && (
                <div className="pt-4">
                  <Button
                    onClick={async () => {
                      if (!resolvedParams?.id) {
                        toast.error('Organization ID not found')
                        return
                      }
                      const orgId = getOrgIdFromOrganization(organization) || resolvedParams.id
                      if (!orgId) {
                        toast.error('Organization ID not found')
                        return
                      }
                      const numericOrgId = typeof organization?.id === 'number' ? organization.id : Number(resolvedParams.id)
                      if (!numericOrgId || Number.isNaN(numericOrgId)) {
                        toast.error('Organization ID must be numeric for Port Issues scan.')
                        return
                      }
                      setIsPortIssuesScanning(true)
                      try {
                        const runRes = await fetchWithAuth('/api/scans/port-issues-offline/by-organization', {
                          method: 'POST',
                          body: JSON.stringify({ organization_id: numericOrgId }),
                        })
                        const data = await runRes.json().catch(() => ({}))
                        if (!runRes.ok) {
                          toast.error(data?.error ?? data?.message ?? 'Port Issues scan failed')
                          return
                        }
                        const jobId = data?.jobId ?? data?.job_id ?? data?.id
                        if (!jobId) {
                          toast.warning('No job ID returned from Port Issues scan.')
                          return
                        }
                        const scanToastId = toast.loading('Port Issues scan running…', {
                          duration: Number.POSITIVE_INFINITY,
                          description: (
                            <div className="mt-2 w-full">
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                <div
                                  className="h-full rounded-full bg-primary"
                                  style={{
                                    width: '40%',
                                    animation: 'scan-running-bar 1.5s ease-in-out infinite',
                                  }}
                                />
                              </div>
                            </div>
                          ),
                        })
                        let pollAttempts = 0
                        const maxPollAttempts = 180
                        let jobFailed = false
                        while (pollAttempts < maxPollAttempts) {
                          await new Promise((r) => setTimeout(r, 10000))
                          try {
                            const jobRes = await fetchWithAuth(`/api/scans/jobs/${encodeURIComponent(jobId)}`, {
                              method: 'GET',
                              headers: { Accept: 'application/json', 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
                              cache: 'no-store',
                            })
                            if (!jobRes.ok) continue
                            const jobData = await jobRes.json()
                            const raw = jobData?.status ?? jobData?.state ?? jobData?.job?.status ?? 'pending'
                            const normalized = String(raw).toLowerCase()
                            if (normalized === 'completed' || normalized === 'complete' || normalized === 'success') {
                              toast.dismiss(scanToastId)
                              toast.success('Port Issues scan completed.')
                              break
                            }
                            if (normalized === 'failed' || normalized === 'error') {
                              toast.dismiss(scanToastId)
                              toast.error(jobData?.message ?? jobData?.error ?? `Port Issues scan failed: ${raw}`)
                              jobFailed = true
                              break
                            }
                          } catch {
                            /* continue polling */
                          }
                          pollAttempts++
                        }
                        if (pollAttempts >= maxPollAttempts && !jobFailed) {
                          toast.dismiss(scanToastId)
                          toast.warning('Port Issues scan still in progress. Check jobs API for status.')
                        }
                      } catch (err: any) {
                        toast.error(err?.message ?? 'Failed to initiate Port Issues scan')
                      } finally {
                        setIsPortIssuesScanning(false)
                      }
                    }}
                    disabled={isPortIssuesScanning}
                    className="w-full sm:w-auto"
                  >
                    {isPortIssuesScanning ? (
                      'Scanning…'
                    ) : (
                      <>
                        <Scan className="mr-2 h-4 w-4" />
                        Start Port Issues Scan
                      </>
                    )}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        )}

        <TabsContent value="audit" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="space-y-1">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <ScrollText className="h-5 w-5 text-muted-foreground" />
                    Asset Enrichment Audit Log
                  </CardTitle>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Latest enrichment job status and step-by-step trail for this organization.
                  </p>
                </div>
                {canSeeAuditLogs && resolvedParams?.id && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="bg-transparent"
                    disabled={isLoadingEnrichmentAudits}
                    onClick={() => void loadEnrichmentAuditLogs(resolvedParams.id)}
                  >
                    {isLoadingEnrichmentAudits ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <RefreshCw className="mr-2 h-4 w-4" />
                    )}
                    Refresh
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {!canSeeAuditLogs ? (
                <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border py-12 text-center">
                  <AlertCircle className="h-8 w-8 text-muted-foreground" />
                  <p className="text-sm font-medium text-foreground">Access restricted</p>
                  <p className="max-w-sm text-sm text-muted-foreground">
                    You do not have permission to view enrichment audit logs.
                  </p>
                </div>
              ) : isLoadingEnrichmentAudits ? (
                <div className="flex flex-col items-center gap-3 py-14 text-sm text-muted-foreground">
                  <Loader2 className="h-6 w-6 animate-spin" />
                  Loading latest enrichment audit logs...
                </div>
              ) : enrichmentAuditsError ? (
                <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border py-12 text-center">
                  <XCircle className="h-8 w-8 text-muted-foreground" />
                  <p className="text-sm font-medium text-foreground">Failed to load audit logs</p>
                  <p className="max-w-md text-sm text-muted-foreground">{enrichmentAuditsError}</p>
                </div>
              ) : !latestEnrichmentScan ? (
                <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border py-12 text-center">
                  <ScrollText className="h-8 w-8 text-muted-foreground" />
                  <p className="text-sm font-medium text-foreground">No enrichment jobs yet</p>
                  <p className="max-w-sm text-sm text-muted-foreground">
                    Run an asset enrichment scan from Initial Scan to populate this trail.
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
                    {[
                      {
                        label: "Total steps",
                        value: enrichmentAuditStatusTotals.total,
                        icon: CircleDashed,
                      },
                      {
                        label: "Started",
                        value: enrichmentAuditStatusTotals.started,
                        icon: PlayCircle,
                      },
                      {
                        label: "Completed",
                        value: enrichmentAuditStatusTotals.completed,
                        icon: CheckCircle2,
                      },
                      {
                        label: "Failed",
                        value: enrichmentAuditStatusTotals.failed,
                        icon: XCircle,
                      },
                      {
                        label: "Skipped",
                        value: enrichmentAuditStatusTotals.skipped,
                        icon: SkipForward,
                      },
                      {
                        label: "Running",
                        value: enrichmentAuditStatusTotals.running,
                        icon: Clock3,
                      },
                    ].map((item) => {
                      const Icon = item.icon
                      return (
                        <div
                          key={item.label}
                          className="rounded-xl border border-border bg-muted/20 px-3.5 py-3"
                        >
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                              {item.label}
                            </p>
                            <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                          </div>
                          <p className="text-2xl font-semibold tabular-nums text-foreground">
                            {item.value}
                          </p>
                        </div>
                      )
                    })}
                  </div>

                  <div className="overflow-hidden rounded-xl border border-border bg-card/60">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border bg-muted/15 px-4 py-4 sm:px-5">
                      <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-base font-semibold text-foreground">
                            {formatEnrichmentScanTarget(latestEnrichmentScan.target)}
                          </p>
                          {latestEnrichmentScan.status && (
                            <Badge variant="outline" className="capitalize">
                              {latestEnrichmentScan.status}
                            </Badge>
                          )}
                          {latestEnrichmentScan.assetType && (
                            <Badge variant="secondary" className="capitalize">
                              {latestEnrichmentScan.assetType}
                            </Badge>
                          )}
                        </div>
                        <p className="font-mono text-[11px] text-muted-foreground break-all">
                          {latestEnrichmentScan.jobId}
                        </p>
                      </div>
                      <div className="space-y-1 text-right text-xs text-muted-foreground">
                        {latestEnrichmentScan.triggeredAt && (
                          <p className="flex items-center justify-end gap-1.5">
                            <Clock3 className="h-3.5 w-3.5" />
                            Started {new Date(latestEnrichmentScan.triggeredAt).toLocaleString()}
                          </p>
                        )}
                        {latestEnrichmentScan.completedAt && (
                          <p className="flex items-center justify-end gap-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Completed {new Date(latestEnrichmentScan.completedAt).toLocaleString()}
                          </p>
                        )}
                      </div>
                    </div>

                    {latestEnrichmentScan.error && (
                      <div className="flex items-start gap-2 border-b border-border bg-muted/20 px-4 py-3 text-xs text-muted-foreground sm:px-5">
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <p>{latestEnrichmentScan.error}</p>
                      </div>
                    )}

                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="hover:bg-transparent">
                            <TableHead className="w-[28%]">Step</TableHead>
                            <TableHead className="w-[12%]">Status</TableHead>
                            <TableHead className="w-[18%]">Target</TableHead>
                            <TableHead>Message</TableHead>
                            <TableHead className="w-[160px] text-right">Recorded</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {latestEnrichmentScan.auditTrail.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                                No step logs for this job.
                              </TableCell>
                            </TableRow>
                          ) : (
                            latestEnrichmentScan.auditTrail.map((log, index) => {
                              const tone = enrichmentAuditStatusTone(log.status)
                              const StatusIcon = tone.icon
                              const rawTarget = log.hostname || log.domain
                              const targetLabel = rawTarget
                                ? formatEnrichmentScanTarget(rawTarget)
                                : "—"
                              return (
                                <TableRow key={`${latestEnrichmentScan.jobId}-${log.step ?? "step"}-${index}`}>
                                  <TableCell className="align-top">
                                    <div className="flex items-start gap-2.5">
                                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-muted-foreground/50" />
                                      <div className="min-w-0">
                                        <p className="text-sm font-medium text-foreground">
                                          {formatEnrichmentStepLabel(log.step)}
                                        </p>
                                        {log.step && (
                                          <p className="font-mono text-[10px] text-muted-foreground">
                                            {log.step}
                                          </p>
                                        )}
                                      </div>
                                    </div>
                                  </TableCell>
                                  <TableCell className="align-top">
                                    <Badge variant="outline" className="h-6 gap-1 px-2 text-[11px] capitalize">
                                      <StatusIcon className="h-3 w-3 text-muted-foreground" />
                                      {log.status || "unknown"}
                                    </Badge>
                                  </TableCell>
                                  <TableCell className="align-top text-xs text-muted-foreground">
                                    {targetLabel}
                                  </TableCell>
                                  <TableCell className="align-top max-w-[420px] text-xs leading-relaxed text-muted-foreground">
                                    {log.message || "—"}
                                  </TableCell>
                                  <TableCell className="align-top whitespace-nowrap text-right text-xs text-muted-foreground">
                                    {log.recordedAt
                                      ? new Date(log.recordedAt).toLocaleString()
                                      : "—"}
                                  </TableCell>
                                </TableRow>
                              )
                            })
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add Domain Dialog */}
      <Dialog open={isAddDomainDialogOpen} onOpenChange={setIsAddDomainDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Domains</DialogTitle>
            <DialogDescription>
              Add one or more domains to this organization. Separate multiple domains with commas.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="newDomains">Domains *</Label>
              <Textarea
                id="newDomains"
                value={newDomains}
                onChange={(e) => setNewDomains(e.target.value)}
                placeholder="example.com, www.example.com, api.example.com"
                rows={4}
              />
              <p className="text-xs text-muted-foreground">
                Enter domains separated by commas. Each domain will be added to the organization.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddDomainDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddDomains} disabled={isAddingDomains || !newDomains.trim()}>
              {isAddingDomains ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Add Domains
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DeleteConfirmationModal
        isOpen={domainToRemove !== null}
        onClose={() => setDomainToRemove(null)}
        onConfirm={confirmRemoveDomain}
        title="Remove domain"
        description={
          domainToRemove
            ? `Are you sure you want to remove "${domainToRemove.name}" from this organization? This action cannot be undone.`
            : ""
        }
        itemName={domainToRemove?.name}
        isLoading={isRemovingDomain}
      />
    </div>
    </SettingsAccessGuard>
  )
}
