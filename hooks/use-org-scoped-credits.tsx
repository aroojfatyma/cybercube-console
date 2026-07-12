"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { CreditBillingOrgDialog, type CreditBillingOrgOption } from "@/components/credit-billing-org-dialog"
import { CreditBillingSubscriptionDialog } from "@/components/credit-billing-subscription-dialog"
import {
  creditBillingSubscriptionHeaders,
  getBillingSubscriptionIdForOrg,
} from "@/lib/billing-subscription-selection"
import type { OrgWithNumericId } from "@/lib/cubex-org-ids"
import {
  internalCreditHeaderNeedsOrgPick,
  organizationsForCreditBillingPick,
  resolveSingleHeaderOrgNumericId,
} from "@/lib/internal-credit-billing"
import { notifyCreditError } from "@/lib/credit-error-toast"
import {
  applyCreditRowConsumption,
  fetchClientActionCreditSummary,
  fetchCreditSummaryForOrganization,
  fetchCreditSummaryForSubscription,
  type CreditRowSummary,
} from "@/lib/me-subscription-credits"
import {
  fetchCoveringSubscriptionsForOrganization,
  filterSubscriptionsForPlatform,
  type OrgCoveringSubscription,
} from "@/lib/org-covering-subscriptions"
import { useBillingSubscriptionForOrg } from "@/hooks/use-billing-subscription-for-org"
import {
  CLIENT_ACTIVE_SUBSCRIPTION_CHANGED,
  getClientActiveSubscriptionId,
} from "@/lib/client-active-subscription"

export type UseOrgScopedCreditsOptions = {
  isInternalUser: boolean
  enabled?: boolean
  selectedOrganizations: number[]
  organizations: Array<OrgWithNumericId & { name?: string }>
  creditType: string
  platform?: "DRP" | "EASM"
  /** Client profile subscription id — avoids `/auth/me/subscriptions` when usage view is denied. */
  clientSubscriptionId?: number | null
  /** Client billing org (numeric) for org-scoped balance fallback. */
  clientOrganizationNumericId?: number | null
}

