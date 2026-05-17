"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { CreditBillingOrgDialog, type CreditBillingOrgOption } from "@/components/credit-billing-org-dialog"
import type { OrgWithNumericId } from "@/lib/cubex-org-ids"
import {
  internalCreditHeaderNeedsOrgPick,
  organizationsForCreditBillingPick,
  resolveSingleHeaderOrgNumericId,
} from "@/lib/internal-credit-billing"
import { notifyCreditError } from "@/lib/credit-error-toast"
import {
  applyCreditRowConsumption,
  fetchCreditSummaryForOrganization,
  fetchCreditSummaryFromMeSubscriptions,
  type CreditRowSummary,
} from "@/lib/me-subscription-credits"

export type UseOrgScopedCreditsOptions = {
  isInternalUser: boolean
  enabled?: boolean
  selectedOrganizations: number[]
  organizations: Array<OrgWithNumericId & { name?: string }>
  creditType: string
  platform?: "DRP" | "EASM"
}

export function useOrgScopedCredits({
  isInternalUser,
  enabled = true,
  selectedOrganizations,
  organizations,
  creditType,
  platform = "DRP",
}: UseOrgScopedCreditsOptions) {
  const [creditSummary, setCreditSummary] = useState<CreditRowSummary | null>(null)
  const [creditLoading, setCreditLoading] = useState(false)
  const [pickedBillingOrgNumericId, setPickedBillingOrgNumericId] = useState<number | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const pickerResolveRef = useRef<((id: number | null) => void) | null>(null)

  const headerBillingOrgNumericId = useMemo(
    () => resolveSingleHeaderOrgNumericId(selectedOrganizations, organizations),
    [selectedOrganizations, organizations],
  )

  const needsHeaderOrgPick = isInternalUser && internalCreditHeaderNeedsOrgPick(selectedOrganizations)

  const billingOrgNumericId = headerBillingOrgNumericId ?? pickedBillingOrgNumericId

  const billingOrgDisplayName = useMemo(() => {
    if (billingOrgNumericId == null) return null
    const org = organizations.find((o) => {
      const n = o.numericId ?? Number(o.id)
      return Number.isFinite(n) && n === billingOrgNumericId
    })
    return org?.name ?? null
  }, [billingOrgNumericId, organizations])

  const pickableOrganizations = useMemo(
    () => organizationsForCreditBillingPick(selectedOrganizations, organizations),
    [selectedOrganizations, organizations],
  )

  useEffect(() => {
    if (headerBillingOrgNumericId != null) {
      setPickedBillingOrgNumericId(null)
    }
  }, [headerBillingOrgNumericId])

  const reloadCredits = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!enabled) return
      const silent = options?.silent === true
      if (!silent) setCreditLoading(true)
      try {
        if (isInternalUser) {
          // Org-scoped balances only when exactly one org is in header scope, or user picked one org for billing.
          if (billingOrgNumericId == null) {
            setCreditSummary(null)
            return
          }
          const result = await fetchCreditSummaryForOrganization(
            billingOrgNumericId,
            creditType,
            platform,
          )
          if (result.error) {
            setCreditSummary(null)
            if (!silent) {
              notifyCreditError(result.error, { organizationName: billingOrgDisplayName })
            }
            return
          }
          setCreditSummary(result.summary)
        } else {
          const row = await fetchCreditSummaryFromMeSubscriptions(creditType, platform)
          setCreditSummary(row)
        }
      } catch {
        setCreditSummary(null)
      } finally {
        if (!silent) setCreditLoading(false)
      }
    },
    [enabled, isInternalUser, billingOrgNumericId, billingOrgDisplayName, creditType, platform],
  )

  useEffect(() => {
    void reloadCredits()
  }, [reloadCredits])

  const ensureBillingOrg = useCallback((): Promise<number | null> => {
    if (!isInternalUser) {
      return Promise.resolve(null)
    }
    if (headerBillingOrgNumericId != null) {
      return Promise.resolve(headerBillingOrgNumericId)
    }
    if (pickedBillingOrgNumericId != null) {
      return Promise.resolve(pickedBillingOrgNumericId)
    }
    return new Promise((resolve) => {
      pickerResolveRef.current = resolve
      setPickerOpen(true)
    })
  }, [isInternalUser, headerBillingOrgNumericId, pickedBillingOrgNumericId])

  const handlePickerConfirm = useCallback(
    (organizationNumericId: number | null) => {
      if (organizationNumericId != null) {
        setPickedBillingOrgNumericId(organizationNumericId)
      }
      pickerResolveRef.current?.(organizationNumericId)
      pickerResolveRef.current = null
    },
    [],
  )

  const getRemainingForPrecheck = useCallback(async (): Promise<number | null> => {
    if (!isInternalUser) {
      const summary = await fetchCreditSummaryFromMeSubscriptions(creditType, platform)
      if (!summary || summary.unlimited) return null
      return summary.remaining
    }
    const orgId = await ensureBillingOrg()
    if (orgId == null) return 0
    const result = await fetchCreditSummaryForOrganization(orgId, creditType, platform)
    if (result.error) {
      notifyCreditError(result.error, { organizationName: billingOrgDisplayName })
      return 0
    }
    const summary = result.summary
    if (!summary || summary.unlimited) return null
    return summary.remaining
  }, [isInternalUser, creditType, platform, ensureBillingOrg, billingOrgDisplayName])

  const applyConsumption = useCallback(
    (consumed: number, priorRemainingFromPrecheck?: number | null) => {
      setCreditSummary((prev) => applyCreditRowConsumption(prev, consumed, priorRemainingFromPrecheck))
    },
    [],
  )

  const creditBillingOrgDialog = (
    <CreditBillingOrgDialog
      open={pickerOpen}
      onOpenChange={(open) => {
        setPickerOpen(open)
        if (!open && pickerResolveRef.current) {
          pickerResolveRef.current(null)
          pickerResolveRef.current = null
        }
      }}
      organizations={pickableOrganizations as CreditBillingOrgOption[]}
      onConfirm={handlePickerConfirm}
    />
  )

  return {
    creditSummary,
    creditLoading,
    reloadCredits,
    needsHeaderOrgPick,
    billingOrgNumericId,
    billingOrgDisplayName,
    ensureBillingOrg,
    getRemainingForPrecheck,
    applyConsumption,
    creditBillingOrgDialog,
    hasCredits:
      creditSummary != null && (creditSummary.unlimited || creditSummary.remaining > 0),
  }
}
