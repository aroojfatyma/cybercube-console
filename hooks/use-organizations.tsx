"use client"

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react"
import type { IssueScanResult, ScanReport } from "@/types/scan"
import { BACKEND_MODE } from "@/src/config/featureFlags"
import { loadMockOrganizations, queueMockScan } from "@/src/services/mockClient"

const STORAGE_KEY = "easm.organizations"
const SELECTED_STORAGE_KEY = "easm.selectedOrganization"
export const ALL_ORGS_VALUE = "__all__"

type ScanStatus = "Idle" | "Running" | "Completed"

export type Organization = {
  id: string
  name: string
  primaryDomain?: string
  industry: string
  primaryContact: string
  tier: string
  assets: number
  criticalIssues: number
  status: "Active" | "Monitored" | "Paused"
  createdAt: string
  lastAssetScan?: string
  lastIssueScan?: string
  assetScanStatus: ScanStatus
  issueScanStatus: ScanStatus
  lastAssetScanResult?: ScanReport
  lastIssueScanResult?: IssueScanResult
  scanHistory?: { id: string; type: "assets" | "issues"; queuedAt: string }[]
}

type OrganizationInput = {
  name: string
  primaryDomain: string
  industry: string
  primaryContact: string
  tier: string
}

type OrganizationsContextValue = {
  organizations: Organization[]
  selectedOrganization: Organization | undefined
  selectedOrganizationId: string | null
  addOrganization: (input: OrganizationInput) => Organization
  importAssets: (orgId: string, assets: number) => void
  triggerScan: (orgId: string, type: "assets" | "issues") => Promise<ScanReport | undefined>
  selectOrganization: (orgId: string) => void
}

const defaultOrganizations: Organization[] = BACKEND_MODE === "mock" ? loadMockOrganizations() : []

const generateId = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  return Math.random().toString(36).slice(2)
}

const OrganizationsContext = createContext<OrganizationsContextValue | undefined>(undefined)

