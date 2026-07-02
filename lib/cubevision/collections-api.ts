import { apiClient, type ApiResponse } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { store } from "@/store"
import { clearCacheByPattern } from "@/store/slices/apiCacheSlice"
import {
  type CollectionAssignedUserDetail,
  type CollectionRecord,
  type CollectionSubscriptionLink,
  type Platform,
  type Sector,
} from "@/app/cubevision/collections/collection-data"

type BackendPlatform = "CUBESIGHT" | "CUBEX" | "CUBEINTEL"
type BackendAccessLevel = "VIEW" | "MANAGE"

type BackendAssignedUser = {
  userId?: number
  accessLevel?: BackendAccessLevel
  firstname?: string
  lastname?: string
  email?: string
}

type BackendSubscriptionLink = {
  subscriptionId?: number
  tag?: string
  details?: Record<string, unknown>
  allowedUserIds?: number[]
}

type BackendAuditLogEntry = {
  action?: string
  actor?: string
  actorName?: string
  timestamp?: string
  createdAt?: string
}

type BackendCollection = {
  id?: string | number
  name?: string
  description?: string
  sector?: string
  countries?: string[]
  platforms?: string[]
  entityIds?: number[]
  totalIncidents?: number
  totalAssets?: number
  assignedUsers?: BackendAssignedUser[]
  subscriptionLinks?: BackendSubscriptionLink[]
  lastSuccessfulSyncByPlatform?: Record<string, string | null | undefined>
  auditLog?: BackendAuditLogEntry[]
}

export type CubeVisionCollectionSelectorItem = {
  id: string
  name: string
  platforms: Platform[]
}

export type CreateCubeVisionCollectionInput = {
  name: string
  description?: string
  sector: Sector
  countries: string[]
  platforms: Platform[]
  entityIds: number[]
}

export type UpdateCubeVisionCollectionInput = Partial<{
  name: string
  description: string
  sector: Sector
  countries: string[]
  platforms: Platform[]
  entityIds: number[]
  assignedUsers: Array<{
    userId: number
    accessLevel: BackendAccessLevel
  }>
}>

const COUNTRY_LABEL_BY_CODE: Record<string, string> = {
  SA: "Saudi Arabia",
  AE: "United Arab Emirates",
  BH: "Bahrain",
  KW: "Kuwait",
  OM: "Oman",
  QA: "Qatar",
}

const COUNTRY_CODE_BY_LABEL: Record<string, string> = Object.fromEntries(
  Object.entries(COUNTRY_LABEL_BY_CODE).map(([code, label]) => [label.toLowerCase(), code]),
)

const PLATFORM_LABEL_BY_CODE: Record<BackendPlatform, Platform> = {
  CUBESIGHT: "CubeSight",
  CUBEX: "CubeX",
  CUBEINTEL: "CubeIntel",
}

const PLATFORM_CODE_BY_LABEL: Record<Platform, BackendPlatform> = {
  CubeSight: "CUBESIGHT",
  CubeX: "CUBEX",
  CubeIntel: "CUBEINTEL",
}

function invalidateCubeVisionCollectionsCache(): void {
  try {
    store.dispatch(clearCacheByPattern({ pattern: "/api/proxy/cubevision/collections" }))
  } catch {
    /* ignore cache invalidation failures */
  }
}

function asStringId(value: string | number | undefined): string {
  return value == null ? "" : String(value)
}

function normalizeSector(value: string | undefined): Sector {
  switch (value) {
    case "Banking":
    case "Telecom":
    case "Insurance":
    case "Healthcare":
    case "Energy":
    case "Government":
    case "Critical Infrastructure":
    case "Custom":
      return value
    default:
      return "Custom"
  }
}

function normalizeCountriesForDisplay(countries: string[] | undefined): string[] {
  return (countries ?? []).map((country) => {
    const upper = country.toUpperCase()
    return COUNTRY_LABEL_BY_CODE[upper] ?? country
  })
}

function normalizeCountriesForApi(countries: string[]): string[] {
  return countries.map((country) => COUNTRY_CODE_BY_LABEL[country.toLowerCase()] ?? country.toUpperCase())
}

function normalizePlatformsForDisplay(platforms: string[] | undefined): Platform[] {
  return (platforms ?? []).flatMap((platform) => {
    const normalized = PLATFORM_LABEL_BY_CODE[platform as BackendPlatform]
    return normalized ? [normalized] : []
  })
}

