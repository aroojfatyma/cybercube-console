import type { ServiceFinding, SubdomainFinding } from "./scan"

export type AssetCategory = "host" | "ip" | "service" | "technology"

export type AssetListRow = {
  id: string
  organization: string
  name: string
  domain: string
  ip: string
  type: string
  technology: string
  tags: string[]
  owner: string
  firstSeen: string
  lastSeen: string
  riskScore: number
  status: string
  criticality: string
  category: AssetCategory
  detail: {
    subdomain: SubdomainFinding
    ip?: string
    service?: ServiceFinding
    technology?: string
  }
}
