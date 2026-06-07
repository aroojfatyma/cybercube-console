"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useActorRbac } from "@/hooks/use-actor-rbac"
import { useCubeSightRbac } from "@/hooks/use-cubesight-rbac"

type CubeSightPermissionGuardProps = {
  /** When true, user must have this platform action permission. */
  allowed: boolean
  isLoading?: boolean
  redirectTo?: string
  children: React.ReactNode
}

/** Redirects when the actor lacks a CubeSight permission (after profile RBAC loads). */
export function CubeSightPermissionGuard({
  allowed,
  isLoading = false,
  redirectTo = "/cubesight/dashboard",
  children,
}: CubeSightPermissionGuardProps) {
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

/** Route guard: requires `canCreateIssue`. */
export function CubeSightCreateIssueGuard({
  children,
  redirectTo = "/cubesight/findings",
}: {
  children: React.ReactNode
  redirectTo?: string
}) {
  const { isLoading } = useActorRbac()
  const { canCreateIssue } = useCubeSightRbac()
  return (
    <CubeSightPermissionGuard allowed={canCreateIssue} isLoading={isLoading} redirectTo={redirectTo}>
      {children}
    </CubeSightPermissionGuard>
  )
}

/** Route guard: requires `canAddAsset`. */
export function CubeSightAddAssetGuard({
  children,
  redirectTo = "/cubesight/assets",
}: {
  children: React.ReactNode
  redirectTo?: string
}) {
  const { isLoading } = useActorRbac()
  const { canAddAsset } = useCubeSightRbac()
  return (
    <CubeSightPermissionGuard allowed={canAddAsset} isLoading={isLoading} redirectTo={redirectTo}>
      {children}
    </CubeSightPermissionGuard>
  )
}

/** Route guard: requires `canEditAsset`. */
export function CubeSightEditAssetGuard({
  children,
  redirectTo = "/cubesight/assets",
}: {
  children: React.ReactNode
  redirectTo?: string
}) {
  const { isLoading } = useActorRbac()
  const { canEditAsset } = useCubeSightRbac()
  return (
    <CubeSightPermissionGuard allowed={canEditAsset} isLoading={isLoading} redirectTo={redirectTo}>
      {children}
    </CubeSightPermissionGuard>
  )
}

/** Route guard: requires `canCreateRemediation`. */
export function CubeSightCreateRemediationGuard({
  children,
  redirectTo = "/cubesight/remediation",
}: {
  children: React.ReactNode
  redirectTo?: string
}) {
  const { isLoading } = useActorRbac()
  const { canCreateRemediation } = useCubeSightRbac()
  return (
    <CubeSightPermissionGuard allowed={canCreateRemediation} isLoading={isLoading} redirectTo={redirectTo}>
      {children}
    </CubeSightPermissionGuard>
  )
}

/** Route guard: requires `canEditIssue`. */
export function CubeSightEditIssueGuard({
  children,
  redirectTo,
}: {
  children: React.ReactNode
  redirectTo?: string
}) {
  const { isLoading } = useActorRbac()
  const { canEditIssue } = useCubeSightRbac()
  return (
    <CubeSightPermissionGuard
      allowed={canEditIssue}
      isLoading={isLoading}
      redirectTo={redirectTo ?? "/cubesight/findings"}
    >
      {children}
    </CubeSightPermissionGuard>
  )
}
