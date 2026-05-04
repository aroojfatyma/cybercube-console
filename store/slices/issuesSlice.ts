import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit'
import type { Scan } from '@/app/cubesight/(cubesight-app)/findings/types'

export type IssuesFilters = {
  assetSearch: string
  issueTypeFilter: string[]
  exposureVectorFilter: string
  severityFilter: string
  statusFilter: string
  assetTypeFilter: string
  dateFrom: string
  dateTo: string
  showAdvancedFilters: boolean
}

const defaultFilters: IssuesFilters = {
  assetSearch: '',
  issueTypeFilter: [],
  exposureVectorFilter: 'All',
  severityFilter: 'All',
  statusFilter: 'All',
  assetTypeFilter: 'All',
  dateFrom: '',
  dateTo: '',
  showAdvancedFilters: false,
}

interface IssuesState {
  scans: Scan[]
  total: number | null
  loading: boolean
  error: string | null
  currentPage: number
  itemsPerPage: number
  orgKey: string
  filters: IssuesFilters
  selectedIds: number[]
  deleteModalOpen: boolean
  deleteTargetIds: number[]
  deleteLoading: boolean
  deleteError: string | null
  profileUserType: string | null
}

const initialState: IssuesState = {
  scans: [],
  total: null,
  loading: false,
  error: null,
  currentPage: 1,
  itemsPerPage: 50,
  orgKey: '',
  filters: defaultFilters,
  selectedIds: [],
  deleteModalOpen: false,
  deleteTargetIds: [],
  deleteLoading: false,
  deleteError: null,
  profileUserType: null,
}

function normalizeCveIdForMatch(raw: string): string {
  return raw.trim().toUpperCase()
}

function findingRecordMatchesCve(row: Record<string, unknown>, wantedUpper: string): boolean {
  const top = row['cve_id']
  if (typeof top === 'string' && normalizeCveIdForMatch(top) === wantedUpper) return true
  const disc = row['disclosure']
  if (typeof disc === 'object' && disc !== null && !Array.isArray(disc)) {
    const id = (disc as Record<string, unknown>)['cve_id']
    if (typeof id === 'string' && normalizeCveIdForMatch(id) === wantedUpper) return true
  }
  return false
}

/** Filter raw list by org; pass allowedOrgIds from component (subscription orgs or selected orgs). */
function filterByOrgIds(list: unknown[], allowedOrgIds: string[]): Scan[] {
  if (!Array.isArray(list)) return []
  if (!allowedOrgIds || allowedOrgIds.length === 0) return []
  const normalizedAllowed = new Set(
    allowedOrgIds.map((id) => String(id).toLowerCase().trim()).filter(Boolean)
  )
  return (list as Record<string, unknown>[]).filter((item) => {
    const ids: (string | number)[] = [
      item.org_id,
      item.organization_id,
      item.organizationId,
      item.orgId,
      (item.organization as Record<string, unknown>)?.id,
      (item.organization as Record<string, unknown>)?.org_id,
    ].filter((v): v is string | number => v != null && v !== '')
    const normalized = ids.map((v) => String(v).toLowerCase().trim())
    return normalized.some((id) => normalizedAllowed.has(id))
  }) as Scan[]
}

/** Fetch one page of scans from the API. */
async function fetchScansPage(
  orgKey: string,
  page: number,
  allowedOrgIds: string[],
  includeInternalFields?: boolean
): Promise<{ scans: Scan[]; serverTotal: number | null; rawCount: number }> {
  const params = new URLSearchParams({
    has_findings: 'true',
    sort_by: 'startedAt',
    sort_order: 'desc',
    page: String(page),
    limit: '100',
  })
  if (orgKey) params.set('org_id', orgKey)
  if (includeInternalFields) params.set('internal', '1')
  const url = `/api/scans?${params.toString()}`
  const headers: HeadersInit = {
    Accept: 'application/json',
    ...(includeInternalFields ? { 'X-Internal-User': 'true' } : {}),
  }
  const res = await fetch(url, {
    method: 'GET',
    headers,
    cache: includeInternalFields ? 'no-store' : 'default',
  })
  const data = await res.json().catch(() => ({}))
  if (data?.error) {
    const errMsg = Array.isArray(data.error) ? data.error.join(' ') : String(data.error)
    throw new Error(errMsg)
  }
  const rawList = Array.isArray(data)
    ? data
    : Array.isArray(data?.data)
      ? data.data
      : Array.isArray(data?.scans)
        ? data.scans
        : []
  const list = filterByOrgIds(rawList, allowedOrgIds)
  const serverTotal =
    typeof data?.total === 'number' && Number.isFinite(data.total) ? data.total : null
  return { scans: list, serverTotal, rawCount: rawList.length }
}

