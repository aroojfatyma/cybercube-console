export type ScanIssue = {
  id: string
  title: string
  severity: "Critical" | "High" | "Medium" | "Low" | "Info"
  remediation: string
  description?: string
  evidence?: string
  category: string
  asset?: string
  assetId?: string
  organizationId?: string
  templateId?: string
  type?: string
  matchedAt?: string
}

export type ServiceFinding = {
  port: number
  protocol: "tcp" | "udp"
  service?: string
  banner?: string
  http?: {
    statusCode: number | null
    title?: string
    headers: Record<string, string>
    technologies: string[]
    cdn?: string | null
    framework?: string | null
  }
  tls?: {
    issuer?: string
    validFrom?: string
    validTo?: string
    protocols: string[]
    weakCiphers: boolean
  }
}

export type CloudExposure = {
  type: "s3" | "gcs" | "azure" | "unknown"
  bucket: string
  accessible: boolean
  evidence?: string
}

export type SubdomainFinding = {
  host: string
  sources: string[]
  dns: {
    A: string[]
    AAAA: string[]
    MX: string[]
    TXT: string[]
    NS: string[]
  }
  whois?: {
    registrar?: string
    created?: string
    expires?: string
    raw?: string
  }
  ips: string[]
  services: ServiceFinding[]
  cloudExposures: CloudExposure[]
  issues: ScanIssue[]
  riskScore: number
}

export type ScanReport = {
  domain: string
  scanTimestamp: string
  subdomains: SubdomainFinding[]
  issues: ScanIssue[]
  aggregate: {
    uniqueIPs: number
    openPorts: { port: number; count: number }[]
    technologies: string[]
    cloudExposures: number
    overallRiskScore: number
  }
}

export type IssueScanResult = {
  organizationId: string
  assetsScanned: number
  issues: ScanIssue[]
  summary: {
    critical: number
    high: number
    medium: number
    low: number
    newIssues: number
    resolvedIssues: number
  }
  completedAt: string
  scanTimestamp?: string
}
