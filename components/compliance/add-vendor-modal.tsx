'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { SearchableOrganizationSelect } from '@/components/searchable-organization-select'
import { apiClient } from '@/lib/api-client'
import type { Organization } from '@/hooks/use-organizations'
import {
  getTprmQuotaFromPrimaryOrganizationSubscriptions,
  parseDomainLinesFromText,
  validateDomainList,
  type TprmQuotaFromSubscriptions,
} from '@/lib/tprm-domain'
import { toast } from 'sonner'

function normalizeSubscriptionsPayload(data: unknown): unknown[] {
  if (Array.isArray(data)) return data
  if (data && typeof data === 'object' && Array.isArray((data as { data?: unknown[] }).data)) {
    return (data as { data: unknown[] }).data
  }
  return []
}

function organizationNumericId(org: Organization): number | null {
  const n = org.numericId ?? Number(org.id)
  return Number.isFinite(n) && n >= 1 ? n : null
}

export interface ComplianceAddVendorModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  clientOrganizationId: number
  /**
   * When true (All organizations or multiple orgs in header scope), user picks the client org in the dialog.
   * `clientOrganizationId` should be the default/first org’s numeric id for quota fetch until a choice is applied.
   */
  showOrganizationPicker?: boolean
  organizationPickerOptions?: Organization[]
  /** Initial approved count; refreshed from GET /tprm/vendors when the dialog opens. */
  approvedVendorCount: number
  onSuccess?: (detail?: { domainsSubmitted: number }) => void
}

