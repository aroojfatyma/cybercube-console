"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useSettingsRbac } from "@/hooks/use-settings-rbac"

type SettingsAccessGuardProps = {
  allowed: boolean
  isLoading?: boolean
  redirectTo?: string
  children: React.ReactNode
}

/** Redirects to global settings home when the actor lacks page access. */
export function SettingsAccessGuard({
  allowed,
  isLoading = false,
  redirectTo = "/global-settings",
  children,
}: SettingsAccessGuardProps) {
  const router = useRouter()

  useEffect(() => {
    if (!isLoading && !allowed) {
      router.replace(redirectTo)
    }
  }, [allowed, isLoading, redirectTo, router])

  if (isLoading || !allowed) {
    return null
  }

  return <>{children}</>
}
