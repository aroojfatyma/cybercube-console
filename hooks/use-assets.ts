"use client"

import { useState, useEffect, useCallback, useMemo, useRef } from "react"
import { apiClient } from "@/lib/api-client"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import {
  setAssets,
  setLoading as setAssetsLoading,
  setError as setAssetsError,
  invalidateCache,
  selectAssets,
  selectAssetsLoading,
  selectAssetsError,
  selectIsCacheValid,
  selectIsPending,
  type AssetType,
} from "@/store/slices/assetsSlice"

export type { AssetType }

interface UseAssetsOptions {
  assetType: AssetType
  enabled?: boolean
  orgId?: string // Deprecated: use orgIds instead
  orgIds?: string[] // Array of organization IDs. If empty or undefined, show all organizations
}

interface UseAssetsReturn<T = any> {
  data: T[] | null
  /** Total count from API (when backend returns paginated response). Use for tab counts. */
  total: number | null
  loading: boolean
  error: string | null
  refetch: () => Promise<void>
  create: (data: any) => Promise<T | null>
  update: (id: number, data: any) => Promise<T | null>
  remove: (id: number) => Promise<boolean>
  getOne: (id: number) => Promise<T | null>
}

// Map asset types to API endpoints
const getApiEndpoint = (assetType: AssetType): string => {
  const endpointMap: Record<AssetType, string> = {
    domains: "cs-domains",
    hosts: "cs-hostnames",
    ips: "cs-ips",
    portsServices: "cs-open-ports",
    certificates: "cs-certificates",
    webAssets: "cs-websites",
    technologies: "cs-technologies",
    dns: "cs-dns-records",
    bins: "cs-card-bins",
    executives: "cs-executives",
    thirdPartyWebsites: "cs-website-urls",
    social: "cs-social-media-profiles",
  }
  return endpointMap[assetType] || "cs-domains"
}

