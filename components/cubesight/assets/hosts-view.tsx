"use client"

import React from "react"
import type { AssetRow } from "@/app/cubesight/(cubesight-app)/assets/page"
import { HostAssetCard, HostsEmptyState } from "@/components/cubesight/assets/hosts-layout"
import { cn } from "@/lib/utils"

type AssetTypeId =
  | "domains"
  | "hosts"
  | "ips"
  | "portsServices"
  | "certificates"
  | "webAssets"
  | "technologies"
  | "dns"
  | "bins"
  | "executives"
  | "thirdPartyWebsites"
  | "social"

export type HostsViewProps = {
  rows: AssetRow[]
  portsByHostname?: Map<string, Set<string>>
  onSelect: (row: AssetRow) => void
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
  canEdit?: boolean
  canDelete?: boolean
  canRequestRemoval?: boolean
  onDeleteClick?: (assetId: string, assetName: string) => void
  onRequestRemovalClick?: (assetId: string, assetName: string, rowOrganizationId?: number) => void
  onEdit?: (assetId: string) => void
  className?: string
  hasFilters?: boolean
}

export function HostsView({
  rows,
  portsByHostname,
  onSelect,
  onQuickFilterNavigate,
  canEdit,
  canDelete,
  canRequestRemoval,
  onDeleteClick,
  onRequestRemovalClick,
  onEdit,
  className,
  hasFilters,
}: HostsViewProps) {
  if (rows.length === 0) {
    return <HostsEmptyState hasFilters={hasFilters} />
  }

  return (
    <div className={cn("space-y-3", className)}>
      {rows.map((row) => (
        <HostAssetCard
          key={row.id}
          row={row}
          portsByHostname={portsByHostname}
          onSelect={onSelect}
          onQuickFilterNavigate={onQuickFilterNavigate}
          canEdit={canEdit}
          canDelete={canDelete}
          canRequestRemoval={canRequestRemoval}
          onDeleteClick={onDeleteClick}
          onRequestRemovalClick={onRequestRemovalClick}
          onEdit={onEdit}
        />
      ))}
    </div>
  )
}
