"use client"

import { useMemo } from "react"
import { useActorRbac } from "@/hooks/use-actor-rbac"

function hasAny(set: Set<string>, keys: string[]) {
  return keys.some((k) => set.has(k))
}

/**
 * Global Settings nav + action gates from GET /auth/profile permissions.
 */
export function useSettingsRbac() {
  const {
    isLoading,
    isInternalUser,
    isClientUser,
    internalPermissions,
    clientPermissions,
  } = useActorRbac()

  return useMemo(() => {
    const internal = (key: string) => isInternalUser && internalPermissions.has(key)
    const client = (key: string) => isClientUser && clientPermissions.has(key)
    const internalAny = (...keys: string[]) => isInternalUser && hasAny(internalPermissions, keys)
    const clientAny = (...keys: string[]) => isClientUser && hasAny(clientPermissions, keys)

    return {
      isLoading,
      isInternalUser,
      isClientUser,

      // Sidebar / page access
      canSeeProfile: true,
      canSeeOrganizations:
        internalAny(
          "access_all_client_organizations",
          "manage_client_organizations",
          "create_organization",
        ) ||
        client("access_all_products_subscription") ||
        client("access_specific_modules"),
      canSeeSubscriptions: internal("view_subscriptions") || client("view_subscription_usage_credits"),
      canSeeUsers:
        internalAny(
          "view_all_users",
          "manage_client_users",
          "invite_users",
          "assign_modify_roles",
          "disable_deactivate_users",
          "delete_users",
        ) ||
        clientAny(
          "view_users_entities_subscription",
          "invite_users",
          "assign_modify_roles",
          "disable_deactivate_users",
          "configure_custom_view_only_access",
        ),
      canSeeNotifications: isInternalUser || client("turn_on_notifications"),
      canSeeTakedownMonitor: internal("process_takedown_requests"),
      canSeeTagInventory: internal("manage_tags_inventory"),
      canSeeIntegrations: internal("configure_integrations") || client("manage_integrations_keys"),
      canSeeAuditLogs: internal("view_audit_logs") || client("view_full_audit_log"),

      // Organizations
      canCreateOrganization: internal("create_organization"),
      canEditOrganization: internal("manage_client_organizations"),
      canDeleteOrganization: internal("delete_organization"),

      // Subscriptions
      canViewSubscriptions: internal("view_subscriptions") || client("view_subscription_usage_credits"),
      canCreateSubscription: internal("create_subscriptions"),
      canEditSubscription: internal("modify_subscriptions"),
      canDeleteSubscription: internal("delete_subscriptions"),

      // Users (actions — users page also uses useActorRbac directly)
      canViewUsers:
        internalAny("view_all_users", "manage_client_users") ||
        client("view_users_entities_subscription"),
      canInviteUsers: internal("invite_users") || client("invite_users"),
      canManageClientUsers: internal("manage_client_users"),
      canDisableUsers: internal("disable_deactivate_users") || client("disable_deactivate_users"),
      canAssignRoles: internal("assign_modify_roles") || client("assign_modify_roles"),
      canManageSuperAdminAccounts: internal("manage_super_admin_accounts"),
      canConfigureClientPermissions:
        internal("manage_client_users") || client("configure_custom_view_only_access"),
      canManageEasmInitialScan: internal("manage_easm_initial_scan"),
      canModifyPreAuth: internal("modify_pre_auth") || client("adjust_pre_auth_rules"),
    }
  }, [clientPermissions, internalPermissions, isClientUser, isInternalUser, isLoading])
}