export function ComplianceAddVendorModal({
  open,
  onOpenChange,
  clientOrganizationId,
  showOrganizationPicker = false,
  organizationPickerOptions,
  approvedVendorCount,
  onSuccess,
}: ComplianceAddVendorModalProps) {
  const [text, setText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [quota, setQuota] = useState<TprmQuotaFromSubscriptions>({ kind: 'unknown' })
  const [approvedCount, setApprovedCount] = useState(approvedVendorCount)
  const [subsLoadFailed, setSubsLoadFailed] = useState(false)
  const [pickedOrgId, setPickedOrgId] = useState('')

  const pickerOptions = organizationPickerOptions ?? []

  useEffect(() => {
    if (!open || !showOrganizationPicker || pickerOptions.length === 0) {
      if (!open) setPickedOrgId('')
      return
    }
    setPickedOrgId((prev) => {
      if (prev && pickerOptions.some((o) => String(o.id) === prev)) return prev
      const matchByNumeric = pickerOptions.find((o) => organizationNumericId(o) === clientOrganizationId)
      if (matchByNumeric) return String(matchByNumeric.id)
      return String(pickerOptions[0].id)
    })
  }, [open, showOrganizationPicker, pickerOptions, clientOrganizationId])

  const effectiveClientOrganizationId = useMemo(() => {
    if (showOrganizationPicker && pickerOptions.length > 0 && pickedOrgId) {
      const org = pickerOptions.find((o) => String(o.id) === pickedOrgId)
      const n = org ? organizationNumericId(org) : null
      if (n != null) return n
    }
    return clientOrganizationId
  }, [showOrganizationPicker, pickerOptions, pickedOrgId, clientOrganizationId])

  /**
   * Load quota for display when the dialog opens. Omit `approvedVendorCount` from deps so parent table
   * refreshes do not cancel in-flight loads and leave stale quota next to a fresh API response on submit.
   */
  useEffect(() => {
    if (!open) return
    setSubsLoadFailed(false)
    setApprovedCount(approvedVendorCount)
    let cancelled = false
    ;(async () => {
      const [subRes, venRes] = await Promise.all([
        apiClient.getSubscriptionsByOrganization(effectiveClientOrganizationId),
        apiClient.getTprmVendors(effectiveClientOrganizationId),
      ])
      if (cancelled) return
      if (venRes.error) {
        setApprovedCount(approvedVendorCount)
      } else {
        const list = Array.isArray(venRes.data) ? venRes.data : []
        setApprovedCount(list.length)
      }
      if (subRes.error) {
        setSubsLoadFailed(true)
        setQuota({ kind: 'unknown' })
        toast.warning(
          'Could not load subscriptions for this organization. Remaining slots cannot be estimated; the server will still enforce your plan limit.',
          { id: 'add-vendor-subs' },
        )
        return
      }
      toast.dismiss('add-vendor-subs')
      const subs = normalizeSubscriptionsPayload(subRes.data)
      setQuota(getTprmQuotaFromPrimaryOrganizationSubscriptions(subs))
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only reset when dialog/org opens; avoid races from parent count churn
  }, [open, effectiveClientOrganizationId])

  const availableSlots =
    quota.kind === 'finite' ? Math.max(0, quota.limit - approvedCount) : null

  const handleSubmit = async () => {
    const domains = parseDomainLinesFromText(text)
    if (domains.length === 0) {
      toast.error('Enter at least one domain, one per line.')
      return
    }
    const fmtErr = validateDomainList(domains)
    if (fmtErr) {
      toast.error(fmtErr)
      return
    }

    setSubmitting(true)
    try {
      const domainsText = domains.join('\n')
      const res = await apiClient.createTprmVendorRequests({
        clientOrganizationId: effectiveClientOrganizationId,
        domainsText,
      })

      if (res.error) {
        toast.error(res.error)
        return
      }

      toast.success('Vendor request submitted', { id: 'add-vendor-submit' })
      setText('')
      onOpenChange(false)
      onSuccess?.({ domainsSubmitted: domains.length })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex max-h-[min(90vh,880px)] flex-col gap-4 overflow-hidden sm:max-w-4xl"
        showCloseButton
      >
        <DialogHeader className="shrink-0">
          <DialogTitle>Request vendors</DialogTitle>
          <DialogDescription className="text-pretty leading-relaxed">
            One domain per line. URLs and duplicate lines in this submission are not accepted. Per subscription
            rules: pending requests do not use quota; only approved vendors count. Available slots = vendor limit
            minus approved vendor count. If you submit more domains than slots, the entire submission is rejected.
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto py-2 pr-1">
          {showOrganizationPicker && pickerOptions.length > 0 && (
            <div className="space-y-2">
              <Label>Organization</Label>
              <SearchableOrganizationSelect
                value={pickedOrgId}
                onValueChange={setPickedOrgId}
                organizations={pickerOptions}
                valueBy="id"
                placeholder="Select an organization"
                disabled={submitting}
              />
              <p className="text-xs text-muted-foreground">
                Choose which client organization this vendor request applies to.
              </p>
            </div>
          )}
          {/* {quota.kind === 'unknown' && !subsLoadFailed && (
            <p className="text-sm text-amber-600 dark:text-amber-400" role="status">
              No primary subscription was returned for this org (empty list). If it is only linked via
              multi-org subscription, the effective vendor cap still applies on the server but cannot be
              previewed here. Approved vendors on record: {approvedCount}.
            </p>
          )} */}
          {quota.kind === 'unlimited' && (
            <p className="text-sm text-muted-foreground" role="status">
              Active coverage shows no finite TPRM vendor cap (unlimited). Approved vendors: {approvedCount}.
            </p>
          )}
          {quota.kind === 'finite' && (
            <p className="text-sm text-muted-foreground">
              Available vendor slots (limit − approved):{' '}
              <span className="font-medium text-foreground">{availableSlots}</span>
              <span className="text-muted-foreground"> — vendor limit {quota.limit}</span>
              <span className="text-muted-foreground">, {approvedCount} approved</span>
            </p>
          )}
          <div className="space-y-2">
            <Label htmlFor="tprm-domains">
              Domains <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="tprm-domains"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={'vendor1.com\nvendor2.net'}
              rows={8}
              className="resize-y min-h-[160px] font-mono text-sm"
              disabled={submitting}
            />
          </div>
        </div>
        <DialogFooter className="shrink-0 border-t border-border pt-4">
          <Button variant="outline" type="button" disabled={submitting} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" disabled={submitting} onClick={handleSubmit}>
            {submitting ? 'Submitting…' : 'Submit request'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