function normalizePlatformsForApi(platforms: Platform[]): BackendPlatform[] {
  return platforms.map((platform) => PLATFORM_CODE_BY_LABEL[platform])
}

function formatTimestamp(value: string | null | undefined): string {
  if (!value) return "Pending first sync"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)
}

function deriveLastSynced(syncMap: Record<string, string | null | undefined> | undefined): string {
  if (!syncMap) return "Pending first sync"

  const values = Object.values(syncMap).filter((value): value is string => Boolean(value))
  if (values.length === 0) return "Pending first sync"

  const latestIso = values
    .map((value) => new Date(value))
    .filter((date) => !Number.isNaN(date.getTime()))
    .sort((a, b) => b.getTime() - a.getTime())[0]

  if (!latestIso) return formatTimestamp(values[0])
  return formatTimestamp(latestIso.toISOString())
}

function countAssignedUsersByLevel(
  assignedUsers: BackendAssignedUser[] | undefined,
): CollectionRecord["assignedUsers"] {
  return (assignedUsers ?? []).reduce(
    (acc, user) => {
      if (user.accessLevel === "MANAGE") acc.manage += 1
      else acc.view += 1
      return acc
    },
    { view: 0, manage: 0 },
  )
}

function normalizeAssignedUserDetails(
  assignedUsers: BackendAssignedUser[] | undefined,
): CollectionAssignedUserDetail[] {
  return (assignedUsers ?? []).flatMap((user) => {
    if (!Number.isFinite(user.userId)) return []

    const displayName = [user.firstname?.trim(), user.lastname?.trim()].filter(Boolean).join(" ").trim()

    return [
      {
        userId: Number(user.userId),
        accessLevel: user.accessLevel === "MANAGE" ? "MANAGE" : "VIEW",
        displayName: displayName || undefined,
        email: user.email?.trim() || undefined,
      },
    ]
  })
}

function normalizeSubscriptionLinks(
  links: BackendSubscriptionLink[] | undefined,
): CollectionSubscriptionLink[] {
  return (links ?? []).flatMap((link) => {
    if (!Number.isFinite(link.subscriptionId)) return []

    return [
      {
        subscriptionId: Number(link.subscriptionId),
        tag: link.tag?.trim() || `Subscription #${link.subscriptionId}`,
        details: link.details ?? {},
        allowedUserIds: (link.allowedUserIds ?? []).filter((id): id is number => Number.isFinite(id)),
      },
    ]
  })
}

function normalizeAuditLog(entries: BackendAuditLogEntry[] | undefined): CollectionRecord["auditLog"] {
  return (entries ?? []).map((entry) => ({
    action: entry.action ?? "Collection updated",
    actor: entry.actorName ?? entry.actor ?? "System",
    timestamp: formatTimestamp(entry.timestamp ?? entry.createdAt),
  }))
}

function normalizeSyncStatus(
  syncMap: Record<string, string | null | undefined> | undefined,
): CollectionRecord["syncStatus"] {
  const entries = Object.entries(syncMap ?? {})
  return entries.flatMap(([platform, value]) => {
    const normalizedPlatform = PLATFORM_LABEL_BY_CODE[platform as BackendPlatform]
    if (!normalizedPlatform) return []

    return [
      {
        platform: normalizedPlatform,
        lastSynced: formatTimestamp(value),
      },
    ]
  })
}

function unwrapObjectData<T>(response: ApiResponse<T>): T | null {
  if (response.error || response.data == null) return null
  if (typeof response.data === "object" && response.data !== null && "data" in response.data) {
    const nested = (response.data as { data?: T }).data
    return nested ?? null
  }
  return response.data
}

export function createFallbackCollectionRecord(
  selectorItem: CubeVisionCollectionSelectorItem,
): CollectionRecord {
  return {
    id: selectorItem.id,
    name: selectorItem.name,
    description: "",
    sector: "Custom",
    countries: [],
    platforms: selectorItem.platforms,
    entityCount: 0,
    totalIncidents: 0,
    totalAssets: 0,
    lastSynced: "Pending first sync",
    subscriptionTag: "Unlinked subscription",
    assignedUsers: { view: 0, manage: 0 },
    syncStatus: selectorItem.platforms.map((platform) => ({
      platform,
      lastSynced: "Pending first sync",
    })),
    auditLog: [],
  }
}

