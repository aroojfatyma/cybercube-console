import { extractDomainsFromRawData } from "@/lib/api-utils"

/** Single `domains` shape for global settings: hostname + optional DB row id. */
export type GlobalSettingsDomainEntry = { id: number | null; domain: string }

/**
 * Canonical domain entries for an organization (one `domains` array only).
 * Supports: `{ id, domain }[]`, `string[]`, legacy `domain`, `rawData`, or ORM-style domain rows on `domains`.
 */
export function getOrganizationDomainEntries(org: unknown): GlobalSettingsDomainEntry[] {
  if (!org || typeof org !== "object") return []
  const o = org as Record<string, unknown>
  const raw = o.domains
  if (Array.isArray(raw) && raw.length > 0) {
    if (typeof raw[0] === "object" && raw[0] !== null) {
      return (raw as Record<string, unknown>[])
        .map((d) => ({
          id:
            d.id != null && Number.isFinite(Number(d.id)) && Number(d.id) > 0 ? Number(d.id) : null,
          domain: String(d.domain ?? d.name ?? "").trim(),
        }))
        .filter((e) => e.domain)
    }
    if (typeof raw[0] === "string") {
      return (raw as string[]).map((s) => ({ id: null, domain: String(s).trim() })).filter((e) => e.domain)
    }
  }
  if (o.rawData) {
    const fromRaw = extractDomainsFromRawData(o.rawData)
    if (fromRaw.length) return fromRaw.map((h) => ({ id: null, domain: h }))
  }
  const legacy = o.domain
  if (typeof legacy === "string" && legacy.trim()) return [{ id: null, domain: legacy.trim() }]
  if (Array.isArray(legacy) && legacy.length > 0 && typeof legacy[0] === "string") {
    return (legacy as string[])
      .map((s) => ({ id: null, domain: String(s).trim() }))
      .filter((e) => e.domain)
  }
  return []
}

export function extractHostnameListFromOrganization(org: unknown): string[] {
  return getOrganizationDomainEntries(org).map((e) => e.domain)
}

/** Rows for domains UI (matches table shape used on org detail). */
export function domainManagementRowsFromOrganization(org: unknown): Array<{
  id: number | null
  domain: string
  name: string
  status?: string
  isShared?: boolean
  fromRawData?: boolean
}> {
  return getOrganizationDomainEntries(org).map((e) => ({
    id: e.id,
    domain: e.domain,
    name: e.domain,
    status: "active",
    isShared: false,
    ...(e.id == null ? { fromRawData: true as const } : {}),
  }))
}

/** Normalize org payload for global settings: only `domains` (entries), no legacy `domain`. */
export function normalizeGlobalSettingsOrganizationPayload<T extends Record<string, unknown>>(
  data: T,
): Omit<T, "domain" | "domains"> & { domains: GlobalSettingsDomainEntry[] } {
  const domains = getOrganizationDomainEntries(data)
  const { domain: _a, domains: _b, ...rest } = data
  return { ...(rest as Omit<T, "domain" | "domains">), domains }
}
