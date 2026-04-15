"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, Check, ChevronDown, Loader2, Plus } from "lucide-react"
import { useState, useEffect, useRef, useCallback, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { InternalOnlyGuard } from "@/components/internal-only-guard"
import { useOrganizations } from "@/hooks/use-organizations"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useAssets, type AssetType } from "@/hooks/use-assets"
import { apiClient } from "@/lib/api-client"
import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { SearchableOrganizationSelect } from "@/components/searchable-organization-select"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { useAppDispatch } from "@/store/hooks"
import { fetchScans } from "@/store/slices/issuesSlice"
import { clearCachedScans } from "../scans-cache"
import type { IssuesTaxonomy } from "../types"
import { buildCubeSightNumericOrgScope } from "@/lib/cubesight-org-scope"

const ASSET_TYPE_OPTIONS = [
  { value: "Domain", label: "Domain" },
  { value: "hostname", label: "Hostname" },
  { value: "IP", label: "IP" },
  { value: "Website", label: "Website" },
]

const STATUS_OPTIONS = [
  { value: "completed", label: "Completed" },
  { value: "pending", label: "Pending" },
  { value: "failed", label: "Failed" },
]

/** Severity to approximate finding_score (0–95). */
const SEVERITY_TO_SCORE: Record<string, number> = {
  Critical: 85,
  High: 65,
  Medium: 45,
  Low: 25,
  Informational: 10,
}

/** Sentinel value for "no issue type" — Select.Item cannot use empty string. */
const ISSUE_TYPE_NONE = "__none__"

/** Sentinel value for "type asset value manually". */
const ASSET_VALUE_CUSTOM = "__custom__"

/** Delimiter for unique asset option value (value + index) to avoid duplicate React keys when same asset value appears twice. */
const ASSET_OPTION_VALUE_SEP = "\u200b"

/** Map form asset type to useAssets assetType. */
const ASSET_TYPE_TO_HOOK: Record<string, AssetType> = {
  Domain: "domains",
  hostname: "hosts",
  IP: "ips",
  Website: "webAssets",
}

/** Extract display value and id from an asset item by type. */
function getAssetValueAndId(item: Record<string, unknown>, assetType: string): { value: string; id: number } {
  const id = Number(item.id) || 0
  switch (assetType) {
    case "Domain":
      return { value: String(item.domain_name ?? item.domainName ?? item.domain ?? "").trim(), id }
    case "hostname":
      return { value: String(item.hostname ?? "").trim(), id }
    case "IP":
      return { value: String(item.ip_address ?? item.ipAddress ?? item.ip ?? "").trim(), id }
    case "Website":
      return { value: String(item.url ?? "").trim(), id }
    default:
      return { value: "", id }
  }
}

