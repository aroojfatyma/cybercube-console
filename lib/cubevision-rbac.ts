/** CubeVision internal management permissions. */

export function internalCanManageCollections(internalPermissions: Set<string>) {
  return (
    internalPermissions.has("configure_product_module_access") ||
    internalPermissions.has("access_all_products")
  )
}

export function internalCanChangeBrandIncidentStatus(internalPermissions: Set<string>) {
  return internalPermissions.has("change_incident_status")
}
