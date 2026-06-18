"use client"

import type React from "react"
import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { usePlatformRbac } from "@/hooks/use-platform-rbac"
import { useSubscriptionModuleAccess } from "@/hooks/use-subscription-module-access"

const EASM_PRODUCT = "EASM" as const
const VENDOR_RISK_MODULE_KEY = "vendor_risk"

export default function VendorRiskRouteLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const { canAccessModule, isLoading: rbacLoading } = usePlatformRbac()
  const { allowedByProduct, isLoading: accessLoading } = useSubscriptionModuleAccess()

  const canViewVendorRisk = canAccessModule(EASM_PRODUCT, VENDOR_RISK_MODULE_KEY, allowedByProduct)
  const accessResolved = !accessLoading && !rbacLoading

  useEffect(() => {
    if (accessLoading || rbacLoading) return
    if (!canViewVendorRisk) {
      router.replace("/cubesight/dashboard")
    }
  }, [accessLoading, rbacLoading, canViewVendorRisk, router])

  // Keep sidebar/page shell mounted while RBAC loads (matches other CubeSight routes).
  if (accessResolved && !canViewVendorRisk) {
    return null
  }

  return <>{children}</>
}