// Map asset types to API client methods. Pass orgId so API returns org-scoped data and total for tab counts.
const getApiMethods = (assetType: AssetType, orgId?: string) => {
  const endpoint = getApiEndpoint(assetType)
  
  switch (assetType) {
    case "domains":
      return {
        getAll: () => apiClient.getDomains(orgId),
        getOne: (id: number) => apiClient.getDomain(id),
        create: (data: any) => apiClient.createDomain(data),
        update: (id: number, data: any) => apiClient.updateDomain(id, data),
        remove: (id: number) => apiClient.deleteDomain(id),
      }
    case "hosts":
      return {
        getAll: () => apiClient.getHostnames(orgId),
        getOne: (id: number) => apiClient.getHostname(id),
        create: (data: any) => apiClient.createHostname(data),
        update: (id: number, data: any) => apiClient.updateHostname(id, data),
        remove: (id: number) => apiClient.deleteHostname(id),
      }
    case "ips":
      return {
        getAll: () => apiClient.getIps(orgId),
        getOne: (id: number) => apiClient.getIp(id),
        create: (data: any) => apiClient.createIp(data),
        update: (id: number, data: any) => apiClient.updateIp(id, data),
        remove: (id: number) => apiClient.deleteIp(id),
      }
    case "portsServices":
      return {
        getAll: () => apiClient.getOpenPorts(orgId),
        getOne: (id: number) => apiClient.getOpenPort(id),
        create: (data: any) => apiClient.createOpenPort(data),
        update: (id: number, data: any) => apiClient.updateOpenPort(id, data),
        remove: (id: number) => apiClient.deleteOpenPort(id),
      }
    case "certificates":
      return {
        getAll: () => apiClient.getCertificates(orgId),
        getOne: (id: number) => apiClient.getCertificate(id),
        create: (data: any) => apiClient.createCertificate(data),
        update: (id: number, data: any) => apiClient.updateCertificate(id, data),
        remove: (id: number) => apiClient.deleteCertificate(id),
      }
    case "webAssets":
      return {
        getAll: () => apiClient.getWebsites(orgId),
        getOne: (id: number) => apiClient.getWebsite(id),
        create: (data: any) => apiClient.createWebsite(data),
        update: (id: number, data: any) => apiClient.updateWebsite(id, data),
        remove: (id: number) => apiClient.deleteWebsite(id),
      }
    case "thirdPartyWebsites":
      return {
        getAll: () => apiClient.getThirdPartyWebsites(orgId),
        getOne: (id: number) => apiClient.getThirdPartyWebsite(id),
        create: (data: any) => apiClient.createThirdPartyWebsite(data),
        update: (id: number, data: any) => apiClient.updateThirdPartyWebsite(id, data),
        remove: (id: number) => apiClient.deleteThirdPartyWebsite(id),
      }
    case "technologies":
      return {
        getAll: () => apiClient.getTechnologies(orgId),
        getOne: (id: number) => apiClient.getTechnology(id),
        create: (data: any) => apiClient.createTechnology(data),
        update: (id: number, data: any) => apiClient.updateTechnology(id, data),
        remove: (id: number) => apiClient.deleteTechnology(id),
      }
    case "dns":
      return {
        getAll: () => apiClient.getDnsRecords(orgId),
        getOne: (id: number) => apiClient.getDnsRecord(id),
        create: (data: any) => apiClient.createDnsRecord(data),
        update: (id: number, data: any) => apiClient.updateDnsRecord(id, data),
        remove: (id: number) => apiClient.deleteDnsRecord(id),
      }
    case "bins":
      return {
        getAll: () => apiClient.getCardBins(orgId),
        getOne: (id: number) => apiClient.getCardBin(id),
        create: (data: any) => apiClient.createCardBin(data),
        update: (id: number, data: any) => apiClient.updateCardBin(id, data),
        remove: (id: number) => apiClient.deleteCardBin(id),
      }
    case "executives":
      return {
        getAll: () => apiClient.getExecutives(orgId),
        getOne: (id: number) => apiClient.getExecutive(id),
        create: (data: any) => apiClient.createExecutive(data),
        update: (id: number, data: any) => apiClient.updateExecutive(id, data),
        remove: (id: number) => apiClient.deleteExecutive(id),
      }
    case "social":
      return {
        getAll: () => apiClient.getSocialMediaProfiles(orgId),
        getOne: (id: number) => apiClient.getSocialMediaProfile(id),
        create: (data: any) => apiClient.createSocialMediaProfile(data),
        update: (id: number, data: any) => apiClient.updateSocialMediaProfile(id, data),
        remove: (id: number) => apiClient.deleteSocialMediaProfile(id),
      }
    default:
      return {
        getAll: () => apiClient.getDomains(orgId),
        getOne: (id: number) => apiClient.getDomain(id),
        create: (data: any) => apiClient.createDomain(data),
        update: (id: number, data: any) => apiClient.updateDomain(id, data),
        remove: (id: number) => apiClient.deleteDomain(id),
      }
  }
}

