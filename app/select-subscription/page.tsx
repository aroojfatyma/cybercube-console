"use client"

import { useCallback, useEffect, useState } from "react"
import Image from "next/image"
import { useRouter, useSearchParams } from "next/navigation"
import { Loader2 } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { ClientSubscriptionSelection } from "@/components/client-subscription-selection"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useClientActiveSubscription } from "@/hooks/use-client-active-subscription"
import {
  getClientActiveSubscriptionId,
  needsClientSubscriptionSelection,
  setClientActiveSubscriptionId,
} from "@/lib/client-active-subscription"

export default function SelectSubscriptionPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const { subscriptions, isLoading, isClientUser } = useClientActiveSubscription()
  const [isContinuing, setIsContinuing] = useState(false)

  const redirectPath = searchParams?.get("redirect") || "/"

  useEffect(() => {
    if (authLoading) return
    if (!isAuthenticated) {
      router.replace(`/login?redirect=${encodeURIComponent("/select-subscription")}`)
    }
  }, [authLoading, isAuthenticated, router])

  useEffect(() => {
    if (authLoading || isLoading || !isAuthenticated || !isClientUser) return
    if (subscriptions.length <= 1) {
      const only = subscriptions[0]
      if (only) setClientActiveSubscriptionId(only.id)
      router.replace(redirectPath)
      return
    }
    if (!needsClientSubscriptionSelection(subscriptions)) {
      router.replace(redirectPath)
    }
  }, [
    authLoading,
    isAuthenticated,
    isClientUser,
    isLoading,
    redirectPath,
    router,
    subscriptions,
  ])

  const handleContinue = useCallback(
    (subscriptionId: number) => {
      setIsContinuing(true)
      setClientActiveSubscriptionId(subscriptionId)
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("cybercube-auth-sync"))
      }
      router.replace(redirectPath)
    },
    [redirectPath, router],
  )

  if (authLoading || isLoading || isContinuing) {
    return (
      <div className="flex min-h-screen items-center justify-center login-page-bg">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (!isClientUser) {
    router.replace(redirectPath)
    return null
  }

  return (
    <div className="min-h-screen login-page-bg">
      <div className="relative min-h-screen login-page-gradient">
        <main className="relative z-10 mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-14">
          <div className="mb-8 flex justify-center">
            <Image
              src="/cybercube-logo-console.svg"
              alt="CyberCube"
              width={180}
              height={40}
              priority
            />
          </div>
          <Card className="border-border/60 bg-card/95 shadow-xl backdrop-blur">
            <CardHeader className="space-y-2 text-center">
              <CardTitle className="text-xl sm:text-2xl">Choose a subscription</CardTitle>
              <p className="text-sm text-muted-foreground">
                Your account has access to multiple subscriptions. Pick which one you want to work
                in — modules, permissions, and credits follow this choice. You can switch later from
                the subscription bar.
              </p>
            </CardHeader>
            <CardContent>
              <ClientSubscriptionSelection
                subscriptions={subscriptions}
                initialSelectedId={getClientActiveSubscriptionId()}
                onContinue={handleContinue}
              />
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  )
}
