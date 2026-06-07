import { isClientAllowed } from "@/lib/permissions"
import type { PlatformKey } from "@/hooks/use-subscription-module-access"

/** Resolve internal RBAC keys for a legacy platform action (CubeSight / Vendor Risk only). */
const INTERNAL_ACTION_KEYS: Record<string, string[]> = {
  "CubeSight.Assets.View assets": ["view_incidents_findings"],
  "CubeSight.Assets.Add asset": ["approve_client_assets_domains"],
  "CubeSight.Assets.Request asset addition": [],
  "CubeSight.Assets.Remove asset": ["approve_client_assets_domains"],
  "CubeSight.Assets.Request asset removal": [],
  "CubeSight.Assets.Edit asset": ["approve_client_assets_domains"],
  "CubeSight.Issues.View issues": ["view_incidents_findings"],
  "CubeSight.Issues.Create issue": ["create_edit_incidents"],
  "CubeSight.Issues.Edit issue": ["create_edit_incidents"],
  "CubeSight.Issues.Change severity/status": ["create_edit_incidents"],
  "CubeSight.Issues.Re-scan issues": ["manage_easm_initial_scan", "request_rescan"],
  "CubeSight.Remediation.View workflows": ["view_incidents_findings"],
  "CubeSight.Remediation.Create workflow": ["create_edit_incidents"],
  "CubeSight.Remediation.Assign workflow": ["create_edit_incidents"],
  "CubeSight.Remediation.Edit workflow": ["create_edit_incidents"],
  "CubeSight.Remediation.Update workflow status": ["change_incident_status"],
  "CubeSight.DNS Monitoring.Manage monitors": ["create_edit_incidents"],
  "CubeIntel.Adversary Claims.Manage claims": ["create_edit_incidents"],
  "CubeIntel.News.Sync news": ["create_edit_incidents"],
  "CubeIntel.Integrations.Manage integrations": ["configure_integrations"],
  "CubeVision.Collections.Manage collections": ["configure_product_module_access", "access_all_products"],
  "CubeVision.Brand Protection.Change incident status": ["change_incident_status"],
  "Vendor Risk.Vendor Risk.View companies": ["view_incidents_findings"],
  "Vendor Risk.Vendor Risk.Approve vendor requests": ["approve_tprm_vendor_requests"],
  "Vendor Risk.Vendor Risk.Add company / vendor": ["approve_tprm_vendor_requests"],
  "Vendor Risk.Vendor Risk.Rescan vendor": ["approve_tprm_vendor_requests"],
}

const CLIENT_ACTION_KEYS: Record<string, string[]> = {
  "CubeSight.Assets.View assets": ["access_specific_modules"],
  "CubeSight.Assets.Request asset addition": ["add_manage_assets_domains"],
  "CubeSight.Assets.Request asset removal": ["add_manage_assets_domains"],
  "CubeSight.Issues.View issues": ["access_specific_modules"],
  "CubeSight.Issues.Re-scan issues": ["request_rescan"],
  "CubeSight.Remediation.View workflows": ["access_specific_modules"],
  "CubeSight.Remediation.Create workflow": ["access_specific_modules"],
  "CubeSight.Remediation.Assign workflow": ["access_specific_modules"],
  "CubeSight.Remediation.Edit workflow": ["access_specific_modules"],
  "CubeSight.Remediation.Update workflow status": ["access_specific_modules"],
  "CubeSight.DNS Monitoring.Manage monitors": ["access_specific_modules"],
  "CubeSight.Issues.Create issue": ["access_specific_modules"],
  "CubeSight.Issues.Edit issue": ["access_specific_modules"],
  "CubeSight.Issues.Change severity/status": ["access_specific_modules"],
  "CubeIntel.Integrations.Manage integrations": ["manage_integrations_keys"],
  "Vendor Risk.Vendor Risk.View companies": ["access_specific_modules"],
  "Vendor Risk.Vendor Risk.Approve vendor requests": [],
  "Vendor Risk.Vendor Risk.Add company / vendor": ["request_add_vendors_tprm"],
}

const actionKey = (platform: string, module: string, action: string) =>
  `${platform}.${module}.${action}`

/** EASM module nav → optional extra internal permission beyond view. */
const EASM_MODULE_INTERNAL_KEYS: Record<string, string[]> = {
  assets: ["approve_client_assets_domains", "view_incidents_findings"],
  vendor_risk: ["approve_tprm_vendor_requests", "view_incidents_findings"],
  issues: ["view_incidents_findings"],
  remediation: ["view_incidents_findings", "create_edit_incidents"],
}

export function internalHasFullProductAccess(internalPermissions: Set<string>) {
  return internalPermissions.has("access_all_products")
}

export function clientHasFullProductAccess(clientPermissions: Set<string>) {
  return clientPermissions.has("access_all_products_subscription")
}

export function internalCanAccessPlatform(internalPermissions: Set<string>, platform: PlatformKey) {
  if (internalHasFullProductAccess(internalPermissions)) return true
  if (!internalPermissions.has("view_incidents_findings")) return false
  return platform === "EASM" || platform === "CUBEINTEL" || platform === "CUBEVISION"
}

export function clientCanAccessPlatform(clientPermissions: Set<string>) {
  return (
    clientHasFullProductAccess(clientPermissions) || clientPermissions.has("access_specific_modules")
  )
}

export function internalCanAccessEasmModule(internalPermissions: Set<string>, moduleKey: string) {
  if (internalHasFullProductAccess(internalPermissions)) return true
  if (!internalPermissions.has("view_incidents_findings")) return false
  const keys = EASM_MODULE_INTERNAL_KEYS[moduleKey]
  if (!keys?.length) return true
  return keys.some((k) => internalPermissions.has(k))
}

export function isInternalPlatformActionAllowed(
  internalPermissions: Set<string>,
  platform: string,
  module: string,
  action: string,
) {
  const keys = INTERNAL_ACTION_KEYS[actionKey(platform, module, action)]
  if (keys) {
    if (keys.length === 0) return false
    return keys.some((k) => internalPermissions.has(k))
  }
  if (platform === "CubeX") return true
  if (platform === "CubeIntel" || platform === "CubeVision") {
    return (
      internalPermissions.has("view_incidents_findings") ||
      internalHasFullProductAccess(internalPermissions)
    )
  }
  return internalPermissions.has("view_incidents_findings") || internalHasFullProductAccess(internalPermissions)
}

export function isClientPlatformActionAllowed(
  clientPermissions: Set<string>,
  platform: string,
  module: string,
  action: string,
) {
  if (!isClientAllowed(platform, module, action)) return false
  const keys = CLIENT_ACTION_KEYS[actionKey(platform, module, action)]
  if (!keys?.length) return true
  return keys.some((k) => clientPermissions.has(k))
}
