"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import {
  CLIENT_ACTIVE_SUBSCRIPTION_CHANGED,
  getClientActiveSubscriptionId,
  resolveClientActiveSubscriptionId,
  setClientActiveSubscriptionId,
  type ClientSubscriptionOption,
} from "@/lib/client-active-subscription"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"

type RawSubscription = {
  id?: number | string
  name?: string
  subscriptionName?: string
  status?: string
}

function mapSubscriptionRow(sub: RawSubscription): ClientSubscriptionOption | null {
  const idRaw = sub.id
  const id = typeof idRaw === "number" ? idRaw : Number(idRaw)
  if (!Number.isInteger(id) || id < 1) return null
  return {
    id,
    name: sub.subscriptionName || sub.name || `Subscription #${id}`,
    status: sub.status,
  }
}

/**
 * Client users with multiple subscriptions: loads `/auth/me/subscriptions`,
 * persists the active subscription, and exposes a switcher-friendly API.
 */
export function useClientActiveSubscription() {
  const { isClientUser, isLoading: profileLoading, profile } = useCurrentUserProfile()
  const [subscriptions, setSubscriptions] = useState<ClientSubscriptionOption[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [activeSubscriptionId, setActiveSubscriptionIdState] = useState<number | null>(() =>
    getClientActiveSubscriptionId(),
  )
  const fetchingRef = useRef(false)

  const fetchSubscriptions = useCallback(async () => {
    if (!isClientUser || fetchingRef.current) return
    fetchingRef.current = true
    setIsLoading(true)
    try {
      const response = await apiClient.get<RawSubscription[]>("/auth/me/subscriptions")
      if (response.error) {
        setSubscriptions([])
        return
      }
      const rows = extractArrayData(response)
      const byId = new Map<number, ClientSubscriptionOption>()
      for (const row of rows) {
        const mapped = mapSubscriptionRow(row)
        if (mapped && !byId.has(mapped.id)) byId.set(mapped.id, mapped)
      }
      const list = Array.from(byId.values())
      setSubscriptions(list)
      if (list.length === 1) {
        setActiveSubscriptionIdState(list[0].id)
        if (getClientActiveSubscriptionId() !== list[0].id) {
          setClientActiveSubscriptionId(list[0].id)
        }
        return
      }
      const resolved = resolveClientActiveSubscriptionId(
        list,
        getClientActiveSubscriptionId() ?? profile?.subscriptionId ?? null,
      )
      setActiveSubscriptionIdState(resolved)
    } finally {
      setIsLoading(false)
      fetchingRef.current = false
    }
  }, [isClientUser, profile?.subscriptionId])

  useEffect(() => {
    if (profileLoading || !isClientUser) {
      if (!isClientUser) {
        setSubscriptions([])
        setActiveSubscriptionIdState(null)
      }
      return
    }
    void fetchSubscriptions()
  }, [fetchSubscriptions, isClientUser, profileLoading])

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

  return {
    subscriptions,
    activeSubscriptionId,
    activeSubscription,
    setActiveSubscription,
    hasMultipleSubscriptions,
    isLoading: profileLoading || isLoading,
    isClientUser,
    refetch: fetchSubscriptions,
  }
}