function NewIssueForm() {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const { organizations } = useOrganizations()
  const { selectedOrganizations } = useCubeSightUI()
  const [taxonomy, setTaxonomy] = useState<IssuesTaxonomy[]>([])
  const [loadingTaxonomy, setLoadingTaxonomy] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [org_id, setOrgId] = useState<string>("")
  const [asset_type, setAssetType] = useState<string>("Domain")
  const [asset_value, setAssetValue] = useState("")
  const [asset_id, setAssetId] = useState("")
  const [issue_type, setIssueType] = useState(ISSUE_TYPE_NONE)
  const [issue_name, setIssueName] = useState("")
  const [finding_score, setFindingScore] = useState<string>("")
  const [severity, setSeverity] = useState("Medium")
  const [status, setStatus] = useState("completed")
  const [description, setDescription] = useState("")
  const [impact, setImpact] = useState("")
  const [remediation, setRemediation] = useState("")
  const [error_field, setErrorField] = useState("")

  // For Domain and Hostname: fetch items for the selected org to show in dropdown (paginated, load more on scroll)
  const [dropdownAssetList, setDropdownAssetList] = useState<Array<{ value: string; id: number }>>([])
  const [loadingDropdownAssets, setLoadingDropdownAssets] = useState(false)
  const [loadingMoreAssets, setLoadingMoreAssets] = useState(false)
  const [assetPage, setAssetPage] = useState(1)
  const [assetTotal, setAssetTotal] = useState<number | null>(null)
  const assetSelectContentRef = useRef<HTMLDivElement>(null)
  const [isAssetSelectOpen, setIsAssetSelectOpen] = useState(false)
  const dropdownRequestRef = useRef<{ scopeKey: string; asset_type: string }>({ scopeKey: "", asset_type: "" })

  // Organization list: same as global settings / findings list — single selected = only that org; multiple = only those; none = all orgs.
  const allOrgsWithId = organizations.filter((o) => o.numericId != null || o.id != null)
  const orgOptions =
    selectedOrganizations.length === 1
      ? allOrgsWithId.filter(
          (o) =>
            o.numericId === selectedOrganizations[0] ||
            String(o.id) === String(selectedOrganizations[0])
        )
      : selectedOrganizations.length > 1
        ? allOrgsWithId.filter((o) =>
            selectedOrganizations.some(
              (sel) => o.numericId === sel || String(o.id) === String(sel)
            )
          )
        : allOrgsWithId
  const defaultOrg =
    selectedOrganizations.length >= 1
      ? orgOptions.find(
          (o) =>
            o.numericId === selectedOrganizations[0] ||
            String(o.id) === String(selectedOrganizations[0])
        ) ?? orgOptions[0]
      : orgOptions[0]

  /** When header filters org(s), asset APIs use these numeric ids; empty = "all orgs" (scope by form org only). */
  const { numericIds: headerScopeNumericIds, isAllOrganizations: isHeaderAllOrganizations } = useMemo(
    () => buildCubeSightNumericOrgScope(selectedOrganizations, organizations),
    [selectedOrganizations, organizations]
  )
  const resolvedHeaderNumericOrgIds = useMemo(() => {
    if (isHeaderAllOrganizations) return [] as number[]
    if (headerScopeNumericIds.length > 0) return headerScopeNumericIds
    return orgOptions
      .map((o) => o.numericId)
      .filter((n): n is number => n != null && Number.isInteger(n))
  }, [isHeaderAllOrganizations, headerScopeNumericIds, orgOptions])

  /** Query org for cs-domains / cs-hostnames: header scope when set, else form organization (all-orgs mode). */
  const domainsHostnamesApiOrgParam = useMemo(() => {
    if (resolvedHeaderNumericOrgIds.length > 0) return resolvedHeaderNumericOrgIds.join(",")
    return org_id || ""
  }, [resolvedHeaderNumericOrgIds, org_id])

  const useAssetsOrgIds = useMemo(() => {
    if (resolvedHeaderNumericOrgIds.length > 0) return resolvedHeaderNumericOrgIds
    const o = orgOptions.find((x) => x.id === org_id || String(x.numericId) === org_id)
    return o?.numericId != null && Number.isInteger(o.numericId) ? [o.numericId] : []
  }, [resolvedHeaderNumericOrgIds, orgOptions, org_id])

  const hookAssetType = ASSET_TYPE_TO_HOOK[asset_type] ?? "domains"
  const useAssetsForDropdown = asset_type !== "Domain" && asset_type !== "hostname"
  const { data: assetsData, loading: loadingAssets } = useAssets({
    assetType: hookAssetType,
    orgIds: useAssetsOrgIds,
    enabled: useAssetsForDropdown && useAssetsOrgIds.length > 0,
  })

  const limit = 100

  // Fetch first page of domains or hostnames when scope / form org / type changes.
  useEffect(() => {
    if (asset_type !== "Domain" && asset_type !== "hostname") {
      setDropdownAssetList([])
      setAssetTotal(null)
      setAssetPage(1)
      return
    }
    if (!domainsHostnamesApiOrgParam) {
      setDropdownAssetList([])
      setAssetTotal(null)
      setAssetPage(1)
      return
    }
    const requestScopeKey = domainsHostnamesApiOrgParam
    const requestAssetType = asset_type
    dropdownRequestRef.current = { scopeKey: requestScopeKey, asset_type }
    setDropdownAssetList([])
    setAssetTotal(null)
    setAssetPage(1)
    setLoadingDropdownAssets(true)
    const isStale = () =>
      dropdownRequestRef.current.scopeKey !== requestScopeKey ||
      dropdownRequestRef.current.asset_type !== requestAssetType
    const setFirstPage = (list: any[], total: number | null) => {
      const options = list
        .map((item: Record<string, unknown>) =>
          getAssetValueAndId(item, requestAssetType === "Domain" ? "Domain" : "hostname")
        )
        .filter((o: { value: string; id: number }) => o.value !== "")
      setDropdownAssetList(options)
      setAssetTotal(total)
      setAssetPage(1)
    }
    if (asset_type === "Domain") {
      apiClient.getDomains(requestScopeKey, { page: 1, limit }).then((res) => {
        if (isStale()) return
        if (res.error) {
          setDropdownAssetList([])
          setAssetTotal(null)
          return
        }
        const raw = res.data as any
        const list = Array.isArray(raw) ? raw : raw?.data && Array.isArray(raw.data) ? raw.data : []
        const total = typeof (res as any).total === "number" ? (res as any).total : raw?.total ?? null
        setFirstPage(list, total)
      }).finally(() => {
        if (!isStale()) setLoadingDropdownAssets(false)
      })
    } else {
      apiClient.getHostnames(requestScopeKey, { page: 1, limit }).then((res) => {
        if (isStale()) return
        if (res.error) {
          setDropdownAssetList([])
          setAssetTotal(null)
          return
        }
        const raw = res.data as any
        const list = Array.isArray(raw) ? raw : raw?.data && Array.isArray(raw.data) ? raw.data : []
        const total = typeof (res as any).total === "number" ? (res as any).total : raw?.total ?? null
        setFirstPage(list, total)
      }).finally(() => {
        if (!isStale()) setLoadingDropdownAssets(false)
      })
    }
  }, [domainsHostnamesApiOrgParam, asset_type, limit])

  // Load next page and append (for scroll-to-end).
  const loadMoreAssets = useCallback(() => {
    if (!domainsHostnamesApiOrgParam || (asset_type !== "Domain" && asset_type !== "hostname")) return
    const total = assetTotal ?? 0
    if (dropdownAssetList.length >= total || loadingMoreAssets || loadingDropdownAssets) return
    const nextPage = assetPage + 1
    setLoadingMoreAssets(true)
    const requestScopeKey = domainsHostnamesApiOrgParam
    const requestAssetType = asset_type
    const isStale = () =>
      dropdownRequestRef.current.scopeKey !== requestScopeKey ||
      dropdownRequestRef.current.asset_type !== requestAssetType
    const appendPage = (list: any[]) => {
      const options = list
        .map((item: Record<string, unknown>) =>
          getAssetValueAndId(item, requestAssetType === "Domain" ? "Domain" : "hostname")
        )
        .filter((o: { value: string; id: number }) => o.value !== "")
      setDropdownAssetList((prev) => [...prev, ...options])
      setAssetPage(nextPage)
    }
    if (asset_type === "Domain") {
      apiClient.getDomains(requestScopeKey, { page: nextPage, limit }).then((res) => {
        if (isStale()) return
        if (res.error) return
        const raw = res.data as any
        const list = Array.isArray(raw) ? raw : raw?.data && Array.isArray(raw.data) ? raw.data : []
        appendPage(list)
      }).finally(() => {
        if (!isStale()) setLoadingMoreAssets(false)
      })
    } else {
      apiClient.getHostnames(requestScopeKey, { page: nextPage, limit }).then((res) => {
        if (isStale()) return
        if (res.error) return
        const raw = res.data as any
        const list = Array.isArray(raw) ? raw : raw?.data && Array.isArray(raw.data) ? raw.data : []
        appendPage(list)
      }).finally(() => {
        if (!isStale()) setLoadingMoreAssets(false)
      })
    }
  }, [
    domainsHostnamesApiOrgParam,
    asset_type,
    assetPage,
    assetTotal,
    dropdownAssetList.length,
    loadingMoreAssets,
    loadingDropdownAssets,
    limit,
  ])

  const assetOptions =
    asset_type === "Domain" || asset_type === "hostname"
      ? dropdownAssetList
      : (Array.isArray(assetsData) ? assetsData : [])
          .map((item: Record<string, unknown>) => getAssetValueAndId(item, asset_type))
          .filter((o) => o.value !== "")
  const loadingAssetOptions = asset_type === "Domain" || asset_type === "hostname" ? loadingDropdownAssets : loadingAssets
  // For Domain/Hostname: show when form org is set (all-orgs) or header already scopes orgs. For IP/Website: options + org context.
  const showAssetSelect =
    asset_type === "Domain" || asset_type === "hostname"
      ? !!org_id || resolvedHeaderNumericOrgIds.length > 0
      : assetOptions.length > 0 && (!!org_id || resolvedHeaderNumericOrgIds.length > 0)
  const assetSelectValue = (() => {
    if (!asset_value) return ASSET_VALUE_CUSTOM
    const idx = assetOptions.findIndex(
      (o) => o.value === asset_value && (asset_id ? String(o.id) === asset_id : true)
    )
    if (idx >= 0) return `${asset_value}${ASSET_OPTION_VALUE_SEP}${idx}`
    return ASSET_VALUE_CUSTOM
  })()

  useEffect(() => {
    if (defaultOrg && !org_id) {
      setOrgId(defaultOrg.id ?? String(defaultOrg.numericId ?? ""))
    }
  }, [defaultOrg, org_id])

  useEffect(() => {
    const currentInList = orgOptions.some(
      (o) => o.id === org_id || String(o.numericId) === org_id || String(o.id) === org_id
    )
    if (org_id && orgOptions.length > 0 && !currentInList && defaultOrg) {
      setOrgId(defaultOrg.id ?? String(defaultOrg.numericId ?? ""))
    }
  }, [orgOptions, org_id, defaultOrg])

  // When organization changes, clear asset value so user picks from the new org's list
  const prevOrgIdRef = useRef<string>("")
  useEffect(() => {
    if (org_id && prevOrgIdRef.current !== "" && prevOrgIdRef.current !== org_id) {
      setAssetValue("")
      setAssetId("")
    }
    prevOrgIdRef.current = org_id ?? ""
  }, [org_id])

  useEffect(() => {
    setLoadingTaxonomy(true)
    const assetInput = asset_type || "Domain"
    fetch(`/api/issues?asset_input=${encodeURIComponent(assetInput)}`)
      .then((res) => res.json().catch(() => []))
      .then((data) => {
        const list = Array.isArray(data) ? data : data?.data ?? data?.issues ?? []
        setTaxonomy(list as IssuesTaxonomy[])
      })
      .finally(() => setLoadingTaxonomy(false))
  }, [asset_type])

  // Issue type options: unique issue_type values from taxonomy
  const issueTypeOptions = useMemo(() => {
    const types = taxonomy
      .map((t) => t.issue_type?.trim())
      .filter((v): v is string => !!v)
    return [...new Set(types)].sort((a, b) => a.localeCompare(b))
  }, [taxonomy])

  // Resolve selected issue_type to issue_key for API (first taxonomy row with that type, or the type string)
  const resolveIssueKey = useCallback(
    (selectedType: string): string | undefined => {
      if (!selectedType || selectedType === ISSUE_TYPE_NONE) return undefined
      const match = taxonomy.find((t) => (t.issue_type ?? "").trim() === selectedType)
      return match ? match.issue_key : selectedType
    },
    [taxonomy]
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorField("")
    const selectedOrg = orgOptions.find((o) => o.id === org_id || String(o.numericId) === org_id)
    const orgIdNum = selectedOrg?.numericId ?? (org_id ? parseInt(org_id, 10) : NaN)
    if (!org_id || !Number.isInteger(orgIdNum)) {
      setErrorField("Organization is required.")
      return
    }
    const assetVal = asset_value.trim()
    if (!assetVal) {
      setErrorField("Asset value (e.g. domain or IP) is required.")
      return
    }
    const scoreNum = finding_score.trim() ? parseFloat(finding_score) : SEVERITY_TO_SCORE[severity] ?? 45
    const payload: Record<string, unknown> = {
      org_id: orgIdNum,
      asset_type: asset_type || undefined,
      asset_value: assetVal,
      status,
    }
    if (asset_id.trim()) payload.asset_id = parseInt(asset_id, 10)
    const resolvedKey = resolveIssueKey(issue_type)
    if (resolvedKey) payload.issue_key = resolvedKey
    if (Number.isFinite(scoreNum) && scoreNum >= 0) payload.finding_score = scoreNum
    if (
      description.trim() ||
      issue_name.trim() ||
      impact.trim() ||
      remediation.trim()
    ) {
      payload.findings = [
        {
          info: {
            name: issue_name.trim() || undefined,
            description: description.trim() || undefined,
            severity: severity || undefined,
            impact: impact.trim() || undefined,
            remediation: remediation.trim() || undefined,
          },
        },
      ]
    }
    setSubmitting(true)
    try {
      const res = await fetch("/api/scans/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        const errMsg = data?.error ?? data?.message ?? `Create failed (${res.status})`
        toast.error(Array.isArray(errMsg) ? errMsg.join(" ") : String(errMsg))
        return
      }
      toast.success("Finding created successfully.")
      clearCachedScans()
      try {
        await dispatch(
          fetchScans({
            orgKey: String(org_id),
            allowedOrgIds: [String(org_id)],
            includeInternalFields: true,
          })
        ).unwrap()
      } catch {
        // Refetch failed; issues page will refetch when we navigate with ?refresh=1
      }
      router.push("/cubesight/findings?refresh=1")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create finding")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen w-full min-w-0">
      <NavSidebar />
      <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)] transition-[margin] duration-200 ease-out">
        <TopHeader />
        <main className="p-4 sm:p-6">
          <div className="border-b border-border bg-card/50 -mx-4 sm:-mx-6 px-4 sm:px-6 py-4 mb-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <Link href="/cubesight/findings">
                  <Button variant="ghost" size="icon">
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                </Link>
                <div>
                  <h1 className="text-2xl font-semibold text-foreground">Create New Finding</h1>
                  <p className="text-sm text-muted-foreground">
                    Manually add a finding (maps to POST /scans/manual)
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Link href="/cubesight/findings">
                  <Button variant="outline">Cancel</Button>
                </Link>
                <Button
                  type="submit"
                  form="create-issue-form"
                  disabled={submitting}
                  className="bg-primary hover:bg-primary/90"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  {submitting ? "Creating…" : "Create Finding"}
                </Button>
              </div>
            </div>
          </div>

          <form id="create-issue-form" onSubmit={handleSubmit} className="max-w-4xl space-y-6">
            {error_field && (
              <p className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-md">
                {error_field}
              </p>
            )}

            <Card>
              <CardHeader>
                <CardTitle>Finding details</CardTitle>
                <CardDescription>
                  Required: organization, asset value. Optional: issue type, score, description, impact, remediation.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="org_id">Organization *</Label>
                    {orgOptions.length === 1 ? (
                      <Input
                        id="org_id"
                        value={orgOptions[0]?.name ?? orgOptions[0]?.id ?? String(orgOptions[0]?.numericId ?? "")}
                        readOnly
                        className="bg-muted"
                      />
                    ) : (
                      <SearchableOrganizationSelect
                        value={org_id}
                        onValueChange={setOrgId}
                        organizations={orgOptions.map((o) => ({
                          id: o.id ?? String(o.numericId ?? ""),
                          name: o.name ?? String(o.id ?? o.numericId ?? "Unnamed"),
                        }))}
                        placeholder="Select organization"
                        valueBy="id"
                      />
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="asset_type">Asset type</Label>
                    <Select value={asset_type} onValueChange={setAssetType}>
                      <SelectTrigger id="asset_type" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ASSET_TYPE_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="asset_value">
                      Asset value (domain, IP, hostname, or URL) *
                      {showAssetSelect && (
                        <span className="ml-2 text-muted-foreground font-normal">
                          Select from {asset_type} list or type below
                        </span>
                      )}
                    </Label>
                    {showAssetSelect ? (
                      <Popover open={isAssetSelectOpen} onOpenChange={setIsAssetSelectOpen}>
                        <PopoverTrigger asChild>
                          <Button
                            id="asset_value"
                            variant="outline"
                            role="combobox"
                            aria-expanded={isAssetSelectOpen}
                            className={cn(
                              "w-full justify-between font-normal h-9 border-input bg-transparent shadow-xs data-[placeholder]:text-muted-foreground"
                            )}
                            disabled={loadingAssetOptions}
                          >
                            {loadingAssetOptions ? (
                              <>
                                <span className="text-muted-foreground">Loading…</span>
                                <Loader2 className="h-4 w-4 shrink-0 animate-spin opacity-50" />
                              </>
                            ) : asset_value && assetSelectValue !== ASSET_VALUE_CUSTOM ? (
                              <>
                                <span className="truncate">{asset_value}</span>
                                <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
                              </>
                            ) : (
                              <>
                                <span className="text-muted-foreground">
                                  Select {asset_type} or choose &quot;Other&quot; to type
                                </span>
                                <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
                              </>
                            )}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                          <Command shouldFilter={true}>
                            <CommandInput
                              placeholder={`Search ${asset_type.toLowerCase()}s…`}
                              className="h-9"
                            />
                            <div
                              ref={assetSelectContentRef}
                              className="max-h-[280px] overflow-y-auto"
                              onScroll={(e) => {
                                const el = e.currentTarget
                                if (
                                  el.scrollHeight - el.scrollTop - el.clientHeight < 80 &&
                                  (assetTotal == null || dropdownAssetList.length < assetTotal) &&
                                  (asset_type === "Domain" || asset_type === "hostname")
                                ) {
                                  loadMoreAssets()
                                }
                              }}
                            >
                              <CommandList className="max-h-none overflow-visible">
                                <CommandEmpty>No asset found.</CommandEmpty>
                                <CommandGroup>
                                  <CommandItem
                                    value="Other (type manually below)"
                                    onSelect={() => {
                                      setAssetValue("")
                                      setAssetId("")
                                      setIsAssetSelectOpen(false)
                                    }}
                                  >
                                    <Check
                                      className={cn(
                                        "mr-2 h-4 w-4",
                                        assetSelectValue === ASSET_VALUE_CUSTOM ? "opacity-100" : "opacity-0"
                                      )}
                                    />
                                    Other (type manually below)
                                  </CommandItem>
                                  {assetOptions.map((opt, index) => {
                                    const itemValue = `${opt.value}${ASSET_OPTION_VALUE_SEP}${index}`
                                    const isSelected = assetSelectValue === itemValue
                                    return (
                                      <CommandItem
                                        key={itemValue}
                                        value={opt.value}
                                        onSelect={() => {
                                          setAssetValue(opt.value)
                                          setAssetId(String(opt.id))
                                          setIsAssetSelectOpen(false)
                                        }}
                                      >
                                        <Check
                                          className={cn("mr-2 h-4 w-4", isSelected ? "opacity-100" : "opacity-0")}
                                        />
                                        <span className="truncate">{opt.value}</span>
                                      </CommandItem>
                                    )
                                  })}
                                </CommandGroup>
                              </CommandList>
                            </div>
                            {loadingMoreAssets && (
                              <div className="py-2 text-center text-sm text-muted-foreground border-t">
                                Loading more…
                              </div>
                            )}
                          </Command>
                        </PopoverContent>
                      </Popover>
                    ) : (
                      <Input
                        id="asset_value"
                        value={asset_value}
                        onChange={(e) => setAssetValue(e.target.value)}
                        placeholder={
                          org_id
                            ? loadingAssetOptions
                              ? "Loading…"
                              : `No ${asset_type} assets for this org — type value`
                            : "Select an organization first, or type value"
                        }
                        disabled={loadingAssetOptions && !!org_id}
                      />
                    )}
                  </div>
                  {showAssetSelect && assetSelectValue === ASSET_VALUE_CUSTOM ? (
                    <div className="space-y-2">
                      <Label htmlFor="asset_value_manual">Type asset value manually</Label>
                      <Input
                        id="asset_value_manual"
                        value={asset_value}
                        onChange={(e) => {
                          setAssetValue(e.target.value)
                          setAssetId("")
                        }}
                        placeholder="e.g. example.com or 192.168.1.1"
                      />
                    </div>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="issue_type">Issue type</Label>
                  <Select
                    value={issue_type}
                    onValueChange={(value) => {
                      setIssueType(value)
                      const t = taxonomy.find((x) => (x.issue_type ?? "").trim() === value)
                      if (t) setIssueName(t.issue_name ?? "")
                    }}
                    disabled={loadingTaxonomy}
                  >
                    <SelectTrigger id="issue_type" className="w-full">
                      <SelectValue placeholder={loadingTaxonomy ? "Loading…" : "Select issue type (optional)"} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ISSUE_TYPE_NONE}>None</SelectItem>
                      {issueTypeOptions.map((type: string) => (
                        <SelectItem key={type} value={type}>
                          {type}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="issue_name">Issue name (optional, for display)</Label>
                  <Input
                    id="issue_name"
                    value={issue_name}
                    onChange={(e) => setIssueName(e.target.value)}
                    placeholder="Short title for this finding"
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="severity">Severity (used if score not set)</Label>
                    <Select value={severity} onValueChange={setSeverity}>
                      <SelectTrigger id="severity" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.keys(SEVERITY_TO_SCORE).map((s) => (
                          <SelectItem key={s} value={s}>
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="finding_score">Finding score (0–95, optional)</Label>
                    <Input
                      id="finding_score"
                      type="number"
                      min={0}
                      max={95}
                      step={0.1}
                      value={finding_score}
                      onChange={(e) => setFindingScore(e.target.value)}
                      placeholder="e.g. 45 (overrides severity)"
                    />
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="status">Status</Label>
                    <Select value={status} onValueChange={setStatus}>
                      <SelectTrigger id="status" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUS_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">Description (optional, stored in findings)</Label>
                  <Textarea
                    id="description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Detailed description of the finding..."
                    rows={4}
                  />
                </div>

                <div className="space-y-4 pt-2 border-t border-border">
                  <h3 className="text-sm font-medium text-foreground">Analysis (optional)</h3>
                  <div className="space-y-2">
                    <Label htmlFor="impact">Impact</Label>
                    <Textarea
                      id="impact"
                      value={impact}
                      onChange={(e) => setImpact(e.target.value)}
                      placeholder="Describe the business or security impact of this finding..."
                      rows={3}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="remediation">Remediation</Label>
                    <Textarea
                      id="remediation"
                      value={remediation}
                      onChange={(e) => setRemediation(e.target.value)}
                      placeholder="Steps or guidance to fix or mitigate this finding..."
                      rows={3}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </form>
        </main>
      </div>
    </div>
  )
}

export default function NewIssuePage() {
  return (
    <InternalOnlyGuard redirectTo="/cubesight/findings">
      <NewIssueForm />
    </InternalOnlyGuard>
  )
}
