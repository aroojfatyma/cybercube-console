"use client"

import type React from "react"
import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { useAuth } from "@/contexts/auth-context"
import { useSubscriptionModuleAccess, hasPlatformAccess } from "@/hooks/use-subscription-module-access"
import { usePermissions } from "@/hooks/use-permissions"

export default function CubeSightLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const { isInternal } = usePermissions()
  const { allowedByProduct, isLoading: accessLoading } = useSubscriptionModuleAccess()

  useEffect(() => {
    document.title = "CyberCube | External Attack Surface Management"
  }, [])

  // Redirect to home only for client users who do not have CubeSight (EASM) access; internal users can access all
  useEffect(() => {
    if (authLoading || accessLoading || !isAuthenticated || isInternal) return
    if (!hasPlatformAccess(allowedByProduct, "EASM")) {
      router.replace("/")
    }
  }, [isAuthenticated, authLoading, accessLoading, isInternal, allowedByProduct, router])

  // Fetch organizations when navigating to cubesight route if not already present
  useEffect(() => {
    // Don't fetch if user is not authenticated yet
    if (authLoading || !isAuthenticated) {
      return
    }

    const fetchOrganizationsIfNeeded = async () => {
      // Check if organizations already exist in localStorage
      if (typeof window !== 'undefined') {
        const existingOrgs = localStorage.getItem('cybercube_organizations')
        if (existingOrgs) {
          try {
            const parsed = JSON.parse(existingOrgs)
            if (Array.isArray(parsed) && parsed.length > 0) {
              // Organizations already exist, no need to fetch
              return
            }
          } catch (error) {
            // Invalid data, fetch fresh
          }
        }
      }

      // Fetch organizations if not present
      try {
        const orgResponse = await apiClient.get<any[]>('/organizations')
        if (!orgResponse.error && orgResponse.data) {
          const organizations = extractArrayData(orgResponse)
          
          // Save organizations to localStorage in cubex-compatible format
          if (organizations.length > 0 && typeof window !== 'undefined') {
            localStorage.setItem('cybercube_organizations', JSON.stringify(organizations))
          }
        }
      } catch (orgError) {
        console.warn('Failed to fetch organizations on cubesight route:', orgError)
        // Don't block navigation if organization fetch fails
      }
    }

    fetchOrganizationsIfNeeded()
  }, [isAuthenticated, authLoading])

  if (!isInternal && (accessLoading || (isAuthenticated && !hasPlatformAccess(allowedByProduct, "EASM")))) {
    return null
  }

  return <>{children}</>
}
