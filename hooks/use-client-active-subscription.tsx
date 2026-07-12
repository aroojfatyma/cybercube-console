"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  CLIENT_ACTIVE_SUBSCRIPTION_CHANGED,
  clearClientActiveSubscriptionId,
  getClientActiveSubscriptionId,
  resolveClientActiveSubscriptionId,
  setClientActiveSubscriptionId,
  type ClientSubscriptionOption,
} from "@/lib/client-active-subscription"
import {
  fetchClientSubscriptionOptions,
  prefetchClientSubscriptionOptions,
} from "@/lib/client-subscription-cache"
import { subscriptionOptionsFromProfileIds } from "@/lib/client-subscription-options"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"

/**
 * Client users with multiple subscriptions: exposes subscription list and active
 * selection. Profile ids render immediately; names enrich in the background.
 */
export function useClientActiveSubscription() {
  const { isClientUser, isLoading: profileLoading, profile } = useCurrentUserProfile()
  const [subscriptions, setSubscriptions] = useState<ClientSubscriptionOption[]>(() =>
    subscriptionOptionsFromProfileIds(profile?.subscriptionIds),
  )
  const [isEnriching, setIsEnriching] = useState(false)
  const [activeSubscriptionId, setActiveSubscriptionIdState] = useState<number | null>(() =>
    getClientActiveSubscriptionId(),
  )
  const enrichingRef = useRef(false)

  const enrichSubscriptions = useCallback(async (profileIds?: number[]) => {
    if (!isClientUser || enrichingRef.current) return
    enrichingRef.current = true
    setIsEnriching(true)
    try {
      const list = await fetchClientSubscriptionOptions(profileIds)
      const merged = subscriptionOptionsFromProfileIds(profileIds, list)
      setSubscriptions(merged)
      if (merged.length === 1) {
        setActiveSubscriptionIdState(merged[0].id)
        if (getClientActiveSubscriptionId() !== merged[0].id) {
          setClientActiveSubscriptionId(merged[0].id)
        }
        return
      }
      const resolved = resolveClientActiveSubscriptionId(merged, getClientActiveSubscriptionId())
      setActiveSubscriptionIdState(resolved)
    } finally {
      setIsEnriching(false)
      enrichingRef.current = false
    }
  }, [isClientUser])

  useEffect(() => {
    if (!profileLoading && isClientUser && profile?.subscriptionIds?.length) {
      setSubscriptions((prev) => subscriptionOptionsFromProfileIds(profile.subscriptionIds, prev))
    }
  }, [isClientUser, profile?.subscriptionIds, profileLoading])

  useEffect(() => {
    if (profileLoading) return
    if (!isClientUser) {
      setSubscriptions([])
      setActiveSubscriptionIdState(null)
      clearClientActiveSubscriptionId()
      return
    }
    prefetchClientSubscriptionOptions(profile?.subscriptionIds)
    void enrichSubscriptions(profile?.subscriptionIds)
  }, [enrichSubscriptions, isClientUser, profile?.subscriptionIds, profileLoading])

  useEffect(() => {
    const onChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ subscriptionId?: number | null }>).detail
      const next = detail?.subscriptionId ?? getClientActiveSubscriptionId()
      setActiveSubscriptionIdState(next)
    }
    window.addEventListener(CLIENT_ACTIVE_SUBSCRIPTION_CHANGED, onChanged)
    return () => window.removeEventListener(CLIENT_ACTIVE_SUBSCRIPTION_CHANGED, onChanged)
  }, [])

  const setActiveSubscription = useCallback((subscriptionId: number) => {
    setClientActiveSubscriptionId(subscriptionId)
    setActiveSubscriptionIdState(subscriptionId)
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("cybercube-auth-sync"))
    }
  }, [])

  const activeSubscription = useMemo(
    () => subscriptions.find((s) => s.id === activeSubscriptionId) ?? null,
    [subscriptions, activeSubscriptionId],
  )

  const hasMultipleSubscriptions = subscriptions.length > 1
  const needsSelection = hasMultipleSubscriptions && !activeSubscriptionId
  const hasSubscriptionContext = subscriptions.length > 0
  const isLoading = !hasSubscriptionContext && profileLoading

  return {
    subscriptions,
    activeSubscriptionId,
    activeSubscription,
    setActiveSubscription,
    hasMultipleSubscriptions,
    needsSelection,
    isLoading,
    isEnriching,
    isClientUser,
    refetch: enrichSubscriptions,
  }
}
