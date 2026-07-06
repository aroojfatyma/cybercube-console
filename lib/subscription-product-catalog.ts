/**
 * Product and module catalog for subscription creation.
 * Aligned with actual sidebar navigation:
 * - CubeSight: nav-sidebar (EASM)
 * - CubeX: cubex-sidebar (DRP)
 * - CubeIntel: cubeintel-sidebar
 * - CubeVISION: cubevision-sidebar
 */

export interface SubscriptionModule {
  key: string
  label: string
}

export interface SubscriptionProduct {
  name: string
  label: string
  /** API product value: EASM | DRP | CUBEINTEL | CUBEVISION */
  product: "EASM" | "DRP" | "CUBEINTEL" | "CUBEVISION"
  modules: SubscriptionModule[]
}

/** CubeSight (EASM) – matches nav-sidebar.tsx (Admin items excluded from main menu) */
const CUBESIGHT_MODULES: SubscriptionModule[] = [
  { key: "dashboard", label: "Dashboard" },
  { key: "assets", label: "Assets" },
  { key: "technologies", label: "Technologies" },
  { key: "issues", label: "Findings" },
  { key: "risk_profile", label: "Risk Profile" },
  { key: "remediation", label: "Remediation" },
  { key: "uptime_monitoring", label: "Uptime Monitoring" },
  { key: "dns_monitoring", label: "DNS Monitoring" },
  { key: "defacement_monitoring", label: "Defacement Monitoring" },
  { key: "emerging_risks", label: "Emerging Risks" },
  { key: "vendor_risk", label: "TPRM" },
  { key: "compliance", label: "Compliance" },
  { key: "risk_reports", label: "Risk Reports" },
  { key: "reporting", label: "Reporting" },
]

/** CubeX (DRP) – matches cubex-sidebar.tsx */
const CUBEX_MODULES: SubscriptionModule[] = [
  { key: "dashboard", label: "Dashboard" },
  { key: "workspace", label: "Workspace" },
  { key: "threats_hub", label: "Threats Hub" },
  { key: "leaks", label: "Leaks" },
  { key: "on_demand_analysis", label: "On-Demand Analysis" },
  { key: "sentiment_analysis", label: "Sentiment Analysis" },
  { key: "identifiers", label: "Identifiers" },
  { key: "reports", label: "Generate Reports" },
  { key: "customized_reports", label: "Customized Reports" },
]

/** CubeIntel – matches cubeintel-sidebar.tsx */
const CUBEINTEL_MODULES: SubscriptionModule[] = [
  { key: "dashboard", label: "Dashboard" },
  { key: "threat_landscape", label: "Threat Landscape" },
  { key: "adversary_profiles", label: "Adversary Profiles" },
  { key: "adversary_claims", label: "Adversary Claims" },
  { key: "iocs", label: "IOCs" },
  { key: "taxii_stix_api", label: "TAXII/STIX API" },
  { key: "dark_web_search", label: "Dark Web Search" },
  { key: "cve_intelligence", label: "CVE Intelligence" },
  { key: "news_intelligence", label: "News Intelligence" },
  { key: "rules_lab", label: "Rules Lab" },
  { key: "notifications", label: "Notifications" },
  { key: "integrations", label: "Integrations" },
]

/** CubeVISION – matches cubevision-sidebar.tsx */
const CUBEVISION_MODULES: SubscriptionModule[] = [
  { key: "dashboard", label: "Dashboard" },
  { key: "collections", label: "Collections" },
  { key: "easm", label: "Attack Surface" },
  { key: "brand", label: "Brand Protection" },
  { key: "intel", label: "Threat Intelligence" },
  { key: "alerts", label: "Alerts Center" },
  { key: "kpis", label: "KPIs" },
  { key: "reports", label: "Reports" },
]

