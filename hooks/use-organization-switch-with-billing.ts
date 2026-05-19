"use client"

import { createElement, useCallback, useMemo, useRef, useState, type ReactNode } from "react"
import { CreditBillingSubscriptionDialog } from "@/components/credit-billing-subscription-dialog"
import { setBillingSubscriptionIdForOrg } from "@/lib/billing-subscription-selection"
import {
  fetchCoveringSubscriptionsForOrganization,
  type OrgCoveringSubscription,
} from "@/lib/org-covering-subscriptions"

type UseOrganizationSwitchWithBillingOptions = {
  isInternalUser: boolean
  /** Current selection before the change being handled. */
  selectedIds: number[]
  getOrganizationName?: (organizationNumericId: number) => string | null
  setOrgDialogOpen: (open: boolean) => void
}

function getNewlyAddedOrgIds(previousIds: number[], nextIds: number[]): number[] {
  const previous = new Set(previousIds)
  return nextIds.filter((id) => !previous.has(id))
}

/**
 * Wraps organization selection: on each newly added org, if it has multiple subscriptions,
 * defers applying the selection until the user picks one, then returns to the org switch modal.
 */
export function useOrganizationSwitchWithBilling(
  onChange: (ids: number[]) => void,
  { isInternalUser, selectedIds, getOrganizationName, setOrgDialogOpen }: UseOrganizationSwitchWithBillingOptions,
) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerOptions, setPickerOptions] = useState<OrgCoveringSubscription[]>([])
  const [pickerOrgId, setPickerOrgId] = useState<number | null>(null)
  const [pendingOrgIds, setPendingOrgIds] = useState<number[] | null>(null)
  const [baselineOrgIds, setBaselineOrgIds] = useState<number[] | null>(null)
  const pendingOrgIdsRef = useRef<number[] | null>(null)
  const baselineOrgIdsRef = useRef<number[] | null>(null)
  const pickerOrgIdRef = useRef<number | null>(null)
  const closingAfterConfirmRef = useRef(false)

  const pickerOrgName = useMemo(() => {
    if (pickerOrgId == null) return null
    return getOrganizationName?.(pickerOrgId) ?? null
  }, [pickerOrgId, getOrganizationName])

  const returnToOrgSwitchModal = useCallback(() => {
    setOrgDialogOpen(true)
  }, [setOrgDialogOpen])

  const resetSubscriptionPicker = useCallback(() => {
    setPickerOpen(false)
    setPickerOrgId(null)
    pickerOrgIdRef.current = null
    setPickerOptions([])
    setPendingOrgIds(null)
    pendingOrgIdsRef.current = null
    setBaselineOrgIds(null)
    baselineOrgIdsRef.current = null
  }, [])

  const revertToBaselineSelection = useCallback(() => {
    const baseline = baselineOrgIdsRef.current
    if (baseline != null) {
      onChange([...baseline])
    }
  }, [onChange])

  const openSubscriptionPicker = useCallback(
    (
      baseline: number[],
      orgId: number,
      targetIds: number[],
      subs: OrgCoveringSubscription[],
    ) => {
      const baselineCopy = [...baseline]
      baselineOrgIdsRef.current = baselineCopy
      setBaselineOrgIds(baselineCopy)
      pendingOrgIdsRef.current = targetIds
      setPendingOrgIds(targetIds)
      pickerOrgIdRef.current = orgId
      setPickerOrgId(orgId)
      setPickerOptions(subs)
      setOrgDialogOpen(false)
      setPickerOpen(true)
    },
    [setOrgDialogOpen],
  )

  const handleChange = useCallback(
    (ids: number[]) => {
      if (!isInternalUser) {
        onChange(ids)
        setOrgDialogOpen(false)
        return
      }

      const newlyAdded = getNewlyAddedOrgIds(selectedIds, ids)

      if (newlyAdded.length === 0) {
        onChange(ids)
        setOrgDialogOpen(false)
        return
      }

      void (async () => {
        for (const orgId of newlyAdded) {
          const subs = await fetchCoveringSubscriptionsForOrganization(orgId)
          if (subs.length > 1) {
            openSubscriptionPicker(selectedIds, orgId, ids, subs)
            return
          }
          if (subs.length === 1) {
            setBillingSubscriptionIdForOrg(orgId, subs[0].id)
          }
        }
        onChange(ids)
        setOrgDialogOpen(false)
      })()
    },
    [isInternalUser, onChange, selectedIds, setOrgDialogOpen, openSubscriptionPicker],
  )

  const handleSubscriptionConfirm = useCallback(
    (subscriptionId: number | null) => {
      closingAfterConfirmRef.current = true
      const orgId = pickerOrgIdRef.current
      const pending = pendingOrgIdsRef.current
      if (subscriptionId != null && orgId != null && pending != null) {
        setBillingSubscriptionIdForOrg(orgId, subscriptionId)
        onChange(pending)
      } else {
        revertToBaselineSelection()
      }
      resetSubscriptionPicker()
      returnToOrgSwitchModal()
    },
    [onChange, revertToBaselineSelection, resetSubscriptionPicker, returnToOrgSwitchModal],
  )

  const handleSubscriptionDialogOpenChange = useCallback(
    (open: boolean) => {
      if (open) {
        setPickerOpen(true)
        return
      }
      if (closingAfterConfirmRef.current) {
        closingAfterConfirmRef.current = false
        return
      }
      if (pendingOrgIdsRef.current != null) {
        revertToBaselineSelection()
        resetSubscriptionPicker()
        returnToOrgSwitchModal()
        return
      }
      resetSubscriptionPicker()
    },
    [revertToBaselineSelection, resetSubscriptionPicker, returnToOrgSwitchModal],
  )

  const billingSubscriptionDialog: ReactNode = createElement(CreditBillingSubscriptionDialog, {
    open: pickerOpen,
    onOpenChange: handleSubscriptionDialogOpenChange,
    organizationName: pickerOrgName,
    subscriptions: pickerOptions,
    title: "Select subscription",
    description: pickerOrgName
      ? `${pickerOrgName} is linked to multiple subscriptions. Choose which subscription to use, then continue.`
      : "This organization is linked to multiple subscriptions. Choose which subscription to use, then continue.",
    onConfirm: handleSubscriptionConfirm,
    continueLabel: "Continue",
  })

  return { onChange: handleChange, billingSubscriptionDialog }
}
