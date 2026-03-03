/**
 * Product and module catalog for subscription creation.
 * Aligned with actual sidebar navigation:
 * - CubeSight: nav-sidebar (EASM)
 * - CubeX: cubex-sidebar (DRP)
 * - CubeIntel: cubeintel-sidebar
 */

export interface SubscriptionModule {
  key: string
  label: string
}

export interface SubscriptionProduct {
  name: string
  label: string
  /** API product value: EASM | DRP | CUBEINTEL */
  product: "EASM" | "DRP" | "CUBEINTEL"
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
  { key: "vendor_risk", label: "Vendor Risk" },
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
]

/** CubeIntel – matches cubeintel-sidebar.tsx */
const CUBEINTEL_MODULES: SubscriptionModule[] = [
  { key: "dashboard", label: "Dashboard" },
  { key: "threat_landscape", label: "Threat Landscape" },
  { key: "adversary_profiles", label: "Adversary Profiles" },
  { key: "adversary_claims", label: "Adversary Claims" },
  { key: "iocs", label: "IOCs" },
  { key: "dark_web_search", label: "Dark Web Search" },
  { key: "cve_intelligence", label: "CVE Intelligence" },
  { key: "news_intelligence", label: "News Intelligence" },
  { key: "rules_lab", label: "Rules Lab" },
  { key: "notifications", label: "Notifications" },
  { key: "integrations", label: "Integrations" },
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
]
