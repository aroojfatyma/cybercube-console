"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useRouter, useParams } from "next/navigation"
import { usePermissions } from "@/hooks/use-permissions"
import { SubscriptionWizard, type SubscriptionWizardState, type OrgEntry } from "@/components/subscription-wizard"
import { subscriptionProductCatalog } from "@/lib/subscription-product-catalog"
import { extractDomainsFromRawData } from "@/lib/api-utils"
import { apiClient } from "@/lib/api-client"
import { toast } from "sonner"
import { Loader2 } from "lucide-react"

interface SubscriptionDetail {
  id?: string | number
  subscriptionName?: string
  name?: string
  startDate?: string
  endDate?: string
  termStart?: string
  termEnd?: string
  platformAccess?: string[]
  numberOfUsers?: number
  status?: string
  autoRenew?: boolean
  graceDays?: number | string
  slaTier?: string
  rateLimit?: string
  organization?: {
    id?: number
    name?: string
    brandName?: string
    brand_name?: string
    rawData?: any
  }
  orgs?: Array<{ id?: number; name?: string; domains?: string[] }>
  moduleAccesses?: Array<{ product?: string; subModules?: string[] }>
}

const creditGroups = [
  {
    group: "CubeSight (EASM) Credits",
    credits: [
      { key: "cubesight_issues_rescan" },
      { key: "cubesight_third_party_monitoring" },
      { key: "cubesight_vvip_monitoring" },
      { key: "cubesight_user_seats" },
    ],
  },
  {
    group: "CubeX (DRP) Credits",
    credits: [
      { key: "cubex_takedown" },
      { key: "cubex_custom_analysis" },
    ],
  },
]

const defaultCreditAllocations = () =>
  creditGroups.reduce<Record<string, { value: number; reason: string }>>((acc, group) => {
    group.credits.forEach((credit) => {
      acc[credit.key] = { value: 0, reason: "initial_allocation" }
    })
    return acc
  }, {})

/** Map API credit balances to wizard creditAllocations keys */
function creditBalancesToAllocations(
  balances: Array<{ product?: string; creditType?: string; balance?: number; unit?: string }> | undefined,
  numberOfUsers?: number,
): Record<string, { value: number; reason: string }> {
  const out = defaultCreditAllocations()
  if (!Array.isArray(balances)) return out
  const keyMap: Record<string, string> = {
    "EASM:issues_rescan": "cubesight_issues_rescan",
    "EASM:third_party_watchlist": "cubesight_third_party_monitoring",
    "EASM:vvip_profile": "cubesight_vvip_monitoring",
    "EASM:user_seats": "cubesight_user_seats",
    "DRP:takedown": "cubex_takedown",
    "DRP:custom_analysis": "cubex_custom_analysis",
  }
  balances.forEach((b) => {
    const product = b.product ?? ""
    const creditType = b.creditType ?? ""
    const key = keyMap[`${product}:${creditType}`]
    if (key && typeof b.balance === "number") {
      out[key] = { value: Math.max(0, b.balance), reason: "initial_allocation" }
    }
  })
  if (typeof numberOfUsers === "number" && numberOfUsers > 0 && out["cubesight_user_seats"].value === 0) {
    out["cubesight_user_seats"] = { value: numberOfUsers, reason: "initial_allocation" }
  }
  return out
}

function buildProductStateFromModuleAccesses(moduleAccesses: Array<{ product?: string; subModules?: string[] }> | undefined) {
  const base = Object.fromEntries(
    subscriptionProductCatalog.map((product) => [
      product.name,
      {
        enabled: false,
        expanded: product.name === "CubeX",
        modules: product.modules.reduce<Record<string, boolean>>((acc, m) => {
          acc[m.key] = false
          return acc
        }, {}),
      },
    ]),
  )
  if (!moduleAccesses?.length) return base
  moduleAccesses.forEach((ma: any) => {
    const productName =
      ma.product === "EASM" ? "CubeSight" : ma.product === "DRP" ? "CubeX" : ma.product === "CUBEINTEL" ? "CubeIntel" : ma.product ?? ""
    if (base[productName]) {
      base[productName].enabled = true
      if (ma.subModules && Array.isArray(ma.subModules)) {
        ma.subModules.forEach((subModule: string) => {
          if (Object.prototype.hasOwnProperty.call(base[productName].modules, subModule)) {
            base[productName].modules[subModule] = true
          }
        })
      }
    }
  })
  return base
}