export function useAssets<T = any>(options: UseAssetsOptions): UseAssetsReturn<T> {
  const { assetType, enabled = true, orgId, orgIds } = options
  const dispatch = useAppDispatch()
  
  // Memoize selectedOrgIds to prevent unnecessary re-fetches when array reference changes but values are the same
  // Use orgIds if provided, otherwise fall back to orgId (for backward compatibility)
  const selectedOrgIds = useMemo(() => {
    if (orgIds !== undefined) {
      // If orgIds is an empty array, return undefined (show all)
      return orgIds.length > 0 ? orgIds : undefined
    }
    return orgId ? [orgId] : undefined
  }, [orgIds, orgId])
  
  // Get cached data from Redux
  const cachedData = useAppSelector(selectAssets(assetType, selectedOrgIds))
  const cachedLoading = useAppSelector(selectAssetsLoading(assetType, selectedOrgIds))
  const cachedError = useAppSelector(selectAssetsError(assetType, selectedOrgIds))
  const isCacheValid = useAppSelector(selectIsCacheValid(assetType, selectedOrgIds))
  const isPending = useAppSelector(selectIsPending(assetType, selectedOrgIds))
  
  // Use Redux state as primary source, maintain local state for backward compatibility
  const [data, setData] = useState<T[] | null>(cachedData)
  const [total, setTotal] = useState<number | null>(null)
  const [loading, setLoading] = useState<boolean>(cachedLoading)
  const [error, setError] = useState<string | null>(cachedError)
  
  // Sync Redux state to local state
  useEffect(() => {
    if (cachedData !== null) {
      setData(cachedData)
    }
  }, [cachedData])
  
  useEffect(() => {
    setLoading(cachedLoading)
  }, [cachedLoading])
  
  useEffect(() => {
    setError(cachedError)
  }, [cachedError])

  const fetchData = useCallback(async () => {
    if (!enabled) return

    // Check if we have valid cached data
    if (isCacheValid && cachedData) {
      return // Use cached data, no need to fetch
    }

    // Prevent duplicate concurrent requests using Redux state
    if (isPending) {
      return // Already fetching, skip
    }
    dispatch(setAssetsLoading({ assetType, loading: true, orgIds: selectedOrgIds }))
    dispatch(setAssetsError({ assetType, error: null, orgIds: selectedOrgIds }))

    try {
      // Pass org_id only when exactly one org selected (All or 2+ orgs: no org_id so API returns all)
      const orgIdForApi = selectedOrgIds?.length === 1 ? String(selectedOrgIds[0]) : undefined
      const apiMethods = getApiMethods(assetType, orgIdForApi)
      const response = await apiMethods.getAll()
      
      if (response.error) {
        dispatch(setAssetsError({ assetType, error: response.error, orgIds: selectedOrgIds }))
        dispatch(setAssets({ assetType, data: [], orgIds: selectedOrgIds }))
        setTotal(null)
      } else if (response.data) {
        // Capture total from API when present (paginated response)
        const apiTotal = (response as { total?: number }).total

        // Handle different response structures
        let rawData = response.data
        
        // If response.data is an object with a 'data' property, extract it
        if (typeof rawData === 'object' && rawData !== null && !Array.isArray(rawData) && 'data' in rawData) {
          rawData = (rawData as any).data
        }
        
        // Ensure we have an array
        let filteredData = Array.isArray(rawData) ? rawData : []
        
        // Filter by orgIds when multiple orgs or "All" (subscription orgs) so tab counts match filtered set
        if (selectedOrgIds && selectedOrgIds.length > 0 && Array.isArray(filteredData) && filteredData.length > 0) {
          filteredData = filteredData.filter((item: any) => {
            // Collect all possible organization identifiers (any may be null; match if one matches)
            const possibleIds: (string | number | null | undefined)[] = [
              item.org_id,
              item.organization_id,
              item.organizationId,
              item.organization?.id,
              item.organization?.org_id,
              item.organization?.organization_id,
              item.organization?.organizationId,
            ].filter((v) => v != null && v !== "")

            const normalizedItemIds = possibleIds.map((v) => String(v).toLowerCase().trim())

            const matches = selectedOrgIds.some((selectedId) => {
              const selectedIdStr = (selectedId ?? "").toString().toLowerCase().trim()
              if (!selectedIdStr) return false
              return normalizedItemIds.some((itemId) => itemId === selectedIdStr)
            })

            return matches
          })
          // Always use API total when present so tab counts show full total (e.g. 1658), not limited data length (e.g. 1000)
          if (typeof apiTotal === 'number') {
            setTotal(apiTotal)
          } else {
            setTotal(filteredData.length)
          }
        } else {
          if (typeof apiTotal === 'number') setTotal(apiTotal)
          else setTotal(null)
        }
        
        // Update Redux cache
        dispatch(setAssets({ assetType, data: filteredData, orgIds: selectedOrgIds }))
      } else {
        setTotal(null)
        dispatch(setAssets({ assetType, data: [], orgIds: selectedOrgIds }))
      }
    } catch (err: any) {
      const errorMessage = err.message || "Failed to fetch assets"
      dispatch(setAssetsError({ assetType, error: errorMessage, orgIds: selectedOrgIds }))
      dispatch(setAssets({ assetType, data: [], orgIds: selectedOrgIds }))
    } finally {
      dispatch(setAssetsLoading({ assetType, loading: false, orgIds: selectedOrgIds }))
    }
  }, [assetType, enabled, selectedOrgIds, isCacheValid, cachedData, isPending, dispatch])

  // Only fetch if we don't have valid cached data and not already pending
  useEffect(() => {
    // Skip if we have valid cached data
    if (isCacheValid && cachedData) {
      return
    }
    
    // Skip if already fetching
    if (isPending) {
      return
    }
    
    fetchData()
  }, [assetType, enabled, selectedOrgIds, isCacheValid, cachedData, isPending, fetchData])

  const create = useCallback(async (createData: any): Promise<T | null> => {
    setLoading(true)
    setError(null)

    try {
      // Get API methods inside the callback
      const apiMethods = getApiMethods(assetType)
      // Add org_id if provided (use first orgId from orgIds if available, otherwise fall back to orgId)
      const orgIdToUse = selectedOrgIds && selectedOrgIds.length > 0 ? selectedOrgIds[0] : orgId
      const dataWithOrg = orgIdToUse ? { ...createData, org_id: orgIdToUse } : createData
      
      const response = await apiMethods.create(dataWithOrg)
      
      if (response.error) {
        setError(response.error)
        return null
      }

      if (response.data) {
        // Invalidate cache and refresh the list
        dispatch(invalidateCache({ assetType, orgIds: selectedOrgIds }))
        await fetchData()
        return response.data as T
      }

      return null
    } catch (err: any) {
      setError(err.message || "Failed to create asset")
      return null
    } finally {
      setLoading(false)
    }
  }, [assetType, selectedOrgIds, orgId, fetchData, dispatch])

  const update = useCallback(async (id: number, updateData: any): Promise<T | null> => {
    setLoading(true)
    setError(null)

    try {
      // Get API methods inside the callback
      const apiMethods = getApiMethods(assetType)
      const response = await apiMethods.update(id, updateData)
      
      if (response.error) {
        setError(response.error)
        return null
      }

      if (response.data) {
        // Invalidate cache and refresh the list
        dispatch(invalidateCache({ assetType, orgIds: selectedOrgIds }))
        await fetchData()
        return response.data as T
      }

      return null
    } catch (err: any) {
      setError(err.message || "Failed to update asset")
      return null
    } finally {
      setLoading(false)
    }
  }, [assetType, fetchData, dispatch, selectedOrgIds])

  const remove = useCallback(async (id: number): Promise<boolean> => {
    setLoading(true)
    setError(null)

    try {
      // Get API methods inside the callback
      const apiMethods = getApiMethods(assetType)
      const response = await apiMethods.remove(id)
      
      if (response.error) {
        setError(response.error)
        return false
      }

      // Invalidate cache and refresh the list
      dispatch(invalidateCache({ assetType, orgIds: selectedOrgIds }))
      await fetchData()
      return true
    } catch (err: any) {
      setError(err.message || "Failed to delete asset")
      return false
    } finally {
      setLoading(false)
    }
  }, [assetType, fetchData, dispatch, selectedOrgIds])

  const getOne = useCallback(async (id: number): Promise<T | null> => {
    setLoading(true)
    setError(null)

    try {
      // Get API methods inside the callback
      const apiMethods = getApiMethods(assetType)
      const response = await apiMethods.getOne(id)
      
      if (response.error) {
        setError(response.error)
        return null
      }

      if (response.data) {
        return response.data as T
      }

      return null
    } catch (err: any) {
      setError(err.message || "Failed to fetch asset")
      return null
    } finally {
      setLoading(false)
    }
  }, [assetType])

  return {
    data,
    total,
    loading,
    error,
    refetch: fetchData,
    create,
    update,
    remove,
    getOne,
  }
}

