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
  "CubeSight.Issues.Re-scan issues": ["manage_easm_initial_scan"],
  "CubeSight.Remediation.View workflows": ["view_incidents_findings"],
  "CubeSight.Remediation.Create workflow": ["create_edit_incidents"],
  "CubeSight.Remediation.Assign workflow": ["create_edit_incidents"],
  "CubeSight.Remediation.Edit workflow": ["create_edit_incidents"],
  "CubeSight.Remediation.Update workflow status": ["change_incident_status"],
  "CubeSight.DNS Monitoring.Manage monitors": ["create_edit_incidents"],
  "CubeSight.Uptime Monitoring.Manage monitors": ["create_edit_incidents"],
  "CubeIntel.Adversary Claims.Manage claims": ["create_edit_incidents"],
  "CubeIntel.News.Sync news": ["create_edit_incidents"],
  "CubeIntel.Integrations.Manage integrations": ["configure_integrations"],
  "CubeVision.Collections.Manage collections": ["configure_product_module_access", "access_all_products"],
  "CubeVision.Brand Protection.Change incident status": ["change_incident_status"],
  "Vendor Risk.Vendor Risk.View companies": ["view_incidents_findings"],
  "Vendor Risk.Vendor Risk.Approve vendor requests": ["approve_tprm_vendor_requests"],
  "Vendor Risk.Vendor Risk.Add company / vendor": ["approve_tprm_vendor_requests"],
  "Vendor Risk.Vendor Risk.Rescan vendor": ["approve_tprm_vendor_requests"],
  "CubeX.Threats Hub.View incidents": ["view_incidents_findings"],
  "CubeX.Threats Hub.Request takedown": ["change_incident_status"],
  "CubeX.Threats Hub.Mark incident as closed": ["change_incident_status"],
  "CubeX.Threats Hub.Change incident status": ["change_incident_status"],
  "CubeX.Threats Hub.Change severity": ["change_incident_severity", "change_incident_status"],
  "CubeX.Threats Hub.Edit incident details": ["create_edit_incidents"],
  "CubeX.Threats Hub.Action button": ["create_edit_incidents"],
  "CubeX.Threats Hub.Delete incident": ["delete_incidents"],
  "CubeX.Threats Hub.Bulk tag": ["manage_incident_tags"],
  "CubeX.Threats Hub.Change detection source": ["create_edit_incidents"],
  "CubeX.Threats Hub.Upload attachment": ["create_edit_incidents"],
  "CubeX.Threats Hub.Upload screenshot": ["create_edit_incidents"],
  "CubeX.Threats Hub.Capture screenshot": ["create_edit_incidents"],
  "CubeX.Threats Hub.Takedown monitor": ["process_takedown_requests"],
  "CubeX.Threats Hub.Bulk search": ["view_incidents_findings"],
  "CubeX.Threats Hub.View submitted threats": ["view_incidents_findings"],
  "CubeX.Threats Hub.Approve or reject submitted threats": ["approve_reject_submitted_threats"],
  "CubeX.Threats Hub.Comment on incidents": ["comment_on_incidents"],
  "CubeX.Sentiment Analysis.Manage sentiment": ["add_approve_identifiers", "create_edit_incidents"],
  "CubeX.Workspace.View findings": ["view_incidents_findings"],
  "CubeX.Workspace.Filter/search findings": ["view_incidents_findings"],
  "CubeX.Workspace.Add finding": ["add_findings_manually"],
  "CubeX.Workspace.Edit finding": ["approve_reject_workspace_findings", "create_edit_incidents"],
  "CubeX.Workspace.Change status/severity": ["change_incident_status", "change_incident_severity"],
  "CubeX.Workspace.Delete finding": ["delete_incidents"],
  "CubeX.Leaks.View leaks": ["view_incidents_findings"],
  "CubeX.Leaks.View leak details": ["view_incidents_findings"],
  "CubeX.Leaks.Filter/search leaks": ["view_incidents_findings"],
  "CubeX.Leaks.Change leak status": ["change_leak_status"],
  "CubeX.Leaks.Refresh / re-scan leaks": ["change_leak_status"],
  "CubeX.On-Demand Analysis.View analysis": ["view_incidents_findings"],
  "CubeX.On-Demand Analysis.Request new analysis": ["request_on_demand_analysis"],
  "CubeX.On-Demand Analysis.Edit analysis": ["respond_on_demand_analysis", "create_edit_incidents"],
  "CubeX.On-Demand Analysis.Change status": ["respond_on_demand_analysis", "change_incident_status"],
  "CubeX.On-Demand Analysis.Delete analysis": ["create_edit_incidents"],
  "CubeX.Identifiers.View identifiers": ["view_incidents_findings"],
  "CubeX.Identifiers.Add identifier": ["add_approve_identifiers"],
  "CubeX.Identifiers.Approve identifier": ["add_approve_identifiers"],
  "CubeX.Identifiers.Edit identifier": ["add_approve_identifiers"],
  "CubeX.Identifiers.Change status": ["add_approve_identifiers"],
  "CubeX.Identifiers.Change Configuration/frequency": ["add_approve_identifiers"],
  "CubeX.Identifiers.Adding VVIP": ["add_approve_identifiers"],
  "CubeX.Identifiers.Delete identifier": ["add_approve_identifiers"],
}

