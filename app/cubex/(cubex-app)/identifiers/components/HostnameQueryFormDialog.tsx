"use client"

import { useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { SearchableOrganizationSelect } from "@/components/searchable-organization-select"
import { Loader2, Plus, Trash2 } from "lucide-react"
import {
  FREQUENCY_OPTIONS,
  URLSCAN_QUERY_FIELDS,
  type CreateDomainDiscoveryQueryPayload,
  type DomainDiscoveryCondition,
  type DomainDiscoveryQuery,
} from "@/lib/domain-discovery-types"
import { findOrganizationByEntityId, resolveOrganizationUuid } from "@/lib/cubex-org-ids"

type OrgOption = {
  id: string
  name: string
  numericId?: number
}

type HostnameQueryFormDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  organizations: OrgOption[]
  defaultOrganizationId?: string | null
  editingQuery?: DomainDiscoveryQuery | null
  onSubmit: (payload: CreateDomainDiscoveryQueryPayload, organizationId: string) => Promise<void>
  isSubmitting?: boolean
}

const emptyCondition = (): DomainDiscoveryCondition => ({
  field: "hostname",
  keyword: "",
})

export function HostnameQueryFormDialog({
  open,
  onOpenChange,
  organizations,
  defaultOrganizationId,
  editingQuery,
  onSubmit,
  isSubmitting = false,
}: HostnameQueryFormDialogProps) {
  const [queryName, setQueryName] = useState("")
  const [organizationId, setOrganizationId] = useState<string | null>(null)
  const [conditions, setConditions] = useState<DomainDiscoveryCondition[]>([emptyCondition()])
  const [frequencyMinutes, setFrequencyMinutes] = useState<number | null>(null)
  const [limit, setLimit] = useState("100")
  const [apexDomainsOnly, setApexDomainsOnly] = useState(false)

  const editingOrganization = useMemo(() => {
    if (!editingQuery?.entityId) return null
    return findOrganizationByEntityId(organizations, editingQuery.entityId) ?? null
  }, [editingQuery, organizations])

  useEffect(() => {
    if (!open) return
    if (editingQuery) {
      setQueryName(editingQuery.queryName)
      setOrganizationId(
        resolveOrganizationUuid(organizations, editingQuery.entityId) ??
          defaultOrganizationId ??
          organizations[0]?.id ??
          null,
      )
      setConditions(
        editingQuery.conditions.length > 0
          ? editingQuery.conditions.map((condition) => ({ ...condition }))
          : [emptyCondition()],
      )
      setFrequencyMinutes(editingQuery.frequencyMinutes ?? null)
      setLimit(String(editingQuery.limit ?? 100))
      setApexDomainsOnly(editingQuery.apexDomainsOnly)
      return
    }
    setQueryName("")
    setOrganizationId(defaultOrganizationId ?? organizations[0]?.id ?? null)
    setConditions([emptyCondition()])
    setFrequencyMinutes(null)
    setLimit("100")
    setApexDomainsOnly(false)
  }, [open, editingQuery, defaultOrganizationId, organizations])

  const frequencyValue = useMemo(() => {
    if (frequencyMinutes == null) return "manual"
    return String(frequencyMinutes)
  }, [frequencyMinutes])

  const handleAddFilter = () => {
    setConditions((prev) => [...prev, emptyCondition()])
  }

  const handleRemoveFilter = (index: number) => {
    setConditions((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)))
  }

  const handleConditionChange = (index: number, key: keyof DomainDiscoveryCondition, value: string) => {
    setConditions((prev) =>
      prev.map((condition, i) => (i === index ? { ...condition, [key]: value } : condition)),
    )
  }

  const handleSave = async () => {
    const trimmedName = queryName.trim()
    const validConditions = conditions
      .map((condition) => ({
        field: condition.field.trim(),
        keyword: condition.keyword.trim(),
      }))
      .filter((condition) => condition.field && condition.keyword)

    const resolvedOrganizationId =
      organizationId ??
      editingOrganization?.id ??
      (editingQuery ? resolveOrganizationUuid(organizations, editingQuery.entityId) : null)

    if (!trimmedName || !resolvedOrganizationId || validConditions.length === 0) return

    const parsedLimit = Number(limit)
    const payload: CreateDomainDiscoveryQueryPayload = {
      queryName: trimmedName,
      conditions: validConditions,
      apexDomainsOnly,
      autoCreateIncident: false,
      status: editingQuery?.status ?? "ACTIVE",
      frequencyMinutes,
      limit: Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : 100,
    }

    await onSubmit(payload, resolvedOrganizationId)
  }

  const resolvedOrganizationId =
    organizationId ??
    editingOrganization?.id ??
    (editingQuery ? resolveOrganizationUuid(organizations, editingQuery.entityId) : null)

  const canSave =
    queryName.trim().length > 0 &&
    Boolean(resolvedOrganizationId) &&
    conditions.some((condition) => condition.field.trim() && condition.keyword.trim())

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editingQuery ? "Edit Hostname Query" : "Add Hostname Query"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="query-name">Query name</Label>
            <Input
              id="query-name"
              value={queryName}
              onChange={(event) => setQueryName(event.target.value)}
              placeholder="e.g. Brand Watch Query"
            />
          </div>

          <div className="space-y-2">
            <Label>Organization</Label>
            {editingQuery ? (
              <Input
                value={editingOrganization?.name ?? "Unknown organization"}
                disabled
                readOnly
              />
            ) : (
              <SearchableOrganizationSelect
                organizations={organizations}
                value={organizationId ?? ""}
                onValueChange={setOrganizationId}
                placeholder="Select organization"
                valueBy="id"
              />
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Query conditions</Label>
              <Button type="button" variant="outline" size="sm" onClick={handleAddFilter}>
                <Plus className="mr-1 h-3.5 w-3.5" />
                Add filter
              </Button>
            </div>

            {conditions.map((condition, index) => (
              <div key={`condition-${index}`} className="grid grid-cols-[1fr_1fr_auto] gap-2">
                <Select
                  value={condition.field}
                  onValueChange={(value) => handleConditionChange(index, "field", value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Field" />
                  </SelectTrigger>
                  <SelectContent>
                    {URLSCAN_QUERY_FIELDS.map((field) => (
                      <SelectItem key={field.value} value={field.value}>
                        {field.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  value={condition.keyword}
                  onChange={(event) => handleConditionChange(index, "keyword", event.target.value)}
                  placeholder="Keyword"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => handleRemoveFilter(index)}
                  disabled={conditions.length <= 1}
                  aria-label="Remove filter"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Frequency</Label>
              <Select
                value={frequencyValue}
                onValueChange={(value) => setFrequencyMinutes(value === "manual" ? null : Number(value))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Frequency" />
                </SelectTrigger>
                <SelectContent>
                  {FREQUENCY_OPTIONS.map((option) => (
                    <SelectItem
                      key={option.label}
                      value={option.minutes == null ? "manual" : String(option.minutes)}
                    >
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="query-limit">Limit</Label>
              <Input
                id="query-limit"
                type="number"
                min={1}
                max={1000}
                value={limit}
                onChange={(event) => setLimit(event.target.value)}
              />
            </div>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-lg border border-border/70 px-3 py-3">
            <div>
              <p className="text-sm font-medium">Only apex domains</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                Restricts results to apex domains using the{" "}
                <span className="font-mono text-[11px] text-foreground/80">tags:apexdomain</span> filter.
              </p>
            </div>
            <Switch checked={apexDomainsOnly} onCheckedChange={setApexDomainsOnly} className="shrink-0" />
          </div>

          <Button className="w-full" onClick={handleSave} disabled={!canSave || isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              "Save query"
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
