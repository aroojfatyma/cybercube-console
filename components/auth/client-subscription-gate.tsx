"use client"

import { useEffect } from "react"
import { usePathname, useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { useClientActiveSubscription } from "@/hooks/use-client-active-subscription"
import { needsClientSubscriptionSelection } from "@/lib/client-active-subscription"

const PUBLIC_PATH_PREFIXES = ["/login", "/complete-invite", "/select-subscription"]

function isPublicPath(pathname: string | null): boolean {
  if (!pathname) return false
  return PUBLIC_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix))
}

interface ClientSubscriptionGateProps {
  children: React.ReactNode
}

/**
 * Client users with multiple subscriptions must pick an active subscription
 * before entering the app (modules and permissions are subscription-scoped).
 */
export function ClientSubscriptionGate({ children }: ClientSubscriptionGateProps) {
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const pathname = usePathname()
  const router = useRouter()
  const { isClientUser, isLoading, subscriptions } = useClientActiveSubscription()

  const isPublic = isPublicPath(pathname)

  useEffect(() => {
    if (authLoading || isLoading || !isAuthenticated || isPublic || !isClientUser) return
    if (subscriptions.length <= 1) return
    if (!needsClientSubscriptionSelection(subscriptions)) return
    const redirect = `${pathname ?? "/"}${typeof window !== "undefined" ? window.location.search : ""}`
    router.replace(`/select-subscription?redirect=${encodeURIComponent(redirect)}`)
  }, [
    authLoading,
    isAuthenticated,
    isClientUser,
    isLoading,
    isPublic,
    pathname,
    router,
    subscriptions,
  ])

  if (!isAuthenticated || isPublic) {
    return <>{children}</>
  }

  if (authLoading || (isClientUser && isLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (
    isClientUser &&
    subscriptions.length > 1 &&
    needsClientSubscriptionSelection(subscriptions)
  ) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return <>{children}</>
}
