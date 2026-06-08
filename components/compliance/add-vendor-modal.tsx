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
import { parseDomainLinesFromText, validateDomainList } from '@/lib/tprm-domain'
import { notifyCreditError } from '@/lib/credit-error-toast'
import {
  creditDisplayRemaining,
  fetchCreditSummaryForOrganization,
  fetchCreditSummaryFromMeSubscriptions,
  type CreditRowSummary,
} from '@/lib/me-subscription-credits'
import { toast } from 'sonner'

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
   * `clientOrganizationId` should be the default/first org’s numeric id until a choice is applied.
   */
  showOrganizationPicker?: boolean
  organizationPickerOptions?: Organization[]
  /** When true, slot balance is loaded from the selected org’s subscription (internal users). */
  isInternalUser?: boolean
  onSuccess?: (detail?: { domainsSubmitted: number }) => void
}

export function ComplianceAddVendorModal({
  open,
  onOpenChange,
  clientOrganizationId,
  showOrganizationPicker = false,
  organizationPickerOptions,
  isInternalUser = false,
  onSuccess,
}: ComplianceAddVendorModalProps) {
  const [text, setText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [pickedOrgId, setPickedOrgId] = useState('')
  const [slotSummary, setSlotSummary] = useState<CreditRowSummary | null>(null)
  const [slotsLoading, setSlotsLoading] = useState(false)

  const pickerOptions = organizationPickerOptions ?? []

  const effectiveClientOrganizationId = useMemo(() => {
    if (showOrganizationPicker && pickerOptions.length > 0 && pickedOrgId) {
      const org = pickerOptions.find((o) => String(o.id) === pickedOrgId)
      const n = org ? organizationNumericId(org) : null
      if (n != null) return n
    }
    return clientOrganizationId
  }, [showOrganizationPicker, pickerOptions, pickedOrgId, clientOrganizationId])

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

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setSlotsLoading(true)
    setSlotSummary(null)
    void (async () => {
      let row: CreditRowSummary | null = null
      if (isInternalUser) {
        if (effectiveClientOrganizationId >= 1) {
          const result = await fetchCreditSummaryForOrganization(
            effectiveClientOrganizationId,
            'tprm_vendors',
            'EASM',
          )
          if (result.error) {
            if (!cancelled) notifyCreditError(result.error)
          } else {
            row = result.summary
          }
        }
      } else {
        row = await fetchCreditSummaryFromMeSubscriptions('tprm_vendors')
      }
      if (!cancelled) setSlotSummary(row)
      if (!cancelled) setSlotsLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [open, isInternalUser, effectiveClientOrganizationId])

  const handleSubmit = async () => {
    if (isInternalUser && effectiveClientOrganizationId < 1) {
      toast.error('Select an organization before submitting a vendor request.')
      return
    }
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
        if (!notifyCreditError(res.error)) {
          toast.error(res.error, { duration: 3000 })
        }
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
        <DialogHeader className="shrink-0 space-y-2">
          <DialogTitle>Request vendors</DialogTitle>
          <DialogDescription className="text-pretty leading-relaxed">
            Submit third-party domains you want onboarded as vendors for the selected organization. Enter one
            hostname per line (no URLs).
          </DialogDescription>
          {(slotsLoading || slotSummary != null) && (
            <p className="text-sm text-foreground tabular-nums" aria-live="polite">
              {slotsLoading ? (
                <>TPRM vendor slots remaining: …</>
              ) : slotSummary == null ? null : (
                <>
                  TPRM vendor slots remaining:{' '}
                  <span
                    className={
                      creditDisplayRemaining(slotSummary) <= 0 && !slotSummary.unlimited
                        ? 'font-medium text-destructive'
                        : 'font-medium'
                    }
                  >
                    {creditDisplayRemaining(slotSummary)}
                  </span>
                </>
              )}
            </p>
          )}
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
            </div>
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
