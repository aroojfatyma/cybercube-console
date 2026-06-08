"use client"

export type Sector =
  | "Banking"
  | "Telecom"
  | "Insurance"
  | "Healthcare"
  | "Energy"
  | "Government"
  | "Critical Infrastructure"
  | "Custom"

export type Platform = "CubeSight" | "CubeX" | "CubeIntel"

export type CollectionAssignedUserDetail = {
  userId: number
  accessLevel: "VIEW" | "MANAGE"
  displayName?: string
  email?: string
}

export type CollectionSubscriptionLink = {
  subscriptionId: number
  tag: string
  details: Record<string, unknown>
  allowedUserIds: number[]
}

export type CollectionRecord = {
  id: string
  name: string
  description: string
  sector: Sector
  countries: string[]
  platforms: Platform[]
  entityIds?: number[]
  entityCount: number
  totalIncidents: number
  totalAssets: number
  lastSynced: string
  subscriptionTag: string
  assignedUsers: {
    view: number
    manage: number
  }
  syncStatus: Array<{
    platform: Platform
    lastSynced: string
  }>
  assignedUserDetails?: CollectionAssignedUserDetail[]
  subscriptionLinks?: CollectionSubscriptionLink[]
  auditLog: Array<{
    action: string
    actor: string
    timestamp: string
  }>
}

export const CUBEVISION_COLLECTIONS_STORAGE_KEY = "cubevision.mockCollections"
export const CUBEVISION_ACTIVE_COLLECTION_STORAGE_KEY = "cubevision.activeCollectionId"
export const CUBEVISION_COLLECTIONS_UPDATED_EVENT = "cubevision-collections-updated"

export const allPlatforms: Platform[] = ["CubeSight", "CubeX", "CubeIntel"]

export const sectorOptions: Array<"All" | Sector> = [
  "All",
  "Banking",
  "Telecom",
  "Insurance",
  "Healthcare",
  "Energy",
  "Government",
  "Critical Infrastructure",
  "Custom",
]

export const initialCollections: CollectionRecord[] = [
  {
    id: "gcc-banking-q2-2026",
    name: "GCC Banking Sector Q2 2026",
    description: "Commercial banking oversight scope for GCC institutions.",
    sector: "Banking",
    countries: ["Saudi Arabia", "United Arab Emirates", "Qatar"],
    platforms: ["CubeSight", "CubeX", "CubeIntel"],
    entityCount: 12,
    totalIncidents: 28,
    totalAssets: 31884,
    lastSynced: "2 min ago",
    subscriptionTag: "SAMA - GCC Banking",
    assignedUsers: { view: 6, manage: 2 },
    syncStatus: [
      { platform: "CubeSight", lastSynced: "2 min ago" },
      { platform: "CubeX", lastSynced: "4 min ago" },
      { platform: "CubeIntel", lastSynced: "7 min ago" },
    ],
    auditLog: [
      { action: "Collection updated", actor: "Yousef A.", timestamp: "16 Apr 2026, 09:18" },
      { action: "User assignment changed", actor: "Hassan Zia", timestamp: "15 Apr 2026, 14:42" },
      { action: "Collection created", actor: "Yousef A.", timestamp: "14 Apr 2026, 11:03" },
    ],
  },
  {
    id: "mena-telecom",
    name: "MENA Telecom Providers",
    description: "Regional telecom oversight scope for operator monitoring.",
    sector: "Telecom",
    countries: ["Saudi Arabia", "United Arab Emirates", "Bahrain"],
    platforms: ["CubeSight", "CubeX"],
    entityCount: 5,
    totalIncidents: 11,
    totalAssets: 8240,
    lastSynced: "14 min ago",
    subscriptionTag: "Telecom Regulator - MENA",
    assignedUsers: { view: 3, manage: 1 },
    syncStatus: [
      { platform: "CubeSight", lastSynced: "14 min ago" },
      { platform: "CubeX", lastSynced: "18 min ago" },
    ],
    auditLog: [
      { action: "Subscription linked", actor: "Andre Hill", timestamp: "15 Apr 2026, 10:05" },
      { action: "Collection created", actor: "Andre Hill", timestamp: "10 Apr 2026, 16:20" },
    ],
  },
  {
    id: "gov-entities-gcc",
    name: "GCC Government Entities",
    description: "Multi-country government oversight collection.",
    sector: "Government",
    countries: ["Saudi Arabia", "United Arab Emirates", "Kuwait", "Oman"],
    platforms: ["CubeSight", "CubeX", "CubeIntel"],
    entityCount: 9,
    totalIncidents: 21,
    totalAssets: 15480,
    lastSynced: "5 min ago",
    subscriptionTag: "National Cyber Oversight",
    assignedUsers: { view: 4, manage: 2 },
    syncStatus: [
      { platform: "CubeSight", lastSynced: "5 min ago" },
      { platform: "CubeX", lastSynced: "8 min ago" },
      { platform: "CubeIntel", lastSynced: "11 min ago" },
    ],
    auditLog: [
      { action: "Assigned user access updated", actor: "Maria Santos", timestamp: "16 Apr 2026, 08:55" },
      { action: "Collection updated", actor: "Maria Santos", timestamp: "14 Apr 2026, 13:31" },
    ],
  },
  {
    id: "critical-infra-ksa",
    name: "KSA Critical Infrastructure",
    description: "Cross-sector critical infrastructure visibility and coordination scope.",
    sector: "Critical Infrastructure",
    countries: ["Saudi Arabia"],
    platforms: ["CubeSight", "CubeIntel"],
    entityCount: 7,
    totalIncidents: 16,
    totalAssets: 12640,
    lastSynced: "22 min ago",
    subscriptionTag: "National Critical Infrastructure",
    assignedUsers: { view: 5, manage: 1 },
    syncStatus: [
      { platform: "CubeSight", lastSynced: "22 min ago" },
      { platform: "CubeIntel", lastSynced: "29 min ago" },
    ],
    auditLog: [{ action: "Collection created", actor: "Hassan Zia", timestamp: "09 Apr 2026, 15:40" }],
  },
]

export function getCubeVisionCollectionsFromStorage(): CollectionRecord[] {
  if (typeof window === "undefined") return initialCollections

  try {
    const stored = window.localStorage.getItem(CUBEVISION_COLLECTIONS_STORAGE_KEY)
    if (!stored) return initialCollections

    const parsed = JSON.parse(stored) as CollectionRecord[]
    if (!Array.isArray(parsed) || parsed.length === 0) return initialCollections

    const storedIds = new Set(parsed.map((collection) => collection.id))
    const includesInitialCollection = initialCollections.some((collection) => storedIds.has(collection.id))

    if (includesInitialCollection) {
      return parsed
    }

    return [...parsed, ...initialCollections.filter((collection) => !storedIds.has(collection.id))]
  } catch {
    return initialCollections
  }
}

export function persistCubeVisionCollections(collections: CollectionRecord[]) {
  if (typeof window === "undefined") return

  window.localStorage.setItem(CUBEVISION_COLLECTIONS_STORAGE_KEY, JSON.stringify(collections))
  window.dispatchEvent(new CustomEvent(CUBEVISION_COLLECTIONS_UPDATED_EVENT))
}

export function getCubeVisionCollectionById(id: string) {
  return getCubeVisionCollectionsFromStorage().find((collection) => collection.id === id) ?? null
}