export function normalizeCubeVisionCollection(raw: BackendCollection): CollectionRecord {
  const id = asStringId(raw.id)
  const platforms = normalizePlatformsForDisplay(raw.platforms)
  const syncStatus = normalizeSyncStatus(raw.lastSuccessfulSyncByPlatform)
  const assignedUserDetails = normalizeAssignedUserDetails(raw.assignedUsers)
  const subscriptionLinks = normalizeSubscriptionLinks(raw.subscriptionLinks)
  const entityIds = (raw.entityIds ?? []).filter((id): id is number => Number.isFinite(id))

  return {
    id,
    name: raw.name?.trim() || "Untitled Collection",
    description: raw.description?.trim() || "",
    sector: normalizeSector(raw.sector),
    countries: normalizeCountriesForDisplay(raw.countries),
    platforms,
    entityIds,
    entityCount: entityIds.length,
    totalIncidents: raw.totalIncidents ?? 0,
    totalAssets: raw.totalAssets ?? 0,
    lastSynced: deriveLastSynced(raw.lastSuccessfulSyncByPlatform),
    subscriptionTag: subscriptionLinks[0]?.tag || "Unlinked subscription",
    assignedUsers: countAssignedUsersByLevel(raw.assignedUsers),
    syncStatus,
    assignedUserDetails,
    subscriptionLinks,
    auditLog: normalizeAuditLog(raw.auditLog),
  }
}

export async function getCubeVisionCollections(): Promise<CollectionRecord[]> {
  const response = await apiClient.get<BackendCollection[]>("/cubevision/collections", undefined, true)
  return extractArrayData(response).map(normalizeCubeVisionCollection)
}

export async function getCubeVisionCollectionSelector(): Promise<CubeVisionCollectionSelectorItem[]> {
  const response = await apiClient.get<Array<{ id?: string | number; name?: string; platforms?: string[] }>>(
    "/cubevision/collections/selector",
    undefined,
    true,
  )

  return extractArrayData(response)
    .map((item) => ({
      id: asStringId(item.id),
      name: item.name?.trim() || "Untitled Collection",
      platforms: normalizePlatformsForDisplay(item.platforms),
    }))
    .filter((item) => item.id.length > 0)
}

export async function getCubeVisionCollectionById(id: string): Promise<CollectionRecord | null> {
  const response = await apiClient.get<BackendCollection>(`/cubevision/collections/${encodeURIComponent(id)}`, undefined, true)
  const raw = unwrapObjectData(response)
  if (!raw) return null
  return normalizeCubeVisionCollection(raw)
}

export async function createCubeVisionCollection(
  input: CreateCubeVisionCollectionInput,
): Promise<CollectionRecord | null> {
  const response = await apiClient.post<BackendCollection>(
    "/cubevision/collections",
    {
      name: input.name.trim(),
      description: input.description?.trim() || "",
      sector: input.sector,
      countries: normalizeCountriesForApi(input.countries),
      platforms: normalizePlatformsForApi(input.platforms),
      entityIds: input.entityIds,
      assignedUsers: [],
      subscriptionLinks: [],
    },
    undefined,
    true,
  )

  const raw = unwrapObjectData(response)
  if (!raw) return null
  invalidateCubeVisionCollectionsCache()
  return normalizeCubeVisionCollection(raw)
}

export async function deleteCubeVisionCollection(id: string): Promise<boolean> {
  const response = await apiClient.delete(`/cubevision/collections/${encodeURIComponent(id)}`, undefined, true)
  const success = !response.error
  if (success) {
    invalidateCubeVisionCollectionsCache()
  }
  return success
}

export async function updateCubeVisionCollection(
  id: string,
  input: UpdateCubeVisionCollectionInput,
): Promise<CollectionRecord | null> {
  const payload: Record<string, unknown> = {}

  if (input.name !== undefined) payload.name = input.name.trim()
  if (input.description !== undefined) payload.description = input.description.trim()
  if (input.sector !== undefined) payload.sector = input.sector
  if (input.countries !== undefined) payload.countries = normalizeCountriesForApi(input.countries)
  if (input.platforms !== undefined) payload.platforms = normalizePlatformsForApi(input.platforms)
  if (input.entityIds !== undefined) payload.entityIds = input.entityIds
  if (input.assignedUsers !== undefined) payload.assignedUsers = input.assignedUsers

  const response = await apiClient.patch<BackendCollection>(
    `/cubevision/collections/${encodeURIComponent(id)}`,
    payload,
    undefined,
    true,
  )

  const raw = unwrapObjectData(response)
  if (!raw) return null

  invalidateCubeVisionCollectionsCache()
  return normalizeCubeVisionCollection(raw)
}
