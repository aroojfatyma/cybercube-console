"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useActorRbac } from "@/hooks/use-actor-rbac"
import { useCubeIntelRbac } from "@/hooks/use-cubeintel-rbac"

type Props = {
  allowed: boolean
  isLoading?: boolean
  redirectTo?: string
  children: React.ReactNode
}

function CubeIntelPermissionGuard({
  allowed,
  isLoading = false,
  redirectTo = "/cubeintel/dashboard",
  children,
}: Props) {
  const router = useRouter()

  useEffect(() => {
    if (!isLoading && !allowed) {
      router.replace(redirectTo)
    }
  }, [allowed, isLoading, redirectTo, router])

  if (isLoading || !allowed) return null
  return <>{children}</>
}

export function CubeIntelManageClaimsGuard({
  children,
  redirectTo = "/cubeintel/adversary-claims",
}: {
  children: React.ReactNode
  redirectTo?: string
}) {
  const { isLoading } = useActorRbac()
  const { canManageAdversaryClaims } = useCubeIntelRbac()
  return (
    <CubeIntelPermissionGuard
      allowed={canManageAdversaryClaims}
      isLoading={isLoading}
      redirectTo={redirectTo}
    >
      {children}
    </CubeIntelPermissionGuard>
  )
}

export function CubeIntelEditorialGuard({
  children,
  redirectTo = "/cubeintel/dashboard",
}: {
  children: React.ReactNode
  redirectTo?: string
}) {
  const { isLoading } = useActorRbac()
  const { canViewEditorial } = useCubeIntelRbac()
  return (
    <CubeIntelPermissionGuard
      allowed={canViewEditorial}
      isLoading={isLoading}
      redirectTo={redirectTo}
    >
      {children}
    </CubeIntelPermissionGuard>
  )
}

export function CubeIntelSyncNewsGuard({
  children,
  redirectTo = "/cubeintel/news",
}: {
  children: React.ReactNode
  redirectTo?: string
}) {
  const { isLoading } = useActorRbac()
  const { canSyncNews } = useCubeIntelRbac()
  return (
    <CubeIntelPermissionGuard
      allowed={canSyncNews}
      isLoading={isLoading}
      redirectTo={redirectTo}
    >
      {children}
    </CubeIntelPermissionGuard>
  )
}

export function CubeIntelManageIntegrationsGuard({
  children,
  redirectTo = "/cubeintel/integrations",
}: {
  children: React.ReactNode
  redirectTo?: string
}) {
  const { isLoading } = useActorRbac()
  const { canManageIntegrations } = useCubeIntelRbac()
  return (
    <CubeIntelPermissionGuard
      allowed={canManageIntegrations}
      isLoading={isLoading}
      redirectTo={redirectTo}
    >
      {children}
    </CubeIntelPermissionGuard>
  )
}
