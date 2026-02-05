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

/** CubeSight (EASM) – matches nav-sidebar.tsx */
const CUBESIGHT_MODULES: SubscriptionModule[] = [
  { key: "dashboard", label: "Dashboard" },
  { key: "assets", label: "Assets" },
  { key: "issues", label: "Issues" },
  { key: "remediation", label: "Remediation" },
  { key: "monitoring", label: "Monitoring" },
  { key: "vendor_risk", label: "Vendor Risk" },
  { key: "compliance", label: "Compliance" },
  { key: "risk_reports", label: "Risk Reports" },
  { key: "organizations", label: "Organizations" },
  { key: "environment_map", label: "Env & Tech Map" },
]

/** CubeX (DRP) – matches cubex-sidebar.tsx */
const CUBEX_MODULES: SubscriptionModule[] = [
  { key: "dashboard", label: "Dashboard" },
  { key: "threats_hub", label: "Threats Hub" },
  { key: "workspace", label: "Workspace" },
  { key: "leaks", label: "Leaks" },
  { key: "on_demand_analysis", label: "On-Demand Analysis" },
  { key: "sentiment_analysis", label: "Sentiment Analysis" },
  { key: "identifiers", label: "Identifiers" },
  { key: "reports", label: "Generate Reports" },
  { key: "takedown_request", label: "Takedown Request" },
]

/** CubeIntel – matches cubeintel-sidebar.tsx */
const CUBEINTEL_MODULES: SubscriptionModule[] = [
  { key: "threat_landscape", label: "Threat Landscape" },
  { key: "adversary_profiles", label: "Adversary Profiles" },
  { key: "adversary_claims", label: "Adversary Claims" },
  { key: "iocs", label: "IOCs" },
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
