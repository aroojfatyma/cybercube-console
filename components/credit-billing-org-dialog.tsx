"use client"

import { useEffect, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { SearchableOrganizationSelect } from "@/components/searchable-organization-select"
import { getResolvedNumericOrgId, type OrgWithNumericId } from "@/lib/cubex-org-ids"

export type CreditBillingOrgOption = OrgWithNumericId & { name?: string }

export type CreditBillingOrgDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  organizations: CreditBillingOrgOption[]
  title?: string
  description?: string
  /** Called with numeric organization id, or null if cancelled. */
  onConfirm: (organizationNumericId: number | null) => void
}

export function CreditBillingOrgDialog({
  open,
  onOpenChange,
  organizations,
  title = "Select organization",
  description = "Choose one organization to use for subscription credits. Credits are billed to that organization’s active subscription.",
  onConfirm,
}: CreditBillingOrgDialogProps) {
  const [pickedId, setPickedId] = useState("")

  useEffect(() => {
    if (!open) {
      setPickedId("")
      return
    }
    const first = organizations[0]
    if (first?.id != null) setPickedId(String(first.id))
  }, [open, organizations])

  const handleConfirm = () => {
    const org = organizations.find((o) => String(o.id) === pickedId)
    const numericId = org ? getResolvedNumericOrgId(org) : null
    if (numericId == null) return
    onConfirm(numericId)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" showCloseButton>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2 py-2">
          <Label htmlFor="credit-billing-org">Organization</Label>
          <SearchableOrganizationSelect
            value={pickedId}
            onValueChange={setPickedId}
            organizations={organizations.map((o) => ({
              id: o.id,
              name: o.name ?? String(o.id),
            }))}
            valueBy="id"
            placeholder="Select an organization"
            disabled={organizations.length === 0}
          />
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              onConfirm(null)
              onOpenChange(false)
            }}
          >
            Cancel
          </Button>
          <Button type="button" onClick={handleConfirm} disabled={!pickedId || organizations.length === 0}>
            Continue
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
