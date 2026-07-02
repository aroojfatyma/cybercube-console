"use client"

import { useCallback, useEffect, useState } from "react"
import {
  clearBillingSubscriptionForOrg,
  getBillingSubscriptionIdForOrg,
  setBillingSubscriptionIdForOrg,
} from "@/lib/billing-subscription-selection"

export function useBillingSubscriptionForOrg(organizationNumericId: number | null) {
  const [subscriptionId, setSubscriptionId] = useState<number | null>(() =>
    organizationNumericId != null ? getBillingSubscriptionIdForOrg(organizationNumericId) : null,
  )

  const refresh = useCallback(() => {
    if (organizationNumericId == null) {
      setSubscriptionId(null)
      return
    }
    setSubscriptionId(getBillingSubscriptionIdForOrg(organizationNumericId))
  }, [organizationNumericId])

  useEffect(() => {
    refresh()
  }, [refresh])

  useEffect(() => {
    if (typeof window === "undefined") return
    const onChanged = () => refresh()
    window.addEventListener("billing-subscription-changed", onChanged)
    return () => window.removeEventListener("billing-subscription-changed", onChanged)
  }, [refresh])

  const selectSubscription = useCallback(
    (subId: number) => {
      if (organizationNumericId == null) return
      setBillingSubscriptionIdForOrg(organizationNumericId, subId)
      setSubscriptionId(subId)
    },
    [organizationNumericId],
  )

  const clearSubscription = useCallback(() => {
    if (organizationNumericId == null) return
    clearBillingSubscriptionForOrg(organizationNumericId)
    setSubscriptionId(null)
  }, [organizationNumericId])

  return { subscriptionId, selectSubscription, clearSubscription, refresh }
}
