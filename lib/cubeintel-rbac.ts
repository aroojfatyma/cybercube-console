/** CubeIntel modules restricted to internal editorial staff (not client users). */
export const CUBEINTEL_EDITORIAL_MODULE_KEYS = [
  "adversary_claims",
  "news_intelligence",
] as const

export type CubeIntelEditorialModuleKey = (typeof CUBEINTEL_EDITORIAL_MODULE_KEYS)[number]

export function isCubeIntelEditorialModule(moduleKey: string): boolean {
  return (CUBEINTEL_EDITORIAL_MODULE_KEYS as readonly string[]).includes(moduleKey)
}

/** CubeIntel editorial / curation permissions (maps to internal RBAC keys). */

export function internalCanManageAdversaryClaims(internalPermissions: Set<string>) {
  return internalPermissions.has("create_edit_incidents")
}

export function internalCanSyncNews(internalPermissions: Set<string>) {
  return internalPermissions.has("create_edit_incidents")
}

export function internalCanViewCubeIntelEditorial(internalPermissions: Set<string>) {
  return (
    internalPermissions.has("view_incidents_findings") ||
    internalPermissions.has("access_all_products")
  )
}

export function internalCanManageCubeIntelIntegrations(internalPermissions: Set<string>) {
  return internalPermissions.has("configure_integrations")
}

export function internalCanAccessCubeIntelModule(
  internalPermissions: Set<string>,
  moduleKey: string,
) {
  if (internalPermissions.has("access_all_products")) return true
  if (!internalPermissions.has("view_incidents_findings")) return false
  if (isCubeIntelEditorialModule(moduleKey)) {
    return internalCanViewCubeIntelEditorial(internalPermissions)
  }
  return true
}

/** Clients never access editorial modules; integrations/API keys use manage_integrations_keys. */
export function clientCanAccessCubeIntelModule(
  clientPermissions: Set<string>,
  moduleKey: string,
) {
  if (isCubeIntelEditorialModule(moduleKey)) return false
  return (
    clientPermissions.has("access_all_products_subscription") ||
    clientPermissions.has("access_specific_modules")
  )
}
