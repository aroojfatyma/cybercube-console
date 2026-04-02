'use client'

import { useEffect, useState } from 'react'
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
import { apiClient } from '@/lib/api-client'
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

export interface ComplianceAddVendorModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  clientOrganizationId: number
  /** Initial approved count; refreshed from GET /tprm/vendors when the dialog opens. */
  approvedVendorCount: number
  onSuccess?: () => void
}

export function ComplianceAddVendorModal({
  open,
  onOpenChange,
  clientOrganizationId,
  approvedVendorCount,
  onSuccess,
}: ComplianceAddVendorModalProps) {
  const [text, setText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [quota, setQuota] = useState<TprmQuotaFromSubscriptions>({ kind: 'unknown' })
  const [approvedCount, setApprovedCount] = useState(approvedVendorCount)
  const [subsLoadFailed, setSubsLoadFailed] = useState(false)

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
        apiClient.getSubscriptionsByOrganization(clientOrganizationId),
        apiClient.getTprmVendors(clientOrganizationId),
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
  }, [open, clientOrganizationId])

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
        clientOrganizationId,
        domainsText,
      })

      if (res.error) {
        toast.error(res.error)
        return
      }

      toast.success('Vendor request submitted', { id: 'add-vendor-submit' })
      setText('')
      onOpenChange(false)
      onSuccess?.()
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
