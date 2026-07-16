"use client"

import { useEffect, useMemo, useState, useSyncExternalStore } from "react"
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

type SharedModuleAccessState = {
  cacheKey: string
  raw: ModuleAccessResponse | null
  loading: boolean
  error: Error | null
  hasResolvedOnce: boolean
}

const listeners = new Set<() => void>()

let shared: SharedModuleAccessState = {
  cacheKey: "",
  raw: null,
  loading: false,
  error: null,
  hasResolvedOnce: false,
}

let inFlightKey: string | null = null

function emit() {
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot() {
  return shared
}

function buildCacheKey(isClientUser: boolean, activeSubscriptionId: number | null): string {
  if (isClientUser && activeSubscriptionId != null && activeSubscriptionId >= 1) {
    return `client:${activeSubscriptionId}`
  }
  return isClientUser ? "client:default" : "internal"
}

function buildEndpoint(isClientUser: boolean, activeSubscriptionId: number | null): string {
  return isClientUser && activeSubscriptionId != null && activeSubscriptionId >= 1
    ? `/auth/me/module-access?subscriptionId=${activeSubscriptionId}`
    : "/auth/me/module-access"
}

function resetSharedForAuth() {
  shared = {
    cacheKey: "",
    raw: null,
    loading: false,
    error: null,
    hasResolvedOnce: false,
  }
  inFlightKey = null
  emit()
}

async function loadModuleAccess(
  cacheKey: string,
  endpoint: string,
  options: { background: boolean },
) {
  if (inFlightKey === cacheKey) return
  inFlightKey = cacheKey

  if (!options.background) {
    shared = { ...shared, cacheKey, loading: true, error: null }
  } else {
    shared = { ...shared, cacheKey, loading: true }
  }
  emit()

  try {
    const res = await apiClient.get<ModuleAccessResponse>(endpoint, undefined, true)
    if (inFlightKey !== cacheKey) return

    if (res.error) {
      shared = {
        ...shared,
        cacheKey,
        error: new Error(res.error),
        raw: shared.raw ?? { allowedModules: [] },
        loading: false,
        hasResolvedOnce: true,
      }
      return
    }

    const body = (res as { data?: ModuleAccessResponse }).data
    if (!body || typeof body !== "object") {
      shared = {
        ...shared,
        cacheKey,
        raw: shared.raw ?? { allowedModules: [] },
        loading: false,
        hasResolvedOnce: true,
      }
      return
    }

    shared = {
      cacheKey,
      raw: { allowedModules: (body as ModuleAccessResponse).allowedModules ?? null },
      loading: false,
      error: null,
      hasResolvedOnce: true,
    }
  } catch (e) {
    if (inFlightKey !== cacheKey) return
    shared = {
      ...shared,
      cacheKey,
      error: e instanceof Error ? e : new Error(String(e)),
      raw: shared.raw ?? { allowedModules: [] },
      loading: false,
      hasResolvedOnce: true,
    }
  } finally {
    if (inFlightKey === cacheKey) {
      inFlightKey = null
    }
    emit()
  }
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
  /** True once module access has been resolved at least once for the current cache key. */
  hasResolvedAccess: boolean
} {
  const { isAuthenticated } = useAuth()
  const {
    isInternalUser,
    isClientUser,
    internalPermissions,
    isLoading: rbacLoading,
    profile,
  } = useActorRbac()
  const sharedState = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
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
      resetSharedForAuth()
      return
    }

    if (rbacLoading || multiSubClientWaitingForActive) {
      shared = { ...shared, loading: true }
      emit()
      return
    }

    const cacheKey = buildCacheKey(isClientUser, activeSubscriptionId)
    const endpoint = buildEndpoint(isClientUser, activeSubscriptionId)
    const subscriptionChanged = shared.cacheKey !== "" && shared.cacheKey !== cacheKey
    const hasCachedDataForKey = shared.cacheKey === cacheKey && shared.hasResolvedOnce

    if (subscriptionChanged) {
      shared = {
        cacheKey,
        raw: null,
        loading: true,
        error: null,
        hasResolvedOnce: false,
      }
      emit()
      void loadModuleAccess(cacheKey, endpoint, { background: false })
      return
    }

    if (shared.cacheKey !== cacheKey) {
      shared = { ...shared, cacheKey, loading: !hasCachedDataForKey }
      emit()
    }

    if (hasCachedDataForKey) {
      // Stale-while-revalidate: keep sidebar stable while refreshing in the background.
      void loadModuleAccess(cacheKey, endpoint, { background: true })
      return
    }

    void loadModuleAccess(cacheKey, endpoint, { background: false })
  }, [
    isAuthenticated,
    isClientUser,
    activeSubscriptionId,
    rbacLoading,
    multiSubClientWaitingForActive,
  ])

  const accessPending =
    sharedState.loading || rbacLoading || multiSubClientWaitingForActive

  const allowedByProduct = useMemo((): AllowedByProduct | null => {
    if (isInternalUser && internalHasFullProductAccess(internalPermissions)) return null
    // While loading, do not fail closed to an empty map (that looks like Locked).
    if (accessPending && sharedState.raw == null) return null
    const list = sharedState.raw?.allowedModules
    if (list == null) {
      // Client users must never fail open when subscription modules are unknown after load.
      return isClientUser ? new Map<string, Set<string>>() : null
    }
    const map = new Map<string, Set<string>>()
    for (const { product, subModules } of list) {
      map.set(product, new Set(subModules ?? []))
    }
    return map
  }, [
    accessPending,
    internalPermissions,
    isClientUser,
    isInternalUser,
    sharedState.raw,
  ])

  return {
    allowedByProduct: allowedByProduct ?? null,
    isLoading: accessPending,
    error: sharedState.error,
    hasResolvedAccess: sharedState.hasResolvedOnce && sharedState.cacheKey === buildCacheKey(isClientUser, activeSubscriptionId),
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
