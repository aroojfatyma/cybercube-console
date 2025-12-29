export const enablePreAuthorizationRules = true

export const PREAUTH_STORAGE_KEY = "cubex.preAuthRules"
export const PROMOTION_STORAGE_KEY = "cubex.promotedIncidents"
export const PREAUTH_UPDATED_EVENT = "cubex-preauth-updated"
export const PROMOTION_EVENT = "cubex-incident-promoted"

export const incidentTypeOptions = [
  "Phishing",
  "Brand Impersonation",
  "VVIP Impersonation",
  "Cloned Sites",
  "Rogue Ads",
  "Fake Social Accounts",
  "Leaks",
  "Impersonated Domain",
  "Bogus Site",
  "Clone Site",
  "Fake Survey",
  "Malicious Redirect",
  "Social Media Ads",
  "Google Ads",
  "Exposed Docs",
  "Exposed Emails",
  "Exposed Tokens",
  "Exposed Repositories",
  "Exposed Buckets",
  "Exposed Pastes",
  "Fake Hiring",
  "Rogue Apps",
  "Lead Generation",
  "Email Fraud",
  "Fake Location",
  "Malware",
]

const normalizeMap: Record<string, string> = {
  "Brand Impersonation": "Brand Impersonation",
  "VVIP Impersonation": "VVIP Impersonation",
  "Fake Social Accounts": "Fake Social Accounts",
  Phishing: "Phishing",
  "Clone Site": "Cloned Sites",
  "Cloned Sites": "Cloned Sites",
  "Bogus Site": "Bogus Site",
  "Fake Survey": "Fake Survey",
  "Malicious Redirect": "Malicious Redirect",
  "Social Media Ads": "Rogue Ads",
  "Google Ads": "Rogue Ads",
  "Rogue Ads": "Rogue Ads",
  "Impersonated Domain": "Impersonated Domain",
  "Exposed Docs": "Leaks",
  "Exposed Emails": "Leaks",
  "Exposed Tokens": "Leaks",
  "Exposed Repositories": "Leaks",
  "Exposed Buckets": "Leaks",
  "Exposed Pastes": "Leaks",
  Leaks: "Leaks",
  "Fake Hiring": "Fake Hiring",
  "Rogue Apps": "Rogue Apps",
  "Lead Generation": "Lead Generation",
  "Email Fraud": "Email Fraud",
  "Fake Location": "Fake Location",
  Malware: "Malware",
}

export const normalizeIncidentType = (raw: string) => {
  return normalizeMap[raw] ?? raw
}

export const getPreAuthRules = (orgId: string) => {
  if (typeof window === "undefined") return {}
  const stored = window.localStorage.getItem(PREAUTH_STORAGE_KEY)
  if (!stored) return {}
  try {
    const parsed = JSON.parse(stored) as Record<string, Record<string, boolean>>
    return parsed[orgId] ?? {}
  } catch {
    return {}
  }
}

export const setPreAuthRulesForOrg = (orgId: string, rules: Record<string, boolean>) => {
  if (typeof window === "undefined") return
  const stored = window.localStorage.getItem(PREAUTH_STORAGE_KEY)
  const parsed = stored ? (JSON.parse(stored) as Record<string, Record<string, boolean>>) : {}
  parsed[orgId] = rules
  window.localStorage.setItem(PREAUTH_STORAGE_KEY, JSON.stringify(parsed))
  window.dispatchEvent(new Event(PREAUTH_UPDATED_EVENT))
}

export const getInitialIncidentStatus = (orgId: string, incidentType: string) => {
  if (!enablePreAuthorizationRules) {
    return "Awaiting Feedback"
  }
  const normalized = normalizeIncidentType(incidentType)
  const rules = getPreAuthRules(orgId)
  const isPreAuthorized = rules[normalized]
  return isPreAuthorized ? "Work In Progress" : "Awaiting Feedback"
}

export const getPromotedIncidents = () => {
  if (typeof window === "undefined") return []
  const stored = window.localStorage.getItem(PROMOTION_STORAGE_KEY)
  if (!stored) return []
  try {
    return JSON.parse(stored) as any[]
  } catch {
    return []
  }
}

export const addPromotedIncident = (incident: any) => {
  if (typeof window === "undefined") return
  const stored = getPromotedIncidents()
  if (stored.some((item) => item.findingId === incident.findingId)) return
  const next = [incident, ...stored]
  window.localStorage.setItem(PROMOTION_STORAGE_KEY, JSON.stringify(next))
  window.dispatchEvent(new Event(PROMOTION_EVENT))
}