/** Safety cap so a bad API cannot loop forever. */
const MAX_SCAN_FETCH_PAGES = 500

/**
 * Fetches all pages of scans. Uses raw row count and server total to decide when to stop — not the
 * length after `filterByOrgIds` — so client users with "all organizations" still request page 2+
 * when page 1 is entirely filtered out client-side while the backend returned rows.
 */
export const fetchScans = createAsyncThunk<
  { scans: Scan[]; total: number },
  { orgKey: string; allowedOrgIds: string[]; includeInternalFields?: boolean }
>(
  'issues/fetchScans',
  async ({ orgKey, allowedOrgIds, includeInternalFields }) => {
    const allScans: Scan[] = []
    let serverTotal: number | null = null
    let cumulativeRaw = 0
    let page = 1

    while (page <= MAX_SCAN_FETCH_PAGES) {
      const result = await fetchScansPage(orgKey, page, allowedOrgIds, includeInternalFields)
      if (page === 1) serverTotal = result.serverTotal
      cumulativeRaw += result.rawCount
      allScans.push(...result.scans)

      if (result.rawCount === 0) break
      if (serverTotal != null && cumulativeRaw >= serverTotal) break
      page++
    }

    return { scans: allScans, total: allScans.length }
  }
)

const issuesSlice = createSlice({
  name: 'issues',
  initialState,
  reducers: {
    setScansFromCache: (state, action: PayloadAction<Scan[]>) => {
      state.scans = action.payload
      state.loading = false
      state.total = action.payload.length === 0 ? 0 : null
      state.error = null
    },
    setCurrentPage: (state, action: PayloadAction<number>) => {
      state.currentPage = action.payload
    },
    setFilters: (state, action: PayloadAction<Partial<IssuesFilters>>) => {
      Object.assign(state.filters, action.payload)
    },
    resetFilters: (state) => {
      state.filters = defaultFilters
      state.currentPage = 1
    },
    setAssetSearch: (state, action: PayloadAction<string>) => {
      state.filters.assetSearch = action.payload
      state.currentPage = 1
    },
    setIssueTypeFilter: (state, action: PayloadAction<string[]>) => {
      state.filters.issueTypeFilter = action.payload
      state.currentPage = 1
    },
    setSeverityFilter: (state, action: PayloadAction<string>) => {
      state.filters.severityFilter = action.payload
      state.currentPage = 1
    },
    setStatusFilter: (state, action: PayloadAction<string>) => {
      state.filters.statusFilter = action.payload
      state.currentPage = 1
    },
    setAssetTypeFilter: (state, action: PayloadAction<string>) => {
      state.filters.assetTypeFilter = action.payload
      state.currentPage = 1
    },
    setDateFrom: (state, action: PayloadAction<string>) => {
      state.filters.dateFrom = action.payload
      state.currentPage = 1
    },
    setDateTo: (state, action: PayloadAction<string>) => {
      state.filters.dateTo = action.payload
      state.currentPage = 1
    },
    setShowAdvancedFilters: (state, action: PayloadAction<boolean>) => {
      state.filters.showAdvancedFilters = action.payload
    },
    setExposureVectorFilter: (state, action: PayloadAction<string>) => {
      state.filters.exposureVectorFilter = action.payload
      state.currentPage = 1
    },
    setSelectedIds: (state, action: PayloadAction<number[]>) => {
      state.selectedIds = action.payload
    },
    toggleSelectId: (state, action: PayloadAction<number>) => {
      const id = action.payload
      const idx = state.selectedIds.indexOf(id)
      if (idx === -1) state.selectedIds.push(id)
      else state.selectedIds.splice(idx, 1)
    },
    openDeleteModal: (state, action: PayloadAction<number[]>) => {
      state.deleteTargetIds = action.payload
      state.deleteError = null
      state.deleteModalOpen = true
    },
    closeDeleteModal: (state) => {
      state.deleteModalOpen = false
    },
    setDeleteError: (state, action: PayloadAction<string | null>) => {
      state.deleteError = action.payload
    },
    setDeleteLoading: (state, action: PayloadAction<boolean>) => {
      state.deleteLoading = action.payload
    },
    setProfileUserType: (state, action: PayloadAction<string | null>) => {
      state.profileUserType = action.payload
    },
    setOrgKey: (state, action: PayloadAction<string>) => {
      const newKey = action.payload
      if (state.orgKey !== newKey) {
        state.scans = []
        state.total = null
        state.error = null
        state.selectedIds = []
        state.currentPage = 1
      }
      state.orgKey = newKey
    },
    removeScansByIds: (state, action: PayloadAction<number[]>) => {
      const set = new Set(action.payload)
      state.scans = state.scans.filter((s) => !set.has(s.id))
      state.total = state.scans.length
      state.selectedIds = state.selectedIds.filter((id) => !set.has(id))
    },
    setScansAndTotal: (state, action: PayloadAction<{ scans: Scan[]; total: number }>) => {
      state.scans = action.payload.scans
      state.total = action.payload.total
    },
    updateScanSeverity: (state, action: PayloadAction<{ id: number; severity: string | null }>) => {
      const { id, severity } = action.payload
      const scan = state.scans.find((s) => s.id === id)
      if (scan) {
        scan.severity = severity ?? undefined
        if (scan.issues_taxonomy) {
          scan.issues_taxonomy = { ...scan.issues_taxonomy, severity: severity ?? undefined }
        } else {
          scan.issues_taxonomy = {
            id: 0,
            issue_key: '',
            issue_name: '',
            severity: severity ?? undefined,
            exposure_vector: undefined,
            exposure_domain: undefined,
            issue_type: undefined,
            asset_input: undefined,
          } as Scan['issues_taxonomy']
        }
      }
    },
    updateFindingSeverityByCve: (
      state,
      action: PayloadAction<{ id: number; cveId: string; severity: string | null }>
    ) => {
      const { id, cveId, severity } = action.payload
      const wanted = normalizeCveIdForMatch(cveId)
      if (!wanted) return
      const scan = state.scans.find((s) => s.id === id)
      if (!scan?.findings) return
      const clear = severity == null || severity.trim() === ''
      const sev = clear ? '' : severity!.trim()
      for (const f of scan.findings) {
        if (typeof f !== 'object' || f === null) continue
        const row = f as Record<string, unknown>
        if (!findingRecordMatchesCve(row, wanted)) continue
        if (clear) {
          delete row['severity']
          const info = row['info']
          if (typeof info === 'object' && info !== null && !Array.isArray(info)) {
            delete (info as Record<string, unknown>)['severity']
          }
        } else {
          row['severity'] = sev
          const info = row['info']
          if (typeof info === 'object' && info !== null && !Array.isArray(info)) {
            (info as Record<string, unknown>)['severity'] = sev
          } else {
            row['info'] = { severity: sev }
          }
        }
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchScans.pending, (state, action) => {
        state.loading = true
        state.error = null
        state.orgKey = action.meta.arg.orgKey
      })
      .addCase(fetchScans.fulfilled, (state, action) => {
        state.loading = false
        state.error = null
        state.scans = action.payload.scans
        state.total = action.payload.total
      })
      .addCase(fetchScans.rejected, (state, action) => {
        state.loading = false
        state.error = action.error.message ?? 'Failed to load scans'
        state.scans = []
        state.total = null
      })
  },
})

export const {
  setScansFromCache,
  setCurrentPage,
  setFilters,
  resetFilters,
  setAssetSearch,
  setIssueTypeFilter,
  setSeverityFilter,
  setStatusFilter,
  setAssetTypeFilter,
  setDateFrom,
  setDateTo,
  setShowAdvancedFilters,
  setExposureVectorFilter,
  setSelectedIds,
  toggleSelectId,
  openDeleteModal,
  closeDeleteModal,
  setDeleteError,
  setDeleteLoading,
  setProfileUserType,
  setOrgKey,
  removeScansByIds,
  setScansAndTotal,
  updateScanSeverity,
  updateFindingSeverityByCve,
} = issuesSlice.actions

export default issuesSlice.reducer