const CLIENT_PLATFORM_ACCESS = ["access_all_products_subscription", "access_specific_modules"] as const

const INTERNAL_VIEW_FALLBACK = ["view_incidents_findings", "access_all_products"] as const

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
  "CubeSight.Uptime Monitoring.Manage monitors": ["access_specific_modules"],
  "CubeSight.Issues.Create issue": [],
  "CubeSight.Issues.Edit issue": [],
  "CubeSight.Issues.Change severity/status": [],
  "CubeIntel.Integrations.Manage integrations": ["manage_integrations_keys"],
  "Vendor Risk.Vendor Risk.View companies": [
    "access_all_products_subscription",
    "access_specific_modules",
    "request_add_vendors_tprm",
  ],
  "Vendor Risk.Vendor Risk.Approve vendor requests": [],
  "Vendor Risk.Vendor Risk.Add company / vendor": ["request_add_vendors_tprm"],
  "Vendor Risk.Vendor Risk.Rescan vendor": [],
  "CubeX.Threats Hub.View incidents": [...CLIENT_PLATFORM_ACCESS],
  "CubeX.Threats Hub.Request takedown": ["request_takedowns"],
  "CubeX.Threats Hub.Submit threat manually": ["submit_threats_manually"],
  "CubeX.Threats Hub.Bulk search": ["access_specific_modules"],
  "CubeX.Threats Hub.View submitted threats": [...CLIENT_PLATFORM_ACCESS],
  "CubeX.Threats Hub.Approve or reject submitted threats": [],
  "CubeX.Threats Hub.Mark incident as closed": ["comment_on_incidents"],
  "CubeX.Threats Hub.Comment on incidents": ["comment_on_incidents"],
  "CubeX.Threats Hub.Change incident status": [],
  "CubeX.Threats Hub.Change severity": [],
  "CubeX.Threats Hub.Edit incident details": [],
  "CubeX.Threats Hub.Delete incident": [],
  "CubeX.Workspace.View findings": [...CLIENT_PLATFORM_ACCESS],
  "CubeX.Workspace.Filter/search findings": [...CLIENT_PLATFORM_ACCESS],
  "CubeX.Leaks.View leaks": [...CLIENT_PLATFORM_ACCESS],
  "CubeX.Leaks.View leak details": [...CLIENT_PLATFORM_ACCESS],
  "CubeX.Leaks.Filter/search leaks": [...CLIENT_PLATFORM_ACCESS],
  "CubeX.Leaks.Change leak status": ["change_leak_statuses"],
  "CubeX.On-Demand Analysis.View analysis": [...CLIENT_PLATFORM_ACCESS],
  "CubeX.On-Demand Analysis.Request new analysis": ["request_on_demand_analysis"],
  "CubeX.Identifiers.View identifiers": [...CLIENT_PLATFORM_ACCESS],
  "CubeX.Identifiers.Add identifier": ["request_add_keywords_identifiers"],
  "CubeX.Identifiers.Adding VVIP": ["request_add_keywords_identifiers"],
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
  return (
    platform === "EASM" ||
    platform === "DRP" ||
    platform === "CUBEINTEL" ||
    platform === "CUBEVISION"
  )
}

function internalHasViewFallback(internalPermissions: Set<string>) {
  return INTERNAL_VIEW_FALLBACK.some((k) => internalPermissions.has(k))
}

export function clientCanAccessPlatform(clientPermissions: Set<string>) {
  return (
    clientHasFullProductAccess(clientPermissions) ||
    clientPermissions.has("access_specific_modules") ||
    clientPermissions.has("request_add_vendors_tprm")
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
  if (keys !== undefined) {
    if (keys.length === 0) return false
    return keys.some((k) => internalPermissions.has(k))
  }
  return internalHasViewFallback(internalPermissions)
}

function clientHasPlatformAccess(clientPermissions: Set<string>) {
  return CLIENT_PLATFORM_ACCESS.some((k) => clientPermissions.has(k))
}

export function isClientPlatformActionAllowed(
  clientPermissions: Set<string>,
  platform: string,
  module: string,
  action: string,
) {
  if (!isClientAllowed(platform, module, action)) return false
  const mapped = CLIENT_ACTION_KEYS[actionKey(platform, module, action)]
  if (mapped === undefined) {
    return clientHasPlatformAccess(clientPermissions)
  }
  if (mapped.length === 0) return false
  return mapped.some((k) => clientPermissions.has(k))
}
