"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { usePermissions } from "@/hooks/use-permissions"
import { useSettingsRbac } from "@/hooks/use-settings-rbac"
import { Loader2 } from "lucide-react"
import { useOrganizations } from "@/hooks/use-organizations"
import { useAppDispatch } from "@/store/hooks"
import { clearDashboardCache } from "@/store/slices/dashboardSlice"
import { clearCacheByPattern } from "@/store/slices/apiCacheSlice"
import { SubscriptionWizard, type SubscriptionWizardState } from "@/components/subscription-wizard"
import { subscriptionProductCatalog } from "@/lib/subscription-product-catalog"
import { apiClient } from "@/lib/api-client"
import { updateCubeVisionCollectionsForSubscription } from "@/lib/cubevision/subscription-collections-api"
import { saveSubscriptionCustomizedReportSettings } from "@/lib/customized-reports-api"
import { toast } from "sonner"
import { useAuth } from "@/contexts/auth-context"

export default function NewSubscriptionPage() {
  const router = useRouter()
  const { user } = useAuth()
  const { canCreateSubscription } = usePermissions()
  const { isLoading: settingsRbacLoading } = useSettingsRbac()
  const { refetchOrganizations } = useOrganizations()
  const dispatch = useAppDispatch()

  useEffect(() => {
    if (settingsRbacLoading) return
    if (!canCreateSubscription) {
      router.replace("/global-settings/subscriptions")
    }
  }, [canCreateSubscription, settingsRbacLoading, router])

  if (settingsRbacLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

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
      slaTier,
      availableOrganizations,
      selectedCubeVisionCollectionIds,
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
    if (prodState.CubeVISION?.enabled) platformAccess.push("CUBEVISION")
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
        // Create as draft first so organizations, modules, credits, and policy can be configured
        // before the lifecycle status is finalized by activation/expiry logic.
        status: "draft",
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

      if (prodState.CubeX?.enabled && prodState.CubeX.modules.customized_reports) {
        try {
          await saveSubscriptionCustomizedReportSettings(
            subscriptionId,
            state.selectedCustomizedReportTemplateId,
          )
        } catch (err: any) {
          toast.error(err?.message || "Failed to save customized report template")
          return
        }
      }

      if (prodState.CubeVISION?.enabled) {
        try {
          await updateCubeVisionCollectionsForSubscription(subscriptionId, selectedCubeVisionCollectionIds)
        } catch (err: any) {
          const errorMsg = err?.response?.data?.message || err?.message || "Failed to assign CubeVISION collections"
          toast.warning(
            `Subscription created, but CubeVISION collections could not be assigned: ${
              Array.isArray(errorMsg) ? errorMsg.join(". ") : errorMsg
            }. You can update them from the subscription details page.`,
          )
        }
      }

      try {
        await apiClient.put(`/subscriptions/${subscriptionId}/policy`, {
          startDate: termStart,
          endDate: termEnd,
          slaTier,
        })
      } catch (err: any) {
        const errorMsg = err?.response?.data?.message || err?.message || "Failed to set policy"
        toast.error(Array.isArray(errorMsg) ? errorMsg.join(". ") : errorMsg)
      }

      const creditTypeByKey: Record<string, string> = {
        cubesight_user_seats: "user_seats",
        cubesight_issues_rescan: "issues_rescan",
        cubesight_tprm_vendors: "tprm_vendors",
        cubesight_vvip_monitoring: "vvip_profile",
        cubesight_dns_monitors: "dns_monitors",
        cubesight_uptime_monitors: "uptime_monitors",
        cubex_takedown: "takedown",
        cubex_custom_analysis: "custom_analysis",
        cubex_keywords: "cubex_keywords",
      }
      const allocations = Object.entries(credits).map(([key, a]) => ({
        creditType: creditTypeByKey[key] ?? key,
        allocated: Math.max(0, a.value ?? 0),
      }))
      try {
        await apiClient.put(`/subscriptions/${subscriptionId}/credits`, { allocations })
      } catch (err: any) {
        const errorMsg = err?.response?.data?.message || err?.message || "Failed to set credit limits"
        toast.error(Array.isArray(errorMsg) ? errorMsg.join(". ") : errorMsg)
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
      dispatch(clearCacheByPattern({ pattern: "/api/subscriptions" }))
      refetchOrganizations()
      dispatch(clearDashboardCache())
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
