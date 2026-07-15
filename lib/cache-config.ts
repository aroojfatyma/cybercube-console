/**
 * Cache Configuration
 * Defines cache durations and strategies for different types of data
 */

export enum CacheType {
  // Short-lived cache (1 minute) - frequently changing data
  SHORT = 'SHORT',
  // Medium cache (5 minutes) - moderately changing data
  MEDIUM = 'MEDIUM',
  // Long cache (15 minutes) - rarely changing data
  LONG = 'LONG',
  // Very long cache (1 hour) - static/semi-static data
  VERY_LONG = 'VERY_LONG',
  // No cache - always fetch fresh
  NO_CACHE = 'NO_CACHE',
}

export const CACHE_DURATIONS: Record<CacheType, number> = {
  [CacheType.SHORT]: 1 * 60 * 1000, // 1 minute
  [CacheType.MEDIUM]: 5 * 60 * 1000, // 5 minutes
  [CacheType.LONG]: 15 * 60 * 1000, // 15 minutes
  [CacheType.VERY_LONG]: 60 * 60 * 1000, // 1 hour
  [CacheType.NO_CACHE]: 0, // No caching
}

// Stale-while-revalidate: allow stale data for this duration while fetching fresh
export const STALE_DURATIONS: Record<CacheType, number> = {
  [CacheType.SHORT]: 30 * 1000, // 30 seconds
  [CacheType.MEDIUM]: 2 * 60 * 1000, // 2 minutes
  [CacheType.LONG]: 5 * 60 * 1000, // 5 minutes
  [CacheType.VERY_LONG]: 15 * 60 * 1000, // 15 minutes
  [CacheType.NO_CACHE]: 0,
}

// Map endpoints to cache types
export const ENDPOINT_CACHE_MAP: Record<string, CacheType> = {
  // Auth endpoints - no cache
  '/auth/login': CacheType.NO_CACHE,
  '/auth/logout': CacheType.NO_CACHE,
  '/auth/profile': CacheType.NO_CACHE,
  '/auth/totp': CacheType.NO_CACHE,
  
  // Organizations - user-scoped; must reflect per-user org bindings immediately
  '/organizations': CacheType.NO_CACHE,
  
  // Assets - medium cache (can change frequently)
  '/cs-domains': CacheType.MEDIUM,
  '/cs-hostnames': CacheType.MEDIUM,
  '/cs-ips': CacheType.MEDIUM,
  '/cs-open-ports': CacheType.MEDIUM,
  '/cs-certificates': CacheType.MEDIUM,
  '/cs-websites': CacheType.MEDIUM,
  '/cs-technologies': CacheType.MEDIUM,
  '/cs-dns-records': CacheType.MEDIUM,
  '/cs-card-bins': CacheType.MEDIUM,
  '/cs-executives': CacheType.MEDIUM,
  '/cs-social-media-profiles': CacheType.MEDIUM,
  
  // User data - list/detail must stay fresh after role/subscription membership edits
  '/users': CacheType.NO_CACHE,
  '/users/me': CacheType.NO_CACHE,
  '/users/list': CacheType.NO_CACHE,
  
  // Settings - very long cache (rarely changes)
  '/settings': CacheType.VERY_LONG,
  '/subscriptions': CacheType.LONG,

  // Notifications - must stay fresh after emits and inbox/rule mutations.
  // Client-side requests are routed through Next.js proxy endpoints.
  '/notifications': CacheType.NO_CACHE,
  '/api/proxy/notifications': CacheType.NO_CACHE,
  
  // Infostealer summary - short cache (changes when status changes)
  '/info-stealer/summary': CacheType.SHORT,
  // Card leak records/statuses are analyst workflow data and must refresh immediately after status changes.
  '/card-leaks': CacheType.NO_CACHE,
  '/api/proxy/card-leaks': CacheType.NO_CACHE,
  // Job status polling - must not cache so each poll gets fresh status and we can see "finished"
  '/api/proxy/info-stealer/populate/status': CacheType.NO_CACHE,
  '/api/proxy/breaches/sync/job': CacheType.NO_CACHE,
  '/social-media/sentiment-posts/scan-runs': CacheType.NO_CACHE,

  // TPRM (vendor risk) — changes on approve/reject/tier/update; Redux GET cache caused stale UI
  '/api/proxy/tprm/': CacheType.NO_CACHE,

  // CubeVISION collections must stay fresh after create/delete/selector changes.
  '/api/proxy/cubevision/collections': CacheType.NO_CACHE,

  // Tag Inventory must reflect create/edit/archive/delete immediately in UI.
  '/api/proxy/tag-inventory': CacheType.NO_CACHE,
  '/tag-inventory': CacheType.NO_CACHE,
}

/**
 * Get cache type for an endpoint
 */
export function getCacheTypeForEndpoint(endpoint: string): CacheType {
  // Webhook destinations are mutated from the integrations page; stale GET cache makes
  // newly created/deleted destinations disappear or reappear until a full reload.
  if (endpoint.includes('/webhook-destinations')) {
    return CacheType.NO_CACHE
  }

  // Domain discovery queries are created/updated from Identifiers; must not serve stale empty lists.
  if (endpoint.includes('/domain-discovery')) {
    return CacheType.NO_CACHE
  }

  // Subscription credit balances change on takedown / on-demand / rescans — never use Redux GET cache.
  if (endpoint.includes('/credits/balances')) {
    return CacheType.NO_CACHE
  }
  // Bound subscriptions for the session (hub credit pre-checks); must not stay stale after binding changes.
  if (endpoint.includes('/auth/me/subscriptions') || endpoint.includes('/me/subscriptions')) {
    return CacheType.NO_CACHE
  }
  // Profile drives RBAC nav gates — must never be shared across users (proxied as /api/proxy/auth/profile).
  if (endpoint.includes('/auth/profile')) {
    return CacheType.NO_CACHE
  }
  // Users list must reflect all subscription memberships immediately.
  if (endpoint.includes('/users/list')) {
    return CacheType.NO_CACHE
  }
  // Subscription module access drives product gates — never cache; empty [] locks the home page.
  if (endpoint.includes('/auth/me/module-access') || endpoint.includes('/me/module-access')) {
    return CacheType.NO_CACHE
  }
  // Single-user detail + bindings must reflect permission/role edits immediately.
  if (/\/users\/\d+(\/bindings)?$/.test(endpoint) || /\/api\/users\/\d+(\/bindings)?$/.test(endpoint)) {
    return CacheType.NO_CACHE
  }

  // Check exact match first
  if (ENDPOINT_CACHE_MAP[endpoint]) {
    return ENDPOINT_CACHE_MAP[endpoint]
  }
  
  // Check prefix matches
  for (const [prefix, cacheType] of Object.entries(ENDPOINT_CACHE_MAP)) {
    if (endpoint.startsWith(prefix)) {
      return cacheType
    }
  }
  
  // Default to medium cache
  return CacheType.MEDIUM
}

/**
 * Get cache duration for an endpoint
 */
export function getCacheDuration(endpoint: string): number {
  const cacheType = getCacheTypeForEndpoint(endpoint)
  return CACHE_DURATIONS[cacheType]
}

/**
 * Get stale duration for an endpoint
 */
export function getStaleDuration(endpoint: string): number {
  const cacheType = getCacheTypeForEndpoint(endpoint)
  return STALE_DURATIONS[cacheType]
}

