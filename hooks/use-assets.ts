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
  selectAssetsTotal,
  selectIsCacheValid,
  selectIsPending,
  type AssetType,
} from "@/store/slices/assetsSlice"

export type { AssetType }

interface UseAssetsOptions {
  assetType: AssetType
  enabled?: boolean
  orgId?: string // Deprecated: use orgIds instead
  /** Numeric organization IDs (e.g. organization.id). If empty or undefined, omit org filter (backend scopes). */
  orgIds?: number[]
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

// Asset list APIs return only assets for the authenticated user's allowed organizations for the
// active subscription (backend enforces via findAllForUser). Optional organization_id further
// restricts to a subset; omitting it means "all accessible" for that active subscription.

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
  
  // Memoize selectedOrgIds (numeric). Empty array = show all orgs (no organization_id in API).
  const selectedOrgIds = useMemo(() => {
    if (orgIds !== undefined) {
      return orgIds.length > 0 ? orgIds : undefined
    }
    if (orgId != null && orgId !== "") {
      const n = Number(orgId)
      return !Number.isNaN(n) ? [n] : undefined
    }
    return undefined
  }, [orgIds, orgId])
  
  // Get cached data from Redux (same org or same set of orgs = cache key match = use cache, no refetch)
  const cachedData = useAppSelector(selectAssets(assetType, selectedOrgIds))
  const cachedTotal = useAppSelector(selectAssetsTotal(assetType, selectedOrgIds))
  const cachedLoading = useAppSelector(selectAssetsLoading(assetType, selectedOrgIds))
  const cachedError = useAppSelector(selectAssetsError(assetType, selectedOrgIds))
  const isCacheValid = useAppSelector(selectIsCacheValid(assetType, selectedOrgIds))
  const isPending = useAppSelector(selectIsPending(assetType, selectedOrgIds))
  
  // Use Redux state as primary source, maintain local state for backward compatibility
  const [data, setData] = useState<T[] | null>(cachedData)
  const [total, setTotal] = useState<number | null>(null)
  const [loading, setLoading] = useState<boolean>(cachedLoading)
  const [error, setError] = useState<string | null>(cachedError)
  
  // Sync Redux state to local state. When cache key changes and we have no valid cache (cachedData null),
  // clear local data/total so we don't show stale data for the previous org selection (e.g. switching to "All").
  useEffect(() => {
    if (cachedData !== null) {
      setData(cachedData)
    } else {
      setData(null)
    }
  }, [cachedData])
  useEffect(() => {
    setTotal(cachedTotal ?? null)
  }, [cachedTotal])
  
  useEffect(() => {
    setLoading(cachedLoading)
  }, [cachedLoading])
  
  useEffect(() => {
    setError(cachedError)
  }, [cachedError])

  const fetchData = useCallback(async (force = false) => {
    if (!enabled) return

    // Check if we have valid cached data
    if (!force && isCacheValid && cachedData) {
      return // Use cached data, no need to fetch
    }

    // Prevent duplicate concurrent requests using Redux state
    if (!force && isPending) {
      return // Already fetching, skip
    }
    dispatch(setAssetsLoading({ assetType, loading: true, orgIds: selectedOrgIds }))
    dispatch(setAssetsError({ assetType, error: null, orgIds: selectedOrgIds }))

    try {
      // Pass comma-separated org ids when filtering by orgs. Backend accepts organization_id query param.
      const orgIdForApi =
        selectedOrgIds && selectedOrgIds.length > 0
          ? selectedOrgIds.map(String).join(",")
          : undefined
      const apiMethods = getApiMethods(assetType, orgIdForApi)
      const response = await apiMethods.getAll()
      
      if (response.error) {
        dispatch(setAssetsError({ assetType, error: response.error, orgIds: selectedOrgIds }))
        dispatch(setAssets({ assetType, data: [], total: null, orgIds: selectedOrgIds }))
        setTotal(null)
      } else if (response.data) {
        // Capture total from API when present (paginated response)
        const apiTotal = (response as { total?: number }).total

        // Handle different response structures. Backend already filters by organization_id when we pass it.
        let rawData = response.data
        if (typeof rawData === 'object' && rawData !== null && !Array.isArray(rawData) && 'data' in rawData) {
          rawData = (rawData as any).data
        }
        const data = Array.isArray(rawData) ? rawData : []
        const totalToCache = typeof apiTotal === 'number' ? apiTotal : (data.length > 0 ? data.length : null)
        if (typeof apiTotal === 'number') setTotal(apiTotal)
        else setTotal(totalToCache)

        dispatch(setAssets({ assetType, data, total: totalToCache, orgIds: selectedOrgIds }))
      } else {
        setTotal(null)
        dispatch(setAssets({ assetType, data: [], total: null, orgIds: selectedOrgIds }))
      }
    } catch (err: any) {
      const errorMessage = err.message || "Failed to fetch assets"
      dispatch(setAssetsError({ assetType, error: errorMessage, orgIds: selectedOrgIds }))
      dispatch(setAssets({ assetType, data: [], total: null, orgIds: selectedOrgIds }))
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
      // Add organization_id if provided (numeric; backend expects organization_id)
      const orgIdToUse = selectedOrgIds?.length ? selectedOrgIds[0] : (orgId != null && orgId !== "" ? Number(orgId) : undefined)
      const dataWithOrg =
        orgIdToUse != null && !Number.isNaN(orgIdToUse)
          ? { ...createData, organization_id: orgIdToUse }
          : createData
      
      const response = await apiMethods.create(dataWithOrg)
      
      if (response.error) {
        setError(response.error)
        return null
      }

      if (response.data) {
        // Invalidate cache and refresh the list
        dispatch(invalidateCache({ assetType, orgIds: selectedOrgIds }))
        await fetchData(true)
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
        await fetchData(true)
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
      await fetchData(true)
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
    refetch: () => fetchData(true),
    create,
    update,
    remove,
    getOne,
  }
}

