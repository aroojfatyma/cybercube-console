/**
 * Maps CubeSight header multi-select to drp-be–style comma-separated organization filters.
 *
 * Same rules as **Findings** (`orgKey`) and **Assets** (`organization_id` via sorted selected ids):
 * - **All organizations** (empty selection): omit org filter on APIs that support “all accessible”.
 *   Backend scopes via active subscription + user org bindings (`getOrganizationsByUserId`).
 * - **One or more orgs**: unique numeric `organization.id` values, **sorted**, joined with `,` on the query string.
 *
 * Dashboard BFF uses the same comma pattern for `org_id` on `GET /dashboard` and for jobs-server `scans?org_id=`
 * (`resolveDashboardOrgContext` in `lib/dashboard-bff.ts`). TPRM drp-be accepts the same numeric ids as either comma-separated or repeated `clientOrganizationId` params; the console sends repeated keys from `api-client`.
 *
 * **Callers that persist header selection** (e.g. TPRM, risk profile) should wait for `hasHydratedSelectedOrganizations` from `useCubeSightUI()` before calling `/tprm/dashboard`, `/tprm/vendor-dashboard` (TPRM page only), or `/tprm/vendors`, so the first request is not sent with an empty selection while localStorage is still loading.
 */
export function buildCubeSightNumericOrgScope(
  selectedOrganizations: number[],
  organizations: Array<{ id?: string | number; numericId?: number }>,
): {
  /** Sorted comma-separated numeric ids; empty when all orgs or unresolved. */
  orgKey: string
  /** Parsed ids (same as split of orgKey when non-empty). */
  numericIds: number[]
  isAllOrganizations: boolean
  /** Header has selections but none resolved to numeric ids (bad timing or stale ids). */
  selectionUnresolved: boolean
} {
  if (!selectedOrganizations?.length) {
    return { orgKey: '', numericIds: [], isAllOrganizations: true, selectionUnresolved: false }
  }
  const seen = new Set<number>()
  for (const selectedId of selectedOrganizations) {
    const org = organizations.find(
      (o) => o.numericId === selectedId || String(o.id) === String(selectedId),
    )
    const num =
      org?.numericId ??
      (typeof selectedId === 'number' && Number.isFinite(selectedId) ? selectedId : NaN)
    if (Number.isInteger(num) && num >= 1) seen.add(num)
  }
  const numericIds = [...seen].sort((a, b) => a - b)
  const orgKey = numericIds.join(',')
  return {
    orgKey,
    numericIds,
    isAllOrganizations: false,
    selectionUnresolved: numericIds.length === 0,
  }
}