export function useOrgScopedCredits({
  isInternalUser,
  enabled = true,
  selectedOrganizations,
  organizations,
  creditType,
  platform = "DRP",
  clientSubscriptionId = null,
  clientOrganizationNumericId = null,
}: UseOrgScopedCreditsOptions) {
  const [activeSubscriptionId, setActiveSubscriptionId] = useState<number | null>(() =>
    getClientActiveSubscriptionId(),
  )
  useEffect(() => {
    const onChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ subscriptionId?: number | null }>).detail
      setActiveSubscriptionId(detail?.subscriptionId ?? getClientActiveSubscriptionId())
    }
    window.addEventListener(CLIENT_ACTIVE_SUBSCRIPTION_CHANGED, onChanged)
    return () => window.removeEventListener(CLIENT_ACTIVE_SUBSCRIPTION_CHANGED, onChanged)
  }, [])

  const resolvedClientSubscriptionId = clientSubscriptionId ?? activeSubscriptionId
  const [creditSummary, setCreditSummary] = useState<CreditRowSummary | null>(null)
  const [creditLoading, setCreditLoading] = useState(false)
  const [pickedBillingOrgNumericId, setPickedBillingOrgNumericId] = useState<number | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [subscriptionPickerOpen, setSubscriptionPickerOpen] = useState(false)
  const [subscriptionPickerOptions, setSubscriptionPickerOptions] = useState<OrgCoveringSubscription[]>([])
  const pickerResolveRef = useRef<((id: number | null) => void) | null>(null)
  const subscriptionResolveRef = useRef<((id: number | null) => void) | null>(null)

  const headerBillingOrgNumericId = useMemo(
    () => resolveSingleHeaderOrgNumericId(selectedOrganizations, organizations),
    [selectedOrganizations, organizations],
  )

  const needsHeaderOrgPick = isInternalUser && internalCreditHeaderNeedsOrgPick(selectedOrganizations)

  const billingOrgNumericId = headerBillingOrgNumericId ?? pickedBillingOrgNumericId

  const { subscriptionId: billingSubscriptionNumericId, selectSubscription } =
    useBillingSubscriptionForOrg(billingOrgNumericId)

  const billingOrgDisplayName = useMemo(() => {
    if (billingOrgNumericId == null) return null
    const org = organizations.find((o) => {
      const n = o.numericId ?? Number(o.id)
      return Number.isFinite(n) && n === billingOrgNumericId
    })
    return org?.name ?? null
  }, [billingOrgNumericId, organizations])

  const billingSubscriptionDisplayName = useMemo(() => {
    if (billingSubscriptionNumericId == null) return null
    const hit = subscriptionPickerOptions.find((s) => s.id === billingSubscriptionNumericId)
    return hit?.name ?? null
  }, [billingSubscriptionNumericId, subscriptionPickerOptions])

  const pickableOrganizations = useMemo(
    () => organizationsForCreditBillingPick(selectedOrganizations, organizations),
    [selectedOrganizations, organizations],
  )

  useEffect(() => {
    if (headerBillingOrgNumericId != null) {
      setPickedBillingOrgNumericId(null)
    }
  }, [headerBillingOrgNumericId])

  useEffect(() => {
    if (!isInternalUser || billingOrgNumericId == null) {
      setSubscriptionPickerOptions([])
      return
    }
    let cancelled = false
    void fetchCoveringSubscriptionsForOrganization(billingOrgNumericId).then((subs) => {
      if (!cancelled) {
        setSubscriptionPickerOptions(filterSubscriptionsForPlatform(subs, platform))
      }
    })
    return () => {
      cancelled = true
    }
  }, [isInternalUser, billingOrgNumericId, platform])

  const platformSubscriptions = useMemo(
    () => filterSubscriptionsForPlatform(subscriptionPickerOptions, platform),
    [subscriptionPickerOptions, platform],
  )

  const needsSubscriptionPick =
    isInternalUser &&
    billingOrgNumericId != null &&
    platformSubscriptions.length > 1 &&
    billingSubscriptionNumericId == null

  const reloadCredits = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!enabled) return
      const silent = options?.silent === true
      if (!silent) setCreditLoading(true)
      try {
        if (isInternalUser) {
          if (billingOrgNumericId == null) {
            setCreditSummary(null)
            return
          }
          if (platformSubscriptions.length > 1 && billingSubscriptionNumericId == null) {
            setCreditSummary(null)
            return
          }
          const result =
            billingSubscriptionNumericId != null
              ? await fetchCreditSummaryForSubscription(
                  billingSubscriptionNumericId,
                  creditType,
                  platform,
                )
              : await fetchCreditSummaryForOrganization(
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
          const row = await fetchClientActionCreditSummary(creditType, platform, {
            subscriptionId: resolvedClientSubscriptionId,
            organizationNumericId: clientOrganizationNumericId,
          })
          setCreditSummary(row)
        }
      } catch {
        setCreditSummary(null)
      } finally {
        if (!silent) setCreditLoading(false)
      }
    },
    [
      enabled,
      isInternalUser,
      billingOrgNumericId,
      billingOrgDisplayName,
      billingSubscriptionNumericId,
      creditType,
      platform,
      platformSubscriptions.length,
      resolvedClientSubscriptionId,
      clientOrganizationNumericId,
    ],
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

  const ensureBillingSubscription = useCallback(async (): Promise<number | null> => {
    if (!isInternalUser) return null
    const orgId = await ensureBillingOrg()
    if (orgId == null) return null
    const stored = getBillingSubscriptionIdForOrg(orgId)
    if (stored != null) return stored
    if (billingSubscriptionNumericId != null) return billingSubscriptionNumericId

    const subs = filterSubscriptionsForPlatform(
      await fetchCoveringSubscriptionsForOrganization(orgId),
      platform,
    )
    setSubscriptionPickerOptions(subs)
    if (subs.length <= 1) {
      if (subs.length === 1) {
        selectSubscription(subs[0].id)
        return subs[0].id
      }
      return null
    }
    return new Promise((resolve) => {
      subscriptionResolveRef.current = resolve
      setSubscriptionPickerOpen(true)
    })
  }, [
    isInternalUser,
    ensureBillingOrg,
    billingSubscriptionNumericId,
    platform,
    selectSubscription,
  ])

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

  const handleSubscriptionConfirm = useCallback(
    (subscriptionId: number | null) => {
      if (subscriptionId != null && billingOrgNumericId != null) {
        selectSubscription(subscriptionId)
      }
      subscriptionResolveRef.current?.(subscriptionId)
      subscriptionResolveRef.current = null
    },
    [billingOrgNumericId, selectSubscription],
  )

  const getRemainingForPrecheck = useCallback(async (): Promise<number | null> => {
    if (!isInternalUser) {
      const summary = await fetchClientActionCreditSummary(creditType, platform, {
        subscriptionId: resolvedClientSubscriptionId,
        organizationNumericId: clientOrganizationNumericId,
      })
      if (!summary || summary.unlimited) return null
      return summary.remaining
    }
    const orgId = await ensureBillingOrg()
    if (orgId == null) return 0
    const subId = await ensureBillingSubscription()
    if (subId == null && platformSubscriptions.length > 1) return 0
    const result = await fetchCreditSummaryForOrganization(
      orgId,
      creditType,
      platform,
      subId,
    )
    if (result.error) {
      notifyCreditError(result.error, { organizationName: billingOrgDisplayName })
      return 0
    }
    const summary = result.summary
    if (!summary || summary.unlimited) return null
    return summary.remaining
  }, [
    isInternalUser,
    creditType,
    platform,
    ensureBillingOrg,
    ensureBillingSubscription,
    billingOrgDisplayName,
    platformSubscriptions.length,
    clientSubscriptionId: resolvedClientSubscriptionId,
    clientOrganizationNumericId,
  ])

  const applyConsumption = useCallback(
    (consumed: number, priorRemainingFromPrecheck?: number | null) => {
      setCreditSummary((prev) => applyCreditRowConsumption(prev, consumed, priorRemainingFromPrecheck))
    },
    [],
  )

  const getCreditRequestInit = useCallback((): RequestInit => {
    return { headers: creditBillingSubscriptionHeaders(billingSubscriptionNumericId) }
  }, [billingSubscriptionNumericId])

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

  const creditBillingSubscriptionDialog = (
    <CreditBillingSubscriptionDialog
      open={subscriptionPickerOpen}
      onOpenChange={(open) => {
        setSubscriptionPickerOpen(open)
        if (!open && subscriptionResolveRef.current) {
          subscriptionResolveRef.current(null)
          subscriptionResolveRef.current = null
        }
      }}
      organizationName={billingOrgDisplayName}
      subscriptions={platformSubscriptions}
      onConfirm={handleSubscriptionConfirm}
    />
  )

  return {
    creditSummary,
    creditLoading,
    reloadCredits,
    needsHeaderOrgPick,
    needsSubscriptionPick,
    billingOrgNumericId,
    billingOrgDisplayName,
    billingSubscriptionNumericId,
    billingSubscriptionDisplayName,
    ensureBillingOrg,
    ensureBillingSubscription,
    getRemainingForPrecheck,
    applyConsumption,
    getCreditRequestInit,
    creditBillingOrgDialog,
    creditBillingSubscriptionDialog,
    hasCredits:
      creditSummary != null && (creditSummary.unlimited || creditSummary.remaining > 0),
  }
}
