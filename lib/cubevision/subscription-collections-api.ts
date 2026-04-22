import { apiClient, type ApiResponse } from "@/lib/api-client"
import type { Platform } from "@/app/cubevision/collections/collection-data"

type BackendPlatform = "CUBESIGHT" | "CUBEX" | "CUBEINTEL"

type BackendSubscriptionCollectionAssignment = {
  id?: string | number
  collectionId?: string | number
  name?: string
  collectionName?: string
  platforms?: string[]
}

type BackendAssignmentsResponse =
  | BackendSubscriptionCollectionAssignment[]
  | { assignments?: BackendSubscriptionCollectionAssignment[] }
  | { data?: BackendSubscriptionCollectionAssignment[] | { assignments?: BackendSubscriptionCollectionAssignment[] } }

export type SubscriptionCubeVisionCollectionAssignment = {
  id: string
  name: string
  platforms: Platform[]
}

const PLATFORM_LABEL_BY_CODE: Record<BackendPlatform, Platform> = {
  CUBESIGHT: "CubeSight",
  CUBEX: "CubeX",
  CUBEINTEL: "CubeIntel",
}

function asStringId(value: string | number | undefined): string {
  return value == null ? "" : String(value)
}

function normalizePlatformsForDisplay(platforms: string[] | undefined): Platform[] {
  return (platforms ?? []).flatMap((platform) => {
    const normalized = PLATFORM_LABEL_BY_CODE[platform as BackendPlatform]
    return normalized ? [normalized] : []
  })
}

function unwrapAssignments(
  response: ApiResponse<BackendAssignmentsResponse>,
): BackendSubscriptionCollectionAssignment[] {
  if (response.error || response.data == null) return []

  const body = response.data
  if (Array.isArray(body)) return body

  if (typeof body === "object" && body !== null && "assignments" in body) {
    const directAssignments = (body as { assignments?: BackendSubscriptionCollectionAssignment[] }).assignments
    return Array.isArray(directAssignments) ? directAssignments : []
  }

  if (typeof body === "object" && body !== null && "data" in body) {
    const nested = (body as { data?: BackendAssignmentsResponse }).data
    if (Array.isArray(nested)) return nested
    if (nested && typeof nested === "object" && "assignments" in nested) {
      const nestedAssignments = (nested as { assignments?: BackendSubscriptionCollectionAssignment[] }).assignments
      return Array.isArray(nestedAssignments) ? nestedAssignments : []
    }
  }

  return []
}

function normalizeAssignment(
  raw: BackendSubscriptionCollectionAssignment,
): SubscriptionCubeVisionCollectionAssignment | null {
  const id = asStringId(raw.collectionId ?? raw.id)
  if (!id) return null

  return {
    id,
    name: raw.name?.trim() || raw.collectionName?.trim() || `Collection #${id}`,
    platforms: normalizePlatformsForDisplay(raw.platforms),
  }
}

export async function getCubeVisionCollectionsBySubscriptionId(
  subscriptionId: string,
): Promise<SubscriptionCubeVisionCollectionAssignment[]> {
  const response = await apiClient.get<BackendAssignmentsResponse>(
    `/cubevision/collections/subscriptions/${encodeURIComponent(subscriptionId)}`,
    undefined,
    true,
  )

  return unwrapAssignments(response).flatMap((assignment) => {
    const normalized = normalizeAssignment(assignment)
    return normalized ? [normalized] : []
  })
}

export async function updateCubeVisionCollectionsForSubscription(
  subscriptionId: string,
  collectionIds: Array<string | number>,
): Promise<SubscriptionCubeVisionCollectionAssignment[]> {
  const assignments = Array.from(
    new Set(
      collectionIds.flatMap((value) => {
        const parsed = typeof value === "number" ? value : Number(value)
        return Number.isInteger(parsed) && parsed > 0 ? [parsed] : []
      }),
    ),
  ).map((collectionId) => ({ collectionId }))

  const response = await apiClient.put<BackendAssignmentsResponse>(
    `/cubevision/collections/subscriptions/${encodeURIComponent(subscriptionId)}`,
    { assignments },
    undefined,
    true,
  )

  return unwrapAssignments(response).flatMap((assignment) => {
    const normalized = normalizeAssignment(assignment)
    return normalized ? [normalized] : []
  })
}
