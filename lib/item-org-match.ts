/**
 * Match items (scans, assets, etc.) to allowed organization IDs by checking all possible
 * org id fields. Handles null/undefined so if one field is null we still match on others.
 */

const ORG_ID_KEYS = [
  "org_id",
  "organization_id",
  "organizationId",
  "orgId",
] as const

function getPossibleOrgIds(item: Record<string, unknown>): (string | number)[] {
  const possible: (string | number | null | undefined)[] = [
    ...ORG_ID_KEYS.map((k) => item[k]),
    (item.organization as Record<string, unknown>)?.id,
    (item.organization as Record<string, unknown>)?.org_id,
    (item.organization as Record<string, unknown>)?.organization_id,
    (item.organization as Record<string, unknown>)?.organizationId,
    (item.organization as Record<string, unknown>)?.orgId,
  ]
  return possible.filter((v): v is string | number => v != null && v !== "")
}

/**
 * Returns true if the item belongs to at least one of the allowed organization IDs.
 * Compares using normalized strings (lowercase, trim) so "123", 123, and " 123 " all match.
 */
export function itemBelongsToOrgIds(
  item: Record<string, unknown>,
  allowedOrgIds: string[]
): boolean {
  if (!allowedOrgIds || allowedOrgIds.length === 0) return true
  const possibleIds = getPossibleOrgIds(item)
  if (possibleIds.length === 0) return false
  const normalizedItemIds = possibleIds.map((v) => String(v).toLowerCase().trim())
  const normalizedAllowed = new Set(
    allowedOrgIds.map((id) => (id ?? "").toString().toLowerCase().trim()).filter(Boolean)
  )
  return normalizedItemIds.some((id) => normalizedAllowed.has(id))
}
