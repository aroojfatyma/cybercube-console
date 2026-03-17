"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { apiClient } from "@/lib/api-client"

/**
 * Renders children only for internal users. Client users are redirected to the given path.
 */
export function InternalOnlyGuard({
  children,
  redirectTo = "/cubesight/findings",
}: {
  children: React.ReactNode
  redirectTo?: string
}) {
  const router = useRouter()
  const [allowed, setAllowed] = useState<boolean | null>(null)

  useEffect(() => {
    let cancelled = false
    apiClient.get<{ userType?: string }>("/auth/profile").then((res) => {
      if (cancelled) return
      const userType = (res.data as { userType?: string })?.userType ?? ""
      const isInternal = String(userType).toLowerCase() === "internal"
      if (!isInternal) {
        router.replace(redirectTo)
        return
      }
      setAllowed(true)
    })
    return () => { cancelled = true }
  }, [redirectTo, router])

  if (allowed !== true) return null
  return <>{children}</>
}