export const subscriptionProductCatalog: SubscriptionProduct[] = [
  {
    name: "CubeSight",
    label: "CubeSight (EASM)",
    product: "EASM",
    modules: CUBESIGHT_MODULES,
  },
  {
    name: "CubeX",
    label: "CubeX (DRP)",
    product: "DRP",
    modules: CUBEX_MODULES,
  },
  {
    name: "CubeIntel",
    label: "CubeIntel",
    product: "CUBEINTEL",
    modules: CUBEINTEL_MODULES,
  },
  {
    name: "CubeVISION",
    label: "CubeVISION",
    product: "CUBEVISION",
    modules: CUBEVISION_MODULES,
  },
]

const PRODUCT_CODE_ALIASES: Record<string, string> = {
  EASM: "CubeSight",
  DRP: "CubeX",
  CUBEX: "CubeX",
  CUBESIGHT: "CubeSight",
  CUBEINTEL: "CubeIntel",
  CUBEVISION: "CubeVISION",
}

const catalogNameOrder = new Map(
  subscriptionProductCatalog.map((entry, index) => [entry.name, index]),
)

function normalizeProductToken(value: string): string {
  return value.trim().toUpperCase().replace(/[\s_-]+/g, "")
}

/** Map API / internal product codes to user-facing CyberCube product names. */
export function resolveSubscriptionProductDisplayName(code: string): string {
  const trimmed = code.trim()
  if (!trimmed) return trimmed

  const normalized = normalizeProductToken(trimmed)
  const fromAlias = PRODUCT_CODE_ALIASES[normalized]
  if (fromAlias) return fromAlias

  const fromCatalog = subscriptionProductCatalog.find((entry) => {
    const productKey = normalizeProductToken(entry.product)
    const nameKey = normalizeProductToken(entry.name)
    return productKey === normalized || nameKey === normalized
  })
  if (fromCatalog) return fromCatalog.name

  return trimmed
}

function toProductCodeList(value: unknown): string[] {
  if (value == null) return []
  if (Array.isArray(value)) {
    return value.flatMap((item) => {
      if (typeof item === "string") return item.trim() ? [item.trim()] : []
      if (item && typeof item === "object" && "product" in item) {
        const product = (item as { product?: unknown }).product
        return typeof product === "string" && product.trim() ? [product.trim()] : []
      }
      return []
    })
  }
  if (typeof value === "string") {
    const trimmed = value.trim()
    if (!trimmed) return []
    if (trimmed.includes(",") || trimmed.includes("|") || trimmed.includes(";")) {
      return trimmed.split(/[,|;]+/).map((part) => part.trim()).filter(Boolean)
    }
    return [trimmed]
  }
  return []
}

export function collectSubscriptionProductCodes(sub: {
  products?: unknown
  platformAccess?: unknown
  platforms?: unknown
  moduleAccesses?: unknown
}): string[] {
  return [
    ...toProductCodeList(sub.platformAccess),
    ...toProductCodeList(sub.platforms),
    ...toProductCodeList(sub.products),
    ...toProductCodeList(sub.moduleAccesses),
  ]
}

/** Unique display names in catalog order (CubeSight → CubeX → CubeIntel → CubeVISION). */
export function resolveSubscriptionProductDisplayNames(
  codes: string[],
): string[] {
  const seen = new Set<string>()
  const names: string[] = []

  for (const code of codes) {
    if (typeof code !== "string") continue
    const displayName = resolveSubscriptionProductDisplayName(code)
    const key = displayName.toLowerCase()
    if (!displayName || seen.has(key)) continue
    seen.add(key)
    names.push(displayName)
  }

  return names.sort((a, b) => {
    const aIndex = catalogNameOrder.get(a) ?? Number.MAX_SAFE_INTEGER
    const bIndex = catalogNameOrder.get(b) ?? Number.MAX_SAFE_INTEGER
    if (aIndex !== bIndex) return aIndex - bIndex
    return a.localeCompare(b)
  })
}
