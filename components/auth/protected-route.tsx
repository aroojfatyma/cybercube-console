"use client"

import { useEffect } from "react"
import { useRouter, usePathname } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { Loader2 } from "lucide-react"

interface ProtectedRouteProps {
  children: React.ReactNode
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { isAuthenticated, isLoading } = useAuth()
  const router = useRouter()
  const pathname = usePathname()

  // Allow login and complete-invite (authenticator setup) to render without authentication
  const isLoginPage = pathname?.startsWith('/login')
  const isCompleteInvitePage = pathname?.startsWith('/complete-invite')
  const isPublicRoute = isLoginPage || isCompleteInvitePage

  useEffect(() => {
    if (isPublicRoute) {
      return
    }

    if (!isLoading && !isAuthenticated) {
      // Save the current path to redirect back after login
      const currentPath = window.location.pathname + window.location.search
      router.push(`/login?redirect=${encodeURIComponent(currentPath)}`)
    }
  }, [isAuthenticated, isLoading, router, pathname, isPublicRoute])

  // Allow login and complete-invite to render immediately (no auth required)
  if (isPublicRoute) {
    return <>{children}</>
  }

  // Show loading state while checking authentication
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  // Don't render if not authenticated (will redirect)
  if (!isAuthenticated) {
    return null
  }

  return <>{children}</>
}

