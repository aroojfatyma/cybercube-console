"use client"

import type React from "react"
import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { usePermissions } from "@/hooks/use-permissions"
import { useSubscriptionModuleAccess, isModuleAllowed } from "@/hooks/use-subscription-module-access"

const EASM_PRODUCT = "EASM" as const
const VENDOR_RISK_MODULE_KEY = "vendor_risk"

export default function VendorRiskRouteLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const { isInternal } = usePermissions()
  const { allowedByProduct, isLoading: accessLoading } = useSubscriptionModuleAccess()

  useEffect(() => {
    if (isInternal || accessLoading) return
    if (!isModuleAllowed(allowedByProduct, EASM_PRODUCT, VENDOR_RISK_MODULE_KEY)) {
      router.replace("/cubesight/dashboard")
    }
  }, [isInternal, accessLoading, allowedByProduct, router])

  if (
    !isInternal &&
    (accessLoading || !isModuleAllowed(allowedByProduct, EASM_PRODUCT, VENDOR_RISK_MODULE_KEY))
  ) {
    return null
  }

  return <>{children}</>
}
