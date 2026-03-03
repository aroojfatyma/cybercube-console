"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, Plus } from "lucide-react"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { InternalOnlyGuard } from "@/components/internal-only-guard"
import { useOrganizations } from "@/hooks/use-organizations"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useAssets, type AssetType } from "@/hooks/use-assets"
import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"
import type { IssuesTaxonomy } from "../types"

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
const ISSUE_KEY_NONE = "__none__"

/** Sentinel value for "type asset value manually". */
const ASSET_VALUE_CUSTOM = "__custom__"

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
  const { organizations } = useOrganizations()
  const { selectedOrganizations } = useCubeSightUI()
  const [taxonomy, setTaxonomy] = useState<IssuesTaxonomy[]>([])
  const [loadingTaxonomy, setLoadingTaxonomy] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [org_id, setOrgId] = useState<string>("")
  const [asset_type, setAssetType] = useState<string>("Domain")
  const [asset_value, setAssetValue] = useState("")
  const [asset_id, setAssetId] = useState("")
  const [issue_key, setIssueKey] = useState(ISSUE_KEY_NONE)
  const [issue_name, setIssueName] = useState("")
  const [finding_score, setFindingScore] = useState<string>("")
  const [severity, setSeverity] = useState("Medium")
  const [status, setStatus] = useState("completed")
  const [description, setDescription] = useState("")
  const [error_field, setErrorField] = useState("")

  const hookAssetType = ASSET_TYPE_TO_HOOK[asset_type] ?? "domains"
  const { data: assetsData, loading: loadingAssets } = useAssets({
    assetType: hookAssetType,
    orgIds: org_id ? [org_id] : [],
    enabled: !!org_id,
  })
  const assetOptions = (Array.isArray(assetsData) ? assetsData : [])
    .map((item: Record<string, unknown>) => getAssetValueAndId(item, asset_type))
    .filter((o) => o.value !== "")
  const showAssetSelect = assetOptions.length > 0 && !!org_id
  const assetSelectValue = assetOptions.some((o) => o.value === asset_value)
    ? asset_value
    : ASSET_VALUE_CUSTOM

  const orgOptions = organizations.filter((o) => o.numericId != null || o.id != null)
  const selectedOrgId = selectedOrganizations[0]
  const defaultOrg = selectedOrgId
    ? orgOptions.find(
        (o) =>
          o.id === selectedOrgId ||
          String(o.numericId) === selectedOrgId ||
          String(o.id) === String(selectedOrgId)
      )
    : orgOptions[0]

  useEffect(() => {
    if (defaultOrg && !org_id) {
      const num = defaultOrg.numericId ?? (Number.isFinite(Number(defaultOrg.id)) ? Number(defaultOrg.id) : null)
      setOrgId(num != null ? String(num) : String(defaultOrg.id ?? ""))
    }
  }, [defaultOrg, org_id])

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorField("")
    const orgIdNum = org_id ? parseInt(org_id, 10) : NaN
    if (!Number.isInteger(orgIdNum)) {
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
    if (issue_key.trim() && issue_key !== ISSUE_KEY_NONE) payload.issue_key = issue_key
    if (Number.isFinite(scoreNum) && scoreNum >= 0) payload.finding_score = scoreNum
    if (description.trim() || issue_name.trim()) {
      payload.findings = [
        {
          info: {
            name: issue_name.trim() || undefined,
            description: description.trim() || undefined,
            severity: severity || undefined,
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
      const id = data?.id
      toast.success("Finding created successfully.")
      if (id != null) router.push(`/issues/${id}`)
      else router.push("/issues")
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
                <Link href="/issues">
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
                <Link href="/issues">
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
                  Required: organization, asset value. Optional: issue type (from taxonomy), score, description.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="org_id">Organization *</Label>
                    <Select value={org_id} onValueChange={setOrgId}>
                      <SelectTrigger id="org_id" className="w-full">
                        <SelectValue placeholder="Select organization" />
                      </SelectTrigger>
                      <SelectContent>
                        {orgOptions.map((o) => {
                          const val = o.numericId != null ? String(o.numericId) : String(o.id ?? "")
                          return (
                            <SelectItem key={val} value={val}>
                              {o.name ?? val}
                            </SelectItem>
                          )
                        })}
                      </SelectContent>
                    </Select>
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
                      <Select
                        value={assetSelectValue}
                        onValueChange={(val) => {
                          if (val === ASSET_VALUE_CUSTOM) {
                            setAssetValue("")
                            setAssetId("")
                          } else {
                            const opt = assetOptions.find((o) => o.value === val)
                            if (opt) {
                              setAssetValue(opt.value)
                              setAssetId(String(opt.id))
                            }
                          }
                        }}
                        disabled={loadingAssets}
                      >
                        <SelectTrigger id="asset_value" className="w-full">
                          <SelectValue
                            placeholder={
                              loadingAssets
                                ? "Loading…"
                                : `Select ${asset_type} or choose "Other" to type`
                            }
                          />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={ASSET_VALUE_CUSTOM}>Other (type manually below)</SelectItem>
                          {assetOptions.map((opt) => (
                            <SelectItem key={`${opt.value}-${opt.id}`} value={opt.value}>
                              {opt.value}
                              {opt.id ? ` (ID: ${opt.id})` : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        id="asset_value"
                        value={asset_value}
                        onChange={(e) => setAssetValue(e.target.value)}
                        placeholder={
                          org_id
                            ? loadingAssets
                              ? "Loading…"
                              : `No ${asset_type} assets for this org — type value`
                            : "Select an organization first, or type value"
                        }
                        disabled={loadingAssets && !!org_id}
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
                  <div className="space-y-2">
                    <Label htmlFor="asset_id">Asset ID (optional, set when selecting from list)</Label>
                    <Input
                      id="asset_id"
                      type="number"
                      value={asset_id}
                      onChange={(e) => setAssetId(e.target.value)}
                      placeholder="From asset table"
                      readOnly={showAssetSelect}
                      className={showAssetSelect ? "bg-muted" : undefined}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="issue_key">Issue type (from taxonomy)</Label>
                  <Select
                    value={issue_key}
                    onValueChange={(key) => {
                      setIssueKey(key)
                      const t = taxonomy.find((x) => x.issue_key === key)
                      if (t) setIssueName(t.issue_name ?? "")
                    }}
                    disabled={loadingTaxonomy}
                  >
                    <SelectTrigger id="issue_key" className="w-full">
                      <SelectValue placeholder={loadingTaxonomy ? "Loading…" : "Select issue type (optional)"} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ISSUE_KEY_NONE}>None</SelectItem>
                      {taxonomy.map((t) => (
                        <SelectItem key={t.id} value={t.issue_key}>
                          {t.issue_name ?? t.issue_key}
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
    <InternalOnlyGuard redirectTo="/issues">
      <NewIssueForm />
    </InternalOnlyGuard>
  )
}