function useProvideOrganizations(): OrganizationsContextValue {
  const [organizations, setOrganizations] = useState<Organization[]>(defaultOrganizations)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState<string | null>(null)

  useEffect(() => {
    if (typeof window === "undefined") return
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as Organization[]
        const hydrated = parsed.map((org) => ({
          ...org,
          assets: org.assets ?? 0,
          criticalIssues: org.criticalIssues ?? 0,
          status: org.status ?? "Active",
          assetScanStatus: org.assetScanStatus ?? "Idle",
          issueScanStatus: org.issueScanStatus ?? "Idle",
          scanHistory: org.scanHistory ?? [],
        }))
        setOrganizations(hydrated)
      } catch (error) {
        console.error("Failed to parse stored organizations", error)
      }
    }
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(organizations))
  }, [organizations])

  useEffect(() => {
    if (typeof window === "undefined") return
    const stored = window.localStorage.getItem(SELECTED_STORAGE_KEY)
    if (stored) {
      setSelectedOrganizationId(stored)
    }
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return
    if (selectedOrganizationId) {
      window.localStorage.setItem(SELECTED_STORAGE_KEY, selectedOrganizationId)
    } else {
      window.localStorage.removeItem(SELECTED_STORAGE_KEY)
    }
  }, [selectedOrganizationId])

  useEffect(() => {
    if (!selectedOrganizationId && organizations.length > 0) {
      setSelectedOrganizationId(organizations[0].id)
    }
    if (selectedOrganizationId && !organizations.some((org) => org.id === selectedOrganizationId)) {
      setSelectedOrganizationId(organizations[0]?.id ?? null)
    }
  }, [organizations, selectedOrganizationId])

  const addOrganization = useCallback((input: OrganizationInput) => {
    const newOrg: Organization = {
      id: generateId(),
      name: input.name,
      primaryDomain: input.primaryDomain,
      industry: input.industry,
      primaryContact: input.primaryContact,
      tier: input.tier,
      assets: 0,
      criticalIssues: 0,
      status: "Active",
      createdAt: new Date().toISOString(),
      assetScanStatus: "Idle",
      issueScanStatus: "Idle",
    }
    setOrganizations((prev) => [newOrg, ...prev])
    setSelectedOrganizationId(newOrg.id)
    return newOrg
  }, [])

  const importAssets = useCallback((orgId: string, assets: number) => {
    if (assets <= 0) return
    setOrganizations((prev) =>
      prev.map((org) =>
        org.id === orgId
          ? {
              ...org,
              assets: org.assets + assets,
              assetScanStatus: org.assetScanStatus === "Running" ? "Running" : "Completed",
            }
          : org,
      ),
    )
  }, [])

  const triggerScan = useCallback(
    async (orgId: string, type: "assets" | "issues") => {
      const target = organizations.find((org) => org.id === orgId)
      if (!target) throw new Error("Organization not found.")
      const timestamp = new Date().toISOString()
      const domain = target.primaryDomain ?? "example.com"
      const scanEvent = { id: generateId(), type, queuedAt: timestamp }

      setOrganizations((prev) =>
        prev.map((org) => {
          if (org.id !== orgId) return org
          if (type === "assets") {
            return {
              ...org,
              assetScanStatus: "Running",
              lastAssetScan: timestamp,
              scanHistory: [...(org.scanHistory ?? []), scanEvent],
            }
          }
          return {
            ...org,
            issueScanStatus: "Running",
            lastIssueScan: timestamp,
            scanHistory: [...(org.scanHistory ?? []), scanEvent],
          }
        }),
      )

      try {
        const report = await queueMockScan({ type, organizationId: orgId, domain })

        setOrganizations((prev) =>
          prev.map((org) => {
            if (org.id !== orgId) return org
            if (type === "assets") {
              const completionTimestamp = (report as ScanReport | undefined)?.scanTimestamp ?? timestamp
              const criticalIssues = report
                ? report.issues.filter((issue) => issue.severity === "Critical" || issue.severity === "High").length
                : org.criticalIssues
              const assetsCount = report ? report.subdomains.length : org.assets
              return {
                ...org,
                assetScanStatus: "Completed",
                assets: Math.max(org.assets, assetsCount),
                criticalIssues,
                lastAssetScanResult: report ?? org.lastAssetScanResult,
                lastAssetScan: completionTimestamp,
              }
            }
            const issueResult = report as IssueScanResult | undefined
            const completionTimestamp = issueResult?.scanTimestamp ?? issueResult?.completedAt ?? timestamp
            const criticalIssues = issueResult
              ? issueResult.issues.filter((issue) => issue.severity === "Critical" || issue.severity === "High").length
              : org.criticalIssues
            return {
              ...org,
              issueScanStatus: "Completed",
              criticalIssues,
              lastIssueScanResult: issueResult ?? org.lastIssueScanResult,
              lastIssueScan: completionTimestamp,
            }
          }),
        )

        return report
      } catch (error) {
        setOrganizations((prev) =>
          prev.map((org) => {
            if (org.id !== orgId) return org
            if (type === "assets") {
              return { ...org, assetScanStatus: "Idle" }
            }
            return { ...org, issueScanStatus: "Idle" }
          }),
        )
        throw error
      }
    },
    [organizations],
  )

  const selectOrganization = useCallback(
    (orgId: string) => {
      if (orgId === ALL_ORGS_VALUE) {
        setSelectedOrganizationId(null)
        return
      }
      if (organizations.some((org) => org.id === orgId)) {
        setSelectedOrganizationId(orgId)
      }
    },
    [organizations],
  )

  const selectedOrganization = useMemo(
    () => organizations.find((org) => org.id === selectedOrganizationId),
    [organizations, selectedOrganizationId],
  )

  return {
    organizations,
    selectedOrganization,
    selectedOrganizationId,
    addOrganization,
    importAssets,
    triggerScan,
    selectOrganization,
  }
}

export function OrganizationsProvider({ children }: { children: ReactNode }) {
  const value = useProvideOrganizations()
  return <OrganizationsContext.Provider value={value}>{children}</OrganizationsContext.Provider>
}

export function useOrganizations() {
  const context = useContext(OrganizationsContext)
  if (!context) {
    throw new Error("useOrganizations must be used within an OrganizationsProvider")
  }
  return context
}