export default function EditSubscriptionPage() {
  const router = useRouter()
  const params = useParams()
  const { canEditSubscription } = usePermissions()
  const id = params?.id as string
  const [initialData, setInitialData] = useState<Partial<SubscriptionWizardState> | null>(null)
  const [status, setStatus] = useState<string>("Draft")
  const [isLoadingSub, setIsLoadingSub] = useState(true)
  const initialNumberOfUsersRef = useRef<number | null>(null)

  useEffect(() => {
    if (!canEditSubscription) {
      router.replace("/global-settings/subscriptions")
    }
  }, [canEditSubscription, router])

  const fetchSubscriptionAndOrgs = useCallback(async () => {
    if (!id) return
    setIsLoadingSub(true)
    try {
      const [subRes, orgsRes, creditsRes] = await Promise.all([
        apiClient.get<SubscriptionDetail>(`/subscriptions/${id}`),
        apiClient.get<unknown>(`/subscriptions/${id}/organizations`),
        apiClient.get<unknown[]>(`/subscriptions/${id}/credits/balances`),
      ])
      if (subRes.error || !subRes.data) {
        toast.error(subRes.error || "Failed to load subscription")
        router.push("/global-settings/subscriptions")
        return
      }
      const sub = subRes.data
      setStatus(sub.status || "Draft")

      let orgsList: OrgEntry[] = []
      const subOrgs = sub.orgs || []
      if (sub.organization) {
        const domainsFromRaw = sub.organization.rawData
          ? extractDomainsFromRawData(sub.organization.rawData)
          : []
        orgsList = [
          {
            id: String(sub.organization.id ?? ""),
            name: sub.organization.brandName || sub.organization.brand_name || sub.organization.name || "Unnamed",
            domains: domainsFromRaw,
            sharedApproved: false,
          },
        ]
      }
      const orgsApi = orgsRes.data
      const domainsFromOrg = (o: any): string[] => {
        if (Array.isArray(o.domains)) {
          return o.domains.map((d: any) => (typeof d === "string" ? d : (d?.name ?? d?.domain ?? ""))).filter(Boolean)
        }
        if (o.rawData) return extractDomainsFromRawData(o.rawData)
        return []
      }
      if (Array.isArray(orgsApi) && orgsApi.length > 0) {
        orgsList = orgsApi.map((o: any) => ({
          id: String(o.id ?? o.organization_id ?? o.org_id ?? ""),
          name: o.brandName ?? o.brand_name ?? o.name ?? "Unnamed",
          domains: domainsFromOrg(o),
          sharedApproved: false,
        }))
      } else if (subOrgs.length > 0) {
        orgsList = subOrgs.map((o: any) => ({
          id: String(o.id ?? o.organization_id ?? ""),
          name: o.name ?? "Unnamed",
          domains: o.domains ?? [],
          sharedApproved: false,
        }))
      }

      // Fetch domains for each org that has none (so edit form shows existing domains)
      const orgsWithDomains = await Promise.all(
        orgsList.map(async (org) => {
          if (org.domains && org.domains.length > 0) return org
          const orgId = org.id && !Number.isNaN(Number(org.id)) ? Number(org.id) : null
          if (!orgId) return org
          try {
            const domRes = await apiClient.get<unknown[]>(`/organizations/${orgId}/domains`)
            const list = Array.isArray(domRes?.data) ? domRes.data : []
            const domains = list.map((d: any) => d.domain || d.name || String(d)).filter(Boolean)
            return { ...org, domains }
          } catch {
            return org
          }
        }),
      )

      const productState = buildProductStateFromModuleAccesses(sub.moduleAccesses)
      const creditAllocations = creditBalancesToAllocations(
        Array.isArray(creditsRes?.data) ? (creditsRes.data as Array<{ product?: string; creditType?: string; balance?: number; unit?: string }>) : undefined,
        sub.numberOfUsers,
      )
      const loadedUserCount = typeof sub.numberOfUsers === "number" ? sub.numberOfUsers : null
      initialNumberOfUsersRef.current = loadedUserCount
      setInitialData({
        subscriptionName: sub.subscriptionName || sub.name || "",
        notes: "",
        orgs: orgsWithDomains,
        productState,
        creditAllocations,
        termStart: sub.startDate || sub.termStart || "",
        termEnd: sub.endDate || sub.termEnd || "",
        autoRenew: sub.autoRenew ?? true,
        graceDays: String(sub.graceDays ?? 14),
        slaTier: sub.slaTier || "Gold",
        rateLimit: sub.rateLimit || "120 req/min",
        inviteClients: false,
      })
    } catch (err: any) {
      toast.error(err.message || "Failed to load subscription")
      router.push("/global-settings/subscriptions")
    } finally {
      setIsLoadingSub(false)
    }
  }, [id, router])

  useEffect(() => {
    if (canEditSubscription && id) {
      fetchSubscriptionAndOrgs()
    }
  }, [canEditSubscription, id, fetchSubscriptionAndOrgs])

  const handleSaveUpdate = async (state: SubscriptionWizardState) => {
    if (!id) return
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
    if (!termStart || !termEnd) {
      toast.error("Start date and end date are required")
      return
    }
    if (new Date(termStart) >= new Date(termEnd)) {
      toast.error("End date must be after start date")
      return
    }

    const platformAccess: string[] = []
    if (prodState.CubeSight?.enabled) platformAccess.push("EASM")
    if (prodState.CubeX?.enabled) platformAccess.push("DRP")
    if (prodState.CubeIntel?.enabled) platformAccess.push("CUBEINTEL")
    const totalSeats = credits["cubesight_user_seats"]?.value ?? 0
    const numberOfUsers = totalSeats || 1
    const initialCount = initialNumberOfUsersRef.current
    // Only send numberOfUsers when explicitly changed to prevent duplication on no-op save
    const patchPayload: Record<string, unknown> = {
      subscriptionName: name.trim(),
      startDate: termStart,
      endDate: termEnd,
      platformAccess: platformAccess.length ? platformAccess : undefined,
    }
    if (initialCount === null || numberOfUsers !== initialCount) {
      patchPayload.numberOfUsers = numberOfUsers
    }

    try {
      const patchRes = await apiClient.patch(`/subscriptions/${id}`, patchPayload)
      if (patchRes.error) {
        toast.error(patchRes.error || "Failed to update subscription")
        return
      }

      // Modules can be updated for any status (Draft and Active); backend accepts module updates for both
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
          await apiClient.put(`/subscriptions/${id}/modules`, { modules })
        } catch (err: any) {
          const errorMsg = err?.response?.data?.message || err?.message || "Failed to set modules"
          toast.error(Array.isArray(errorMsg) ? errorMsg.join(". ") : errorMsg)
          return
        }
      }

      const isDraft = (status || "").toLowerCase() === "draft"
      // Policy changes only when subscription is in DRAFT status
      if (isDraft) {
        try {
          await apiClient.put(`/subscriptions/${id}/policy`, {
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
      }

      // Attach organizations for both DRAFT and ACTIVE (backend allows both)
      if (stateOrgs.length > 0) {
        const orgIdsRaw = stateOrgs
          .map((org) => {
            if (typeof org.id === "number") return org.id
            const num = Number(org.id)
            if (!Number.isNaN(num)) return num
            const found = availableOrganizations.find((o) => (o.brandName || o.brand_name || o.name) === org.name)
            return found?.id || found?.organization_id || found?.org_id
          })
          .filter((x): x is number => typeof x === "number")
        const orgIds = [...new Set(orgIdsRaw)]
        if (orgIds.length > 0) {
          try {
            await apiClient.post(`/subscriptions/${id}/organizations`, { organizationIds: orgIds })
          } catch (err: any) {
            const errorMsg = err?.response?.data?.message || err?.message || "Failed to update organizations"
            toast.error(Array.isArray(errorMsg) ? errorMsg.join(". ") : errorMsg)
            return
          }
        }
      }

      // Send deltas so backend applies change instead of adding (e.g. 9 → 10 should become 10, not 19)
      const initialCredits = initialData?.creditAllocations ?? defaultCreditAllocations()
      const toAllocate: Array<{ product: string; creditType: string; quantity: number; unit: string; reason: string }> = []
      const toAdjust: Array<{ product: string; creditType: string; delta: number; unit: string; reason: string }> = []

      for (const [key, a] of Object.entries(credits)) {
        const initialValue = initialCredits[key]?.value ?? 0
        const delta = a.value - initialValue
        if (delta === 0) continue

        const isCubeSight = key.includes("cubesight")
        const isCubeX = key.includes("cubex")
        const product = isCubeSight ? "EASM" : isCubeX ? "DRP" : "CUBEINTEL"
        let creditType = "user_seats"
        if (key.includes("issues_rescan")) creditType = "issues_rescan"
        else if (key.includes("third_party")) creditType = "third_party_watchlist"
        else if (key.includes("vvip")) creditType = "vvip_profile"
        else if (key.includes("takedown")) creditType = "takedown"
        else if (key.includes("custom_analysis")) creditType = "custom_analysis"
        const unit = key.includes("seats") ? "seats" : "credits"
        const reason = a.reason || "subscription_edit"

        if (delta > 0) {
          toAllocate.push({ product, creditType, quantity: delta, unit, reason })
        } else {
          toAdjust.push({ product, creditType, delta, unit, reason })
        }
      }

      if (toAllocate.length > 0) {
        try {
          await apiClient.post(`/subscriptions/${id}/credits/allocate`, {
            allocations: toAllocate,
          })
        } catch (err: any) {
          const errorMsg = err?.response?.data?.message || err?.message || "Failed to allocate credits"
          toast.error(Array.isArray(errorMsg) ? errorMsg.join(". ") : errorMsg)
          return
        }
      }
      for (const adj of toAdjust) {
        try {
          await apiClient.post(`/subscriptions/${id}/credits/adjust`, adj)
        } catch (err: any) {
          const errorMsg = err?.response?.data?.message || err?.message || "Failed to adjust credits"
          toast.error(Array.isArray(errorMsg) ? errorMsg.join(". ") : errorMsg)
          return
        }
      }

      toast.success("Subscription updated successfully")
      router.push(`/global-settings/subscriptions/${id}`)
    } catch (err: any) {
      const errorMsg = err?.response?.data?.message || err?.message || "Failed to update subscription"
      toast.error(Array.isArray(errorMsg) ? errorMsg.join(". ") : errorMsg)
    }
  }

  if (!canEditSubscription) {
    return null
  }

  if (isLoadingSub || initialData === null) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <SubscriptionWizard
      mode="edit"
      subscriptionId={id}
      initialData={initialData}
      status={status}
      onCancel={() => router.push(`/global-settings/subscriptions/${id}`)}
      onSaveUpdate={handleSaveUpdate}
    />
  )
}
