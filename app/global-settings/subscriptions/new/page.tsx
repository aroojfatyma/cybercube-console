"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { usePermissions } from "@/hooks/use-permissions"
import { SubscriptionWizard, type SubscriptionWizardState } from "@/components/subscription-wizard"
import { subscriptionProductCatalog } from "@/lib/subscription-product-catalog"
import { apiClient } from "@/lib/api-client"
import { toast } from "sonner"
import { useAuth } from "@/contexts/auth-context"

export default function NewSubscriptionPage() {
  const router = useRouter()
  const { user } = useAuth()
  const { canCreateSubscription } = usePermissions()

  useEffect(() => {
    if (!canCreateSubscription) {
      router.replace("/global-settings/subscriptions")
    }
  }, [canCreateSubscription, router])

  if (!canCreateSubscription) {
    return null
  }

  const handleSaveCreate = async (state: SubscriptionWizardState, activate: boolean) => {
    const {
      subscriptionName: name,
      orgs: stateOrgs,
      productState: prodState,
      creditAllocations: credits,
      termStart,
      termEnd,
      autoRenew,
      graceDays,
      slaTier,
      availableOrganizations,
    } = state

    if (!name.trim()) {
      toast.error("Subscription name is required")
      return
    }
    if (stateOrgs.length === 0) {
      toast.error("At least one organization is required")
      return
    }
    if (!termStart || !termEnd) {
      toast.error("Start date and end date are required")
      return
    }
    if (new Date(termStart) >= new Date(termEnd)) {
      toast.error("End date must be after start date")
      return
    }

    const firstOrg = stateOrgs[0]
    let orgId: number | null = null
    if (typeof firstOrg.id === "number") {
      orgId = firstOrg.id
    } else if (typeof firstOrg.id === "string" && !firstOrg.id.startsWith("org-")) {
      orgId = Number(firstOrg.id)
    } else {
      const found = availableOrganizations.find((o) => (o.brandName || o.brand_name || o.name) === firstOrg.name)
      if (found) orgId = found.id || found.organization_id || found.org_id || null
    }
    if (!orgId) {
      toast.error("Could not find organization ID. Please select a valid organization.")
      return
    }

    const platformAccess: string[] = []
    if (prodState.CubeSight?.enabled) platformAccess.push("EASM")
    if (prodState.CubeX?.enabled) platformAccess.push("DRP")
    if (prodState.CubeIntel?.enabled) platformAccess.push("CUBEINTEL")
    if (platformAccess.length === 0) {
      toast.error("At least one product must be enabled")
      return
    }

    const totalSeats = credits["cubesight_user_seats"]?.value ?? 0
    const numberOfUsers = totalSeats || 1
    const createdBy = user?.id ? Number(user.id) : 1

    try {
      const response = await apiClient.post("/subscriptions", {
        subscriptionName: name.trim(),
        organizationId: orgId,
        startDate: termStart,
        endDate: termEnd,
        platformAccess,
        numberOfUsers,
        createdBy,
      })
      if (response.error) {
        toast.error(response.error)
        return
      }
      const subscriptionId = response.data?.id || response.data?.data?.id
      if (!subscriptionId) {
        toast.error("Subscription created but could not get ID")
        return
      }

      const orgIdsRaw = stateOrgs
        .map((org): number | null => {
          if (typeof org.id === "number") return org.id
          if (typeof org.id === "string") {
            const n = Number(org.id)
            if (!Number.isNaN(n)) return n
          }
          const found = availableOrganizations.find((o) => (o.brandName || o.brand_name || o.name) === org.name)
          const id = found?.id ?? found?.organization_id ?? found?.org_id
          return id != null ? Number(id) : null
        })
        .filter((id): id is number => id != null && !Number.isNaN(id))
      const orgIds = [...new Set(orgIdsRaw)]
      if (orgIds.length > 0) {
        try {
          await apiClient.post(`/subscriptions/${subscriptionId}/organizations`, { organizationIds: orgIds })
        } catch (err: any) {
          const errorMsg = err?.response?.data?.message || err?.message || "Failed to attach organizations"
          toast.error(Array.isArray(errorMsg) ? errorMsg.join(". ") : errorMsg)
          return
        }
      }

      const modulesRaw = Object.entries(prodState)
        .filter(([, s]) => s.enabled)
        .map(([productName, s]) => {
          const config = subscriptionProductCatalog.find((p) => p.name === productName)
          return {
            product: config?.product ?? "EASM",
            subModules: Object.entries(s.modules)
              .filter(([, en]) => en)
              .map(([key]) => key),
          }
        })
      const modules = Array.from(
        new Map(modulesRaw.map((m) => [m.product, m])).values(),
      )
      if (modules.length > 0) {
        try {
          await apiClient.put(`/subscriptions/${subscriptionId}/modules`, { modules })
        } catch (err: any) {
          const errorMsg = err?.response?.data?.message || err?.message || "Failed to set modules"
          toast.error(Array.isArray(errorMsg) ? errorMsg.join(". ") : errorMsg)
          return
        }
      }

      try {
        await apiClient.put(`/subscriptions/${subscriptionId}/policy`, {
          startDate: termStart,
          endDate: termEnd,
          autoRenew,
          graceDays: parseInt(graceDays) || 14,
          slaTier,
        })
      } catch (err: any) {
        const errorMsg = err?.response?.data?.message || err?.message || "Failed to set policy"
        toast.error(Array.isArray(errorMsg) ? errorMsg.join(". ") : errorMsg)
      }

      const creditAllocationsToSend = Object.entries(credits)
        .filter(([, a]) => a.value > 0)
        .map(([key, a]) => {
          const isCubeSight = key.includes("cubesight")
          const isCubeX = key.includes("cubex")
          const product = isCubeSight ? "EASM" : isCubeX ? "DRP" : "CUBEINTEL"
          let creditType = "user_seats"
          if (key.includes("issues_rescan")) creditType = "issues_rescan"
          else if (key.includes("third_party")) creditType = "third_party_watchlist"
          else if (key.includes("vvip")) creditType = "vvip_profile"
          else if (key.includes("takedown")) creditType = "takedown"
          else if (key.includes("custom_analysis")) creditType = "custom_analysis"
          return {
            product,
            creditType,
            quantity: a.value,
            unit: key.includes("seats") ? "seats" : "credits",
            reason: a.reason || "initial_allocation",
          }
        })
      if (creditAllocationsToSend.length > 0) {
        try {
          await apiClient.post(`/subscriptions/${subscriptionId}/credits/allocate`, {
            allocations: creditAllocationsToSend,
          })
        } catch (err: any) {
          const errorMsg = err?.response?.data?.message || err?.message || "Failed to allocate credits"
          toast.error(Array.isArray(errorMsg) ? errorMsg.join(". ") : errorMsg)
        }
      }

      if (activate) {
        try {
          await apiClient.post(`/subscriptions/${subscriptionId}/activate`)
        } catch (err: any) {
          const errorMsg = err?.response?.data?.message || err?.message || "Failed to activate"
          toast.warning(`Subscription created but activation failed: ${Array.isArray(errorMsg) ? errorMsg.join(". ") : errorMsg}. You can activate it manually.`)
        }
      }

      toast.success(activate ? "Subscription created and activated successfully" : "Subscription created successfully")
      router.push(`/global-settings/subscriptions/${subscriptionId}`)
    } catch (err: any) {
      const errorMsg = err?.response?.data?.message || err?.message || "Failed to create subscription"
      toast.error(Array.isArray(errorMsg) ? errorMsg.join(". ") : errorMsg)
    }
  }

  return (
    <SubscriptionWizard
      mode="create"
      onCancel={() => router.push("/global-settings/subscriptions")}
      onSaveCreate={handleSaveCreate}
    />
  )
}
