/** CubeIntel editorial / curation permissions (maps to internal RBAC keys). */

export function internalCanManageAdversaryClaims(internalPermissions: Set<string>) {
  return internalPermissions.has("create_edit_incidents")
}

export function internalCanSyncNews(internalPermissions: Set<string>) {
  return internalPermissions.has("create_edit_incidents")
}

export function internalCanManageCubeIntelIntegrations(internalPermissions: Set<string>) {
  return internalPermissions.has("configure_integrations")
}
