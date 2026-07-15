"use client"

import { useState, useEffect, useMemo } from "react"
import { apiClient } from "@/lib/api-client"
import { useAuth } from "@/contexts/auth-context"
import { useActorRbac } from "@/hooks/use-actor-rbac"
import { internalHasFullProductAccess } from "@/lib/platform-rbac"
import {
  CLIENT_ACTIVE_SUBSCRIPTION_CHANGED,
  getClientActiveSubscriptionId,
} from "@/lib/client-active-subscription"

export type AllowedByProduct = Map<string, Set<string>>

/**
 * Response from GET /auth/me/module-access.
 * allowedModules is null when user has no subscription binding (no restriction; show all).
 */
interface ModuleAccessResponse {
  allowedModules: { product: string; subModules: string[] }[] | null
}

/**
 * Returns the current user's subscription-based module access for sidebar visibility.
 * - Internal users with access_all_products: no module restriction.
 * - Client users always use subscription module access from the API (including client admins with
 *   access_all_products_subscription — that permission means all products *within* the subscription).
 * - When allowedByProduct is null: user has no subscription binding or is an internal super-admin → show all.
 * - When allowedByProduct is a Map: only show items whose (product, moduleKey) is in the map.
 */
export function useSubscriptionModuleAccess(): {
  allowedByProduct: AllowedByProduct | null
  isLoading: boolean
  error: Error | null
} {
  const { isAuthenticated } = useAuth()
  const {
    profile,
    isInternalUser,
    isClientUser,
    internalPermissions,
    isLoading: rbacLoading,
  } = useActorRbac()
  const [raw, setRaw] = useState<ModuleAccessResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<Error | null>(null)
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

  const subscriptionIds = profile?.subscriptionIds
  const multiSubClientWaitingForActive =
    isClientUser &&
    Array.isArray(subscriptionIds) &&
    subscriptionIds.length > 1 &&
    activeSubscriptionId == null

  useEffect(() => {
    if (!isAuthenticated) {
      setRaw(null)
      setLoading(false)
      setErr(null)
      return
    }
    // Wait for profile/RBAC so we don't fetch the wrong scope, then briefly lock products.
    if (rbacLoading || multiSubClientWaitingForActive) {
      setLoading(true)
      return
    }

    let cancelled = false
    // Drop prior subscription's modules so we never flash the wrong product access.
    setRaw(null)
    setLoading(true)
    setErr(null)
    const endpoint =
      isClientUser && activeSubscriptionId != null && activeSubscriptionId >= 1
        ? `/auth/me/module-access?subscriptionId=${activeSubscriptionId}`
        : "/auth/me/module-access"
    apiClient
      .get<ModuleAccessResponse>(endpoint, undefined, true)
      .then((res) => {
        if (cancelled) return
        if (res.error) {
          setErr(new Error(res.error))
          // Keep previous access on error so the home page doesn't flash Locked.
          setRaw((prev) => prev ?? { allowedModules: [] })
          return
        }
        const body = (res as { data?: ModuleAccessResponse }).data
        if (!body || typeof body !== "object") {
          // Keep previous access on malformed responses.
          setRaw((prev) => prev ?? { allowedModules: [] })
          return
        }
        setRaw({ allowedModules: (body as ModuleAccessResponse).allowedModules ?? null })
      })
      .catch((e) => {
        if (!cancelled) {
          setErr(e instanceof Error ? e : new Error(String(e)))
          setRaw((prev) => prev ?? { allowedModules: [] })
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [
    isAuthenticated,
    isClientUser,
    activeSubscriptionId,
    rbacLoading,
    multiSubClientWaitingForActive,
  ])

  const accessPending = loading || rbacLoading || multiSubClientWaitingForActive

  const allowedByProduct = useMemo((): AllowedByProduct | null => {
    if (isInternalUser && internalHasFullProductAccess(internalPermissions)) return null
    // While loading, do not fail closed to an empty map (that looks like Locked).
    if (accessPending && raw == null) return null
    const list = raw?.allowedModules
    if (list == null) {
      // Client users must never fail open when subscription modules are unknown after load.
      return isClientUser ? new Map<string, Set<string>>() : null
    }
    const map = new Map<string, Set<string>>()
    for (const { product, subModules } of list) {
      map.set(product, new Set(subModules ?? []))
    }
    return map
  }, [accessPending, internalPermissions, isClientUser, isInternalUser, raw])

  return {
    allowedByProduct: allowedByProduct ?? null,
    isLoading: accessPending,
    error: err,
  }
}

/**
 * Helper: should the sidebar item be visible for the given product and moduleKey?
 * When allowedByProduct is null (no subscription), show all. Otherwise show only if allowed.
 */
export function isModuleAllowed(
  allowedByProduct: AllowedByProduct | null,
  product: "EASM" | "DRP" | "CUBEINTEL" | "CUBEVISION",
  moduleKey: string
): boolean {
  if (allowedByProduct == null) return true
  const set = allowedByProduct.get(product)
  if (!set) return false
  return set.has(moduleKey)
}

/** Platform key for route protection: CubeSight = EASM, CubeX = DRP, CubeIntel = CUBEINTEL, CubeVISION = CUBEVISION */
export type PlatformKey = "EASM" | "DRP" | "CUBEINTEL" | "CUBEVISION"

/**
 * Returns whether the user has access to the given platform (product).
 * When allowedByProduct is null (no subscription binding), treat as has access. Otherwise require the product key to be present.
 */
export function hasPlatformAccess(
  allowedByProduct: AllowedByProduct | null,
  platform: PlatformKey
): boolean {
  if (allowedByProduct == null) return true
  const set = allowedByProduct.get(platform)
  if (!set) return false
  return set.size > 0
}
