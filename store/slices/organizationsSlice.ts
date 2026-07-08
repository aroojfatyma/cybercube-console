import { createSlice, PayloadAction } from '@reduxjs/toolkit'

export type Organization = {
  id: string
  /** Numeric org id from API (e.g. scans API uses this); used for matching scan.orgId to org name */
  numericId?: number
  name: string
  primaryDomain?: string
  logoUrl?: string | null
  industry: string
  primaryContact: string
  tier: string
  assets: number
  criticalIssues: number
  status: "Active" | "Monitored" | "Paused"
  createdAt: string
  lastAssetScan?: string
  lastIssueScan?: string
  assetScanStatus: "Idle" | "Running" | "Completed"
  issueScanStatus: "Idle" | "Running" | "Completed"
  lastAssetScanResult?: any
  lastIssueScanResult?: any
  scanHistory?: { id: string; type: "assets" | "issues"; queuedAt: string }[]
}

interface OrganizationsState {
  organizations: Organization[]
  selectedOrganizationId: string | null
  isLoading: boolean
  error: string | null
  lastFetched: number | null
}

const initialState: OrganizationsState = {
  organizations: [],
  selectedOrganizationId: null,
  isLoading: false,
  error: null,
  lastFetched: null,
}

const organizationsSlice = createSlice({
  name: 'organizations',
  initialState,
  reducers: {
    setOrganizations: (state, action: PayloadAction<Organization[]>) => {
      state.organizations = action.payload
      state.lastFetched = Date.now()
      state.error = null
    },
    addOrganization: (state, action: PayloadAction<Organization>) => {
      state.organizations.push(action.payload)
    },
    updateOrganization: (state, action: PayloadAction<{ id: string; updates: Partial<Organization> }>) => {
      const index = state.organizations.findIndex(org => org.id === action.payload.id)
      if (index !== -1) {
        state.organizations[index] = { ...state.organizations[index], ...action.payload.updates }
      }
    },
    setSelectedOrganizationId: (state, action: PayloadAction<string | null>) => {
      state.selectedOrganizationId = action.payload
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.isLoading = action.payload
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload
    },
    clearOrganizations: (state) => {
      state.organizations = []
      state.selectedOrganizationId = null
      state.lastFetched = null
      state.error = null
      state.isLoading = false
    },
  },
})

export const {
  setOrganizations,
  addOrganization,
  updateOrganization,
  setSelectedOrganizationId,
  setLoading,
  setError,
  clearOrganizations,
} = organizationsSlice.actions

export const selectOrganizations = (state: { organizations: OrganizationsState }) => state.organizations.organizations
export const selectSelectedOrganizationId = (state: { organizations: OrganizationsState }) => state.organizations.selectedOrganizationId
export const selectSelectedOrganization = (state: { organizations: OrganizationsState }) => {
  const { organizations, selectedOrganizationId } = state.organizations
  return organizations.find(org => org.id === selectedOrganizationId)
}

export default organizationsSlice.reducer

