"use client"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { SearchableOrganizationSelect } from "@/components/searchable-organization-select"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Loader2 } from "lucide-react"
import type { Organization } from "@/hooks/use-organizations"
import { WHITELIST_CATEGORIES, type WhitelistFormState } from "../types/whitelist"

type WhitelistModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingId: string | null
  form: WhitelistFormState
  formErrors: Record<string, string>
  organizations: Organization[]
  isInternalUser: boolean
  isSaving: boolean
  onFormChange: (changes: Partial<WhitelistFormState>) => void
  onClearError: (field: string) => void
  onSave: () => void
}

export function WhitelistModal({
  open,
  onOpenChange,
  editingId,
  form,
  formErrors,
  organizations,
  isInternalUser,
  isSaving,
  onFormChange,
  onClearError,
  onSave,
}: WhitelistModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{editingId ? "Edit Whitelist" : "Add Whitelist"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Value</p>
            {editingId ? (
              <Input
                value={form.value}
                onChange={(event) => {
                  onFormChange({ value: event.target.value })
                  onClearError("value")
                }}
                placeholder="e.g. https://x.com/company, company.com, @officialaccount"
              />
            ) : (
              <Textarea
                value={form.value}
                onChange={(event) => {
                  onFormChange({ value: event.target.value })
                  onClearError("value")
                }}
                placeholder="Paste whitelist values, one per line"
                rows={4}
              />
            )}
            {!editingId ? (
              <p className="text-xs text-muted-foreground">
                Add one value per line. Examples: https://x.com/company, company.com, @officialaccount
              </p>
            ) : null}
            {formErrors.value ? (
              <p className="text-xs text-destructive" role="alert">
                {formErrors.value}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Identifier Type</p>
            <Select
              value={form.category}
              onValueChange={(value) => onFormChange({ category: value as WhitelistFormState["category"] })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                {WHITELIST_CATEGORIES.map((category) => (
                  <SelectItem key={category} value={category}>
                    {category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Organization</p>
            <SearchableOrganizationSelect
              value={form.organization}
              onValueChange={(value) => {
                onFormChange({ organization: value })
                onClearError("organization")
              }}
              organizations={organizations}
              disabled={!!editingId}
              placeholder="Select organization"
              valueBy="name"
            />
            {formErrors.organization ? (
              <p className="text-xs text-destructive" role="alert">
                {formErrors.organization}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Status</p>
            <Select
              value={form.status}
              onValueChange={(value) => onFormChange({ status: value as WhitelistFormState["status"] })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Active">Active</SelectItem>
                <SelectItem value="Disabled">Disabled</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isInternalUser ? (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Added By</p>
              <Select
                value={form.addedBy}
                onValueChange={(value) => onFormChange({ addedBy: value as WhitelistFormState["addedBy"] })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="System">System</SelectItem>
                  <SelectItem value="Member">Member</SelectItem>
                </SelectContent>
              </Select>
            </div>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={isSaving}>
              Cancel
            </Button>
            <Button onClick={onSave} disabled={isSaving}>
              {isSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save"
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
