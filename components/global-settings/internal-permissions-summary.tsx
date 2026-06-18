"use client"

import {
  displayRoleToRbacKey,
  summarizePermissionStats,
  type InternalPermissionOverrides,
} from "@/lib/internal-rbac-matrix"

export type InternalPermissionsSummaryProps = {
  displayRole: string
  overrides: InternalPermissionOverrides
  variant?: "inline" | "card"
  className?: string
}

export function InternalPermissionsSummary({
  displayRole,
  overrides,
  variant = "inline",
  className,
}: InternalPermissionsSummaryProps) {
  const roleKey = displayRoleToRbacKey(displayRole)
  const stats = summarizePermissionStats(displayRole, overrides)

  const label =
    roleKey === "super_admin"
      ? "Full access"
      : stats.customizedCount > 0
        ? `${stats.grantedCount} of ${stats.configurableTotal} capabilities (${stats.customizedCount} customized)`
        : stats.grantedCount === stats.configurableTotal
          ? "Role defaults"
          : `${stats.grantedCount} of ${stats.configurableTotal} capabilities`

  if (variant === "card") {
    return (
      <div className={className ?? "rounded-lg border border-border bg-muted/20 p-3"}>
        <p className="text-xs text-muted-foreground">Access</p>
        <p className="text-sm text-foreground">{label}</p>
      </div>
    )
  }

  return <span className={className ?? "text-sm text-muted-foreground"}>{label}</span>
}
