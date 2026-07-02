/** Internal write helpers for CubeIntel curation APIs (not client RBAC matrix permissions). */

export function internalCanManageAdversaryClaims(internalPermissions: Set<string>) {
  return internalPermissions.has("create_edit_incidents")
}

export function internalCanSyncNews(internalPermissions: Set<string>) {
  return internalPermissions.has("create_edit_incidents")
}

export function internalCanManageCubeIntelIntegrations(internalPermissions: Set<string>) {
  return internalPermissions.has("configure_integrations")
}

export function internalCanAccessCubeIntelModule(internalPermissions: Set<string>) {
  if (internalPermissions.has("access_all_products")) return true
  return internalPermissions.has("view_incidents_findings")
}

export function clientCanAccessCubeIntelModule(clientPermissions: Set<string>) {
  return (
    clientPermissions.has("access_all_products_subscription") ||
    clientPermissions.has("access_specific_modules")
  )
}
