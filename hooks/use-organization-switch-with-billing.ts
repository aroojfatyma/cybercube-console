"use client"

import { createElement, useCallback, useMemo, useRef, useState, type ReactNode } from "react"
import { CreditBillingSubscriptionDialog } from "@/components/credit-billing-subscription-dialog"
import {
  getBillingSubscriptionIdForOrg,
  setBillingSubscriptionIdForOrg,
} from "@/lib/billing-subscription-selection"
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

type PickerMode = "pending" | "manual"

function getNewlyAddedOrgIds(previousIds: number[], nextIds: number[]): number[] {
  const previous = new Set(previousIds)
  return nextIds.filter((id) => !previous.has(id))
}

/**
 * Wraps organization selection: on each newly added org, if it has multiple subscriptions,
 * defers applying the selection until the user picks one, then returns to the org switch modal.
 * Also exposes opening the subscription picker manually from the org switch dialog.
 */
export function useOrganizationSwitchWithBilling(
  onChange: (ids: number[]) => void,
  { isInternalUser, selectedIds, getOrganizationName, setOrgDialogOpen }: UseOrganizationSwitchWithBillingOptions,
) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerOptions, setPickerOptions] = useState<OrgCoveringSubscription[]>([])
  const [pickerOrgId, setPickerOrgId] = useState<number | null>(null)
  const [pickerInitialSubId, setPickerInitialSubId] = useState<number | null>(null)
  const [pickerContinueLabel, setPickerContinueLabel] = useState("Continue")
  const [pendingOrgIds, setPendingOrgIds] = useState<number[] | null>(null)
  const [baselineOrgIds, setBaselineOrgIds] = useState<number[] | null>(null)
  const pendingOrgIdsRef = useRef<number[] | null>(null)
  const baselineOrgIdsRef = useRef<number[] | null>(null)
  const pickerOrgIdRef = useRef<number | null>(null)
  const pickerModeRef = useRef<PickerMode>("pending")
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
    setPickerInitialSubId(null)
    setPickerContinueLabel("Continue")
    setPendingOrgIds(null)
    pendingOrgIdsRef.current = null
    setBaselineOrgIds(null)
    baselineOrgIdsRef.current = null
    pickerModeRef.current = "pending"
  }, [])

  const revertToBaselineSelection = useCallback(() => {
    const baseline = baselineOrgIdsRef.current
    if (baseline != null) {
      onChange([...baseline])
    }
  }, [onChange])

  const showSubscriptionPicker = useCallback(
    (
      orgId: number,
      subs: OrgCoveringSubscription[],
      mode: PickerMode,
      options?: {
        baseline?: number[]
        targetIds?: number[]
        initialSubscriptionId?: number | null
        continueLabel?: string
      },
    ) => {
      pickerModeRef.current = mode
      pickerOrgIdRef.current = orgId
      setPickerOrgId(orgId)
      setPickerOptions(subs)
      setPickerInitialSubId(options?.initialSubscriptionId ?? null)
      setPickerContinueLabel(options?.continueLabel ?? (mode === "manual" ? "Save" : "Continue"))

      if (mode === "pending" && options?.baseline != null && options.targetIds != null) {
        const baselineCopy = [...options.baseline]
        baselineOrgIdsRef.current = baselineCopy
        setBaselineOrgIds(baselineCopy)
        pendingOrgIdsRef.current = options.targetIds
        setPendingOrgIds(options.targetIds)
      } else {
        pendingOrgIdsRef.current = null
        setPendingOrgIds(null)
        baselineOrgIdsRef.current = null
        setBaselineOrgIds(null)
      }

      setOrgDialogOpen(false)
      setPickerOpen(true)
    },
    [setOrgDialogOpen],
  )

  const openSubscriptionPicker = useCallback(
    (baseline: number[], orgId: number, targetIds: number[], subs: OrgCoveringSubscription[]) => {
      showSubscriptionPicker(orgId, subs, "pending", { baseline, targetIds })
    },
    [showSubscriptionPicker],
  )

  const openBillingSubscriptionForOrg = useCallback(
    (orgId: number) => {
      if (!isInternalUser) return
      void (async () => {
        const subs = await fetchCoveringSubscriptionsForOrganization(orgId)
        if (subs.length === 0) return
        showSubscriptionPicker(orgId, subs, "manual", {
          initialSubscriptionId: getBillingSubscriptionIdForOrg(orgId),
          continueLabel: "Save",
        })
      })()
    },
    [isInternalUser, showSubscriptionPicker],
  )

  const keepOrgDialogOpenForSelection = useCallback(
    (ids: number[]) => isInternalUser && ids.length > 0,
    [isInternalUser],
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
        if (!keepOrgDialogOpenForSelection(ids)) {
          setOrgDialogOpen(false)
        }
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
        if (!keepOrgDialogOpenForSelection(ids)) {
          setOrgDialogOpen(false)
        }
      })()
    },
    [
      isInternalUser,
      onChange,
      selectedIds,
      setOrgDialogOpen,
      openSubscriptionPicker,
      keepOrgDialogOpenForSelection,
    ],
  )

  const handleSubscriptionConfirm = useCallback(
    (subscriptionId: number | null) => {
      closingAfterConfirmRef.current = true
      const orgId = pickerOrgIdRef.current
      const pending = pendingOrgIdsRef.current
      const mode = pickerModeRef.current

      if (subscriptionId != null && orgId != null) {
        setBillingSubscriptionIdForOrg(orgId, subscriptionId)
        if (mode === "pending" && pending != null) {
          onChange(pending)
        }
      } else if (mode === "pending" && pending != null) {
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
      const mode = pickerModeRef.current
      const hadPending = pendingOrgIdsRef.current != null
      if (mode === "pending" && hadPending) {
        revertToBaselineSelection()
        resetSubscriptionPicker()
        returnToOrgSwitchModal()
        return
      }
      resetSubscriptionPicker()
      if (mode === "manual") {
        returnToOrgSwitchModal()
      }
    },
    [revertToBaselineSelection, resetSubscriptionPicker, returnToOrgSwitchModal],
  )

  const billingSubscriptionDialog: ReactNode = createElement(CreditBillingSubscriptionDialog, {
    open: pickerOpen,
    onOpenChange: handleSubscriptionDialogOpenChange,
    organizationName: pickerOrgName,
    subscriptions: pickerOptions,
    initialSubscriptionId: pickerInitialSubId,
    title: "Select subscription",
    description: pickerOrgName
      ? `${pickerOrgName} is linked to multiple subscriptions. Choose which subscription to use for billing and credits.`
      : "This organization is linked to multiple subscriptions. Choose which subscription to use for billing and credits.",
    onConfirm: handleSubscriptionConfirm,
    continueLabel: pickerContinueLabel,
  })

  return { onChange: handleChange, billingSubscriptionDialog, openBillingSubscriptionForOrg }
}
