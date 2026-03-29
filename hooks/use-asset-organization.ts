import { useState, useEffect, useMemo } from "react"
import { useOrganizations } from "@/hooks/use-organizations"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"

interface UseAssetOrganizationOptions {
  defaultOrgId?: string
}

interface UseAssetOrganizationReturn {
  selectedOrgForAsset: string
  setSelectedOrgForAsset: (id: string) => void
  organizationsForDropdown: Array<{ id: string; name: string }>
  shouldShowOrgDropdown: boolean
  orgIdForAsset: string | undefined
}

/**
 * Hook to manage organization selection for asset forms
 */
export function useAssetOrganization(
  options: UseAssetOrganizationOptions = {}
): UseAssetOrganizationReturn {
  const { defaultOrgId } = options
  const { selectedOrganization, organizations } = useOrganizations()
  const { selectedOrganizations: selectedOrgIds, explicitAllOrganizations } = useCubeSightUI()
  const [selectedOrgForAsset, setSelectedOrgForAsset] = useState<string>(defaultOrgId || "")

  const isAllSelected = explicitAllOrganizations && organizations.length > 0

  // Get organizations to show in dropdown
  const organizationsForDropdown = useMemo(() => {
    if (isAllSelected) {
      return organizations
    } else if (selectedOrgIds.length > 0) {
      return organizations.filter(
        (org) =>
          (org.numericId != null && selectedOrgIds.includes(org.numericId)) ||
          selectedOrgIds.some((id) => String(org.id) === String(id)),
      )
    } else if (selectedOrganization) {
      return [selectedOrganization]
    }
    return []
  }, [organizations, selectedOrgIds, selectedOrganization, isAllSelected])

  // Show dropdown if "All" is selected OR if multiple specific organizations are selected
  const shouldShowOrgDropdown = isAllSelected || organizationsForDropdown.length > 1

  // Determine which organization ID to use for the asset
  const orgIdForAsset = useMemo(() => {
    if (shouldShowOrgDropdown && selectedOrgForAsset) {
      return selectedOrgForAsset
    } else if (selectedOrganization) {
      return selectedOrganization.id
    } else if (organizationsForDropdown.length === 1) {
      return organizationsForDropdown[0].id
    }
    return defaultOrgId
  }, [shouldShowOrgDropdown, selectedOrgForAsset, selectedOrganization, organizationsForDropdown, defaultOrgId])

  // Set default organization when organizationsForDropdown changes
  useEffect(() => {
    if (shouldShowOrgDropdown && organizationsForDropdown.length > 0 && !selectedOrgForAsset) {
      setSelectedOrgForAsset(organizationsForDropdown[0].id)
    } else if (!shouldShowOrgDropdown && selectedOrganization) {
      setSelectedOrgForAsset(selectedOrganization.id)
    } else if (organizationsForDropdown.length === 1) {
      setSelectedOrgForAsset(organizationsForDropdown[0].id)
    }
  }, [shouldShowOrgDropdown, organizationsForDropdown, selectedOrganization, selectedOrgForAsset])

  return {
    selectedOrgForAsset,
    setSelectedOrgForAsset,
    organizationsForDropdown,
    shouldShowOrgDropdown,
    orgIdForAsset,
  }
}

