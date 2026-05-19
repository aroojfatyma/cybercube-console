"use client"

import { Label } from "@/components/ui/label"
import { SearchableOrganizationSelect } from "@/components/searchable-organization-select"
import type { CreditBillingOrgOption } from "@/components/credit-billing-org-dialog"
import { getResolvedNumericOrgId } from "@/lib/cubex-org-ids"

export function resolveTakedownBillingOrgNumericId(
  organizations: CreditBillingOrgOption[],
  pickedValue: string,
): number | null {
  if (!pickedValue.trim()) return null
  const org = organizations.find((o) => {
    if (String(o.id) === pickedValue) return true
    const numericId = getResolvedNumericOrgId(o)
    return numericId != null && String(numericId) === pickedValue
  })
  if (!org) return null
  return getResolvedNumericOrgId(org)
}

export function TakedownBillingOrgField({
  visible,
  organizations,
  value,
  onValueChange,
}: {
  visible: boolean
  organizations: CreditBillingOrgOption[]
  value: string
  onValueChange: (value: string) => void
}) {
  if (!visible) return null

  return (
    <div className="space-y-2 py-1">
      <Label htmlFor="takedown-billing-org">Organization</Label>
      <SearchableOrganizationSelect
        value={value}
        onValueChange={onValueChange}
        organizations={organizations.map((o) => ({
          id: o.id,
          name: o.name ?? String(o.id),
        }))}
        valueBy="id"
        placeholder="Select an organization"
        disabled={organizations.length === 0}
      />
      <p className="text-xs text-muted-foreground">
        Multiple organizations are selected in the header. Choose which organization’s subscription
        to bill for this takedown.
      </p>
    </div>
  )
}
