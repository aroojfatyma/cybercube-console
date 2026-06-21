"use client"

import { useCallback, useEffect, useState } from "react"
import {
  resolveIncidentTypeMetadata,
  type IncidentTypeMetadata,
  type IncidentTypeMetadataMap,
} from "@/lib/incident-type-descriptions"
import { fetchWithAuth } from "@/lib/utils"

const INCIDENT_TYPE_METADATA_ENDPOINT = "/api/threat-hub/incident-type-metadata/"

let cachedMetadataMap: IncidentTypeMetadataMap | null = null
let metadataRequest: Promise<IncidentTypeMetadataMap> | null = null

function isMetadataMap(value: unknown): value is IncidentTypeMetadataMap {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

async function fetchIncidentTypeMetadata(): Promise<IncidentTypeMetadataMap> {
  if (cachedMetadataMap) return cachedMetadataMap
  if (metadataRequest) return metadataRequest

  metadataRequest = fetchWithAuth(INCIDENT_TYPE_METADATA_ENDPOINT)
    .then(async (response) => {
      if (!response.ok) {
        const body = await response.json().catch(() => ({}))
        throw new Error(body?.error || body?.message || "Failed to load incident type metadata.")
      }

      const body = (await response.json().catch(() => ({}))) as unknown
      const metadataMap = isMetadataMap(body) ? body : {}
      cachedMetadataMap = metadataMap
      return metadataMap
    })
    .finally(() => {
      metadataRequest = null
    })

  return metadataRequest
}

export function useIncidentTypeMetadata() {
  const [metadataMap, setMetadataMap] = useState<IncidentTypeMetadataMap | null>(cachedMetadataMap)
  const [isLoading, setIsLoading] = useState(!cachedMetadataMap)
  const [error, setError] = useState<string | null>(null)

  const loadMetadata = useCallback(async () => {
    setIsLoading(!cachedMetadataMap)
    setError(null)
    try {
      const nextMetadataMap = await fetchIncidentTypeMetadata()
      setMetadataMap(nextMetadataMap)
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load incident type metadata."
      setError(message)
      setMetadataMap(cachedMetadataMap)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    fetchIncidentTypeMetadata()
      .then((nextMetadataMap) => {
        if (cancelled) return
        setMetadataMap(nextMetadataMap)
        setError(null)
      })
      .catch((err) => {
        if (cancelled) return
        const message = err instanceof Error ? err.message : "Failed to load incident type metadata."
        setError(message)
        setMetadataMap(cachedMetadataMap)
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const resolveMetadata = useCallback(
    (type: string | null | undefined): IncidentTypeMetadata | null =>
      resolveIncidentTypeMetadata(type, metadataMap),
    [metadataMap],
  )

  return {
    metadataMap,
    isLoading,
    error,
    resolveMetadata,
    refetch: loadMetadata,
  }
}
