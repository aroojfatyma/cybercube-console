"use client"

import { useCallback, useEffect, useState } from "react"
import Image from "next/image"
import { useRouter, useSearchParams } from "next/navigation"
import { Layers, Loader2 } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { ClientSubscriptionSelection } from "@/components/client-subscription-selection"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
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
  const { subscriptions, isLoading, isEnriching, isClientUser } = useClientActiveSubscription()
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
    if (subscriptions.length === 0) return
    if (subscriptions.length === 1) {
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

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center login-page-bg">
        <div className="relative min-h-screen w-full login-page-gradient">
          <div className="flex min-h-screen items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        </div>
      </div>
    )
  }

  if (!isClientUser && !isLoading) {
    router.replace(redirectPath)
    return null
  }

  return (
    <div className="min-h-screen login-page-bg">
      <div className="relative min-h-screen login-page-gradient">
        <div className="radar-scan-bg">
          <div className="radar-blips" />
        </div>

        <main className="relative z-10 mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-6 py-10 sm:py-14">
          <div className="mb-8 flex flex-col items-center text-center">
            <Image
              src="/cybercube-logo-console.svg"
              alt="CyberCube"
              width={180}
              height={40}
              priority
              className="mb-5"
            />
            <p className="text-[10px] font-semibold uppercase tracking-[0.35em] text-muted-foreground">
              Workspace setup
            </p>
          </div>

          <Card className="border-border/50 bg-card/85 shadow-2xl backdrop-blur-md">
            <CardHeader className="space-y-4 border-b border-border/40 pb-5 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
                <Layers className="h-5 w-5" />
              </div>
              <div className="space-y-2">
                <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                  Choose your subscription
                </h1>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Your account has access to{" "}
                  <span className="font-medium text-foreground">
                    {subscriptions.length > 0 ? subscriptions.length : "multiple"}
                  </span>{" "}
                  subscriptions. Select the workspace you want to use — you can switch later from
                  the home page.
                </p>
              </div>
            </CardHeader>
            <CardContent className="pt-6">
              <ClientSubscriptionSelection
                subscriptions={subscriptions}
                initialSelectedId={getClientActiveSubscriptionId()}
                isLoading={isLoading}
                isEnriching={isEnriching}
                continueLabel={isContinuing ? "Opening console…" : "Continue to console"}
                onContinue={handleContinue}
              />
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  )
}
