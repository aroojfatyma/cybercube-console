"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useActorRbac } from "@/hooks/use-actor-rbac"
import { useCubeVisionRbac } from "@/hooks/use-cubevision-rbac"

type Props = {
  allowed: boolean
  isLoading?: boolean
  redirectTo?: string
  children: React.ReactNode
}

function CubeVisionPermissionGuard({
  allowed,
  isLoading = false,
  redirectTo = "/cubevision/dashboard",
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

export function CubeVisionManageCollectionsGuard({
  children,
  redirectTo = "/cubevision/collections",
}: {
  children: React.ReactNode
  redirectTo?: string
}) {
  const { isLoading } = useActorRbac()
  const { canManageCollections } = useCubeVisionRbac()
  return (
    <CubeVisionPermissionGuard
      allowed={canManageCollections}
      isLoading={isLoading}
      redirectTo={redirectTo}
    >
      {children}
    </CubeVisionPermissionGuard>
  )
}
