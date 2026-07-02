import descriptions from "@/data/incident-type-descriptions.json"
import { normalizeIncidentType } from "@/lib/pre-authorization"

export type IncidentTypeDescription = {
  title: string
  slug?: string
  aliases?: string[]
  description: string
  cubeMatrixInsight: string
  scamStage: string
  recommendations?: string[]
}

export type IncidentTypeMetadata = IncidentTypeDescription
export type IncidentTypeMetadataMap = Record<string, IncidentTypeMetadata>

const descriptionsMap = descriptions as IncidentTypeMetadataMap

/** Map API slug / kebab-case type values to JSON keys (display names). Includes plural and singular variants. */
const slugToKey: Record<string, string> = {
  phishing: "Phishing",
  "brand-impersonation": "Brand Impersonation",
  "vvip-impersonation": "VVIP Impersonation",
  "cloned-sites": "Cloned Sites",
  "cloned-site": "Cloned Sites",
  "clone-site": "Clone Site",
  "rogue-ads": "Rogue Ads",
  "rogue-ad": "Rogue Ads",
  "fake-social-accounts": "Fake Social Accounts",
  "fake-social-account": "Fake Social Accounts",
  leaks: "Leaks",
  leak: "Leaks",
  "impersonated-domain": "Impersonated Domain",
  "impersonated-domains": "Impersonated Domain",
  "bogus-site": "Bogus Site",
  "bogus-sites": "Bogus Site",
  "fake-survey": "Fake Survey",
  "fake-surveys": "Fake Survey",
  "malicious-redirect": "Malicious Redirect",
  "malicious-redirects": "Malicious Redirect",
  "social-media-ads": "Social Media Ads",
  "social-media-ad": "Social Media Ads",
  "google-ads": "Google Ads",
  "google-ad": "Google Ads",
  "exposed-docs": "Exposed Docs",
  "exposed-doc": "Exposed Docs",
  "exposed-emails": "Exposed Emails",
  "exposed-email": "Exposed Emails",
  "exposed-tokens": "Exposed Tokens",
  "exposed-token": "Exposed Tokens",
  "exposed-repositories": "Exposed Repositories",
  "exposed-repository": "Exposed Repositories",
  "exposed-buckets": "Exposed Buckets",
  "exposed-bucket": "Exposed Buckets",
  "exposed-pastes": "Exposed Pastes",
  "exposed-paste": "Exposed Pastes",
  "fake-hiring": "Fake Hiring",
  "rogue-apps": "Rogue Apps",
  "rogue-app": "Rogue Apps",
  "lead-generation": "Lead Generation",
  "email-fraud": "Email Fraud",
  "fake-location": "Fake Location",
  "fake-locations": "Fake Location",
  malware: "Malware",
}

function normalizeLookupValue(value: string): string {
  return value.trim().toLowerCase()
}

function getIncidentTypeLookupCandidates(type: string): string[] {
  const trimmed = type.trim()
  const normalizedType = normalizeIncidentType(trimmed)
  const slugKey = slugToKey[trimmed.toLowerCase()]

  return Array.from(
    new Set(
      [trimmed, slugKey, normalizedType]
        .filter((value): value is string => Boolean(value && value.trim().length > 0)),
    ),
  )
}

function resolveFromMap(
  type: string | null | undefined,
  metadataMap: IncidentTypeMetadataMap | null | undefined,
): IncidentTypeMetadata | null {
  if (!type || typeof type !== "string") return null
  const trimmed = type.trim()
  if (!trimmed) return null
  if (!metadataMap) return null

  const candidates = getIncidentTypeLookupCandidates(trimmed)

  for (const candidate of candidates) {
    const direct = metadataMap[candidate]
    if (direct) return direct
  }

  const normalizedCandidates = new Set(candidates.map(normalizeLookupValue))
  for (const [key, metadata] of Object.entries(metadataMap)) {
    const metadataAliases = Array.isArray(metadata.aliases) ? metadata.aliases : []
    const valuesToMatch = [key, metadata.title, metadata.slug, ...metadataAliases]
      .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
      .map(normalizeLookupValue)

    if (valuesToMatch.some((value) => normalizedCandidates.has(value))) {
      return metadata
    }
  }

  return null
}

/**
 * Returns the local structured description for an incident type, or null if none is defined.
 * Tries: raw type, slug map (e.g. "exposed-paste" -> "Exposed Pastes"), then normalized type.
 */
export function getIncidentTypeDescription(type: string | null | undefined): IncidentTypeDescription | null {
  return resolveFromMap(type, descriptionsMap)
}

/**
 * Backend-first metadata resolver with the current frontend JSON as a safe fallback.
 */
export function resolveIncidentTypeMetadata(
  type: string | null | undefined,
  metadataMap?: IncidentTypeMetadataMap | null,
): IncidentTypeMetadata | null {
  return resolveFromMap(type, metadataMap) ?? getIncidentTypeDescription(type)
}
