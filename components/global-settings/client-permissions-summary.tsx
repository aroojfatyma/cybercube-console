"use client"

import {
  displayRoleToClientRbacKey,
  summarizeClientPermissionStats,
  type ClientPermissionOverrides,
} from "@/lib/client-rbac-matrix"

export type ClientPermissionsSummaryProps = {
  displayRole: string
  overrides: ClientPermissionOverrides
  variant?: "inline" | "card"
  className?: string
}

export function ClientPermissionsSummary({
  displayRole,
  overrides,
  variant = "inline",
  className,
}: ClientPermissionsSummaryProps) {
  const roleKey = displayRoleToClientRbacKey(displayRole)
  const stats = summarizeClientPermissionStats(displayRole, overrides)

  const label =
    roleKey === "admin"
      ? "Full access"
      : stats.optionalGranted > 0
        ? `${stats.optionalGranted} extra ${stats.optionalGranted === 1 ? "capability" : "capabilities"}`
        : "Role defaults only"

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
