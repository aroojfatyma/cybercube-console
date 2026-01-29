import descriptions from "@/data/incident-type-descriptions.json"
import { normalizeIncidentType } from "@/lib/pre-authorization"

export type IncidentTypeDescription = {
  title: string
  description: string
  cubeMatrixInsight: string
  scamStage: string
}

const descriptionsMap = descriptions as Record<string, IncidentTypeDescription>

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

/**
 * Returns the structured description for an incident type, or null if none is defined.
 * Tries: raw type, slug map (e.g. "exposed-paste" -> "Exposed Pastes"), then normalized type.
 */
export function getIncidentTypeDescription(type: string | null | undefined): IncidentTypeDescription | null {
  if (!type || typeof type !== "string") return null
  const trimmed = type.trim()
  if (!trimmed) return null
  const slugKey = slugToKey[trimmed.toLowerCase()]
  const normalized = normalizeIncidentType(trimmed)
  return (
    descriptionsMap[trimmed] ??
    (slugKey ? descriptionsMap[slugKey] : null) ??
    descriptionsMap[normalized] ??
    null
  )
}
