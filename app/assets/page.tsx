"use client"

import { useMemo, useState, useEffect } from "react"
import Link from "next/link"
import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useOrganizations } from "@/hooks/use-organizations"
import { collectAssetRows } from "@/lib/asset-utils"
import { cn } from "@/lib/utils"
import type { AssetListRow } from "@/types/assets"
import {
  AlertTriangle,
  Activity,
  Ban,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Download,
  Eye,
  Filter,
  FileSearch,
  Globe,
  GitBranch,
  Cloud,
  Server,
  Smartphone,
  Monitor,
  CreditCard,
  ScrollText,
  Users,
  Key,
  Layers,
  MoreHorizontal,
  PauseCircle,
  Plus,
  Radar,
  Search,
  Sparkles,
  ShieldAlert,
  ShieldCheck,
  Cpu,
  SlidersHorizontal,
  X,
} from "lucide-react"

type AssetTypeId =
  | "domains"
  | "hosts"
  | "ips"
  | "ipRanges"
  | "portsServices"
  | "technologies"
  | "apis"
  | "repos"
  | "certificates"
  | "cloudAssets"
  | "social"
  | "executives"
  | "mobileApps"
  | "webAssets"
  | "bins"
  | "rules"

type AssetDetail = {
  metadata: { label: string; value: string }[]
  riskIndicators: string[]
  relationships: { label: string; items: string[] }[]
  timeline: { label: string; value: string }[]
  notes: string[]
  tags: string[]
}

type AssetRow = {
  id: string
  name: string
  organization: string
  status: string
  risk: "Low" | "Medium" | "High"
  lastSeen: string
  detail: AssetDetail
  [key: string]: string | AssetDetail
}

type ColumnDef = {
  key: string
  label: string
  className?: string
}

type FilterDef = {
  key: string
  label: string
  options: string[]
}

type StatDef = {
  label: string
  value: number
  hint?: string
  tone?: "info" | "success" | "warning" | "danger"
  set?: {
    status?: string
    risk?: string
    context?: Record<string, string>
  }
}

const assetTypes: { id: AssetTypeId; label: string }[] = [
  { id: "domains", label: "Domains" },
  { id: "hosts", label: "Subdomains / Hosts" },
  { id: "ips", label: "IPs" },
  { id: "ipRanges", label: "IP Ranges" },
  { id: "portsServices", label: "Ports & Services" },
  { id: "technologies", label: "Technologies" },
  { id: "apis", label: "APIs" },
  { id: "repos", label: "DevOps / Repos" },
  { id: "certificates", label: "Certificates" },
  { id: "cloudAssets", label: "Cloud Assets" },
  { id: "social", label: "Social Media" },
  { id: "executives", label: "Executives" },
  { id: "mobileApps", label: "Mobile Apps" },
  { id: "webAssets", label: "Web Assets" },
  { id: "bins", label: "BINs" },
  { id: "rules", label: "Rules" },
]

const mockAssets: Record<AssetTypeId, AssetRow[]> = {
  domains: [
    {
      id: "domain-1",
      name: "northwind.com",
      registrar: "MarkMonitor",
      dnsProvider: "Cloudflare",
      tld: ".com",
      expiryStatus: "Active",
      status: "Live",
      risk: "Medium",
      organization: "Northwind Holdings",
      lastSeen: "2025-10-02",
      detail: {
        metadata: [
          { label: "Domain", value: "northwind.com" },
          { label: "Registrar", value: "MarkMonitor" },
          { label: "DNS Provider", value: "Cloudflare" },
          { label: "Expiry Status", value: "Active" },
        ],
        riskIndicators: ["TLS misconfig", "Open directory"],
        relationships: [
          { label: "Subdomains", items: ["api.northwind.com", "portal.northwind.com"] },
          { label: "Linked IPs", items: ["34.120.11.22"] },
        ],
        timeline: [
          { label: "Discovered", value: "2024-11-12" },
          { label: "Last Seen", value: "2025-10-02" },
        ],
        notes: ["Primary production domain.", "Reviewed weekly."],
        tags: ["Tier-1", "Production"],
      },
    },
    {
      id: "domain-2",
      name: "northwind.ai",
      registrar: "Namecheap",
      dnsProvider: "Route53",
      tld: ".ai",
      expiryStatus: "Expiring Soon",
      status: "Monitoring",
      risk: "High",
      organization: "Northwind Holdings",
      lastSeen: "2025-10-01",
      detail: {
        metadata: [
          { label: "Domain", value: "northwind.ai" },
          { label: "Registrar", value: "Namecheap" },
          { label: "DNS Provider", value: "Route53" },
          { label: "Expiry Status", value: "Expiring Soon" },
        ],
        riskIndicators: ["Upcoming expiration", "Unverified ownership"],
        relationships: [{ label: "Subdomains", items: ["docs.northwind.ai"] }],
        timeline: [
          { label: "Discovered", value: "2025-01-19" },
          { label: "Last Seen", value: "2025-10-01" },
        ],
        notes: ["Renewal pending confirmation."],
        tags: ["High Risk"],
      },
    },
    {
      id: "domain-3",
      name: "northwind-support.net",
      registrar: "GoDaddy",
      dnsProvider: "Akamai",
      tld: ".net",
      expiryStatus: "Expired",
      status: "Expired",
      risk: "High",
      organization: "Northwind Holdings",
      lastSeen: "2025-09-20",
      detail: {
        metadata: [
          { label: "Domain", value: "northwind-support.net" },
          { label: "Registrar", value: "GoDaddy" },
          { label: "DNS Provider", value: "Akamai" },
          { label: "Expiry Status", value: "Expired" },
        ],
        riskIndicators: ["Domain expired", "Potential takeover"],
        relationships: [{ label: "Linked IPs", items: ["103.18.45.90"] }],
        timeline: [
          { label: "Discovered", value: "2024-08-30" },
          { label: "Expired", value: "2025-09-15" },
        ],
        notes: ["Remove from marketing lists."],
        tags: ["Critical"],
      },
    },
  ],
  hosts: [
    {
      id: "host-1",
      name: "api.northwind.com",
      domain: "northwind.com",
      ip: "34.120.11.22",
      status: "Active",
      risk: "High",
      organization: "Northwind Holdings",
      lastSeen: "2025-10-02",
      environment: "Production",
      ownerTeam: "IT Ops",
      detail: {
        metadata: [
          { label: "Host", value: "api.northwind.com" },
          { label: "Domain", value: "northwind.com" },
          { label: "IP", value: "34.120.11.22" },
        ],
        riskIndicators: ["Public API exposure"],
        relationships: [{ label: "Services", items: ["HTTPS", "GraphQL"] }],
        timeline: [
          { label: "Discovered", value: "2024-05-12" },
          { label: "Last Seen", value: "2025-10-02" },
        ],
        notes: ["Monitor rate limits."],
        tags: ["Host", "API"],
      },
    },
  ],
  ips: [
    {
      id: "ip-1",
      name: "34.120.11.22",
      asn: "AS15169",
      provider: "GCP",
      country: "United States",
      exposure: "Public",
      status: "Active",
      risk: "Medium",
      organization: "Northwind Holdings",
      lastSeen: "2025-10-01",
      detail: {
        metadata: [
          { label: "IP", value: "34.120.11.22" },
          { label: "ASN", value: "AS15169" },
          { label: "Provider", value: "GCP" },
        ],
        riskIndicators: ["Public exposure"],
        relationships: [{ label: "Linked Hosts", items: ["api.northwind.com"] }],
        timeline: [
          { label: "Discovered", value: "2024-05-12" },
          { label: "Last Seen", value: "2025-10-01" },
        ],
        notes: ["Public IP in production."],
        tags: ["IP", "Cloud"],
      },
    },
    {
      id: "ip-2",
      name: "172.20.10.11",
      asn: "AS-private",
      provider: "On-Prem",
      country: "United States",
      exposure: "Private",
      status: "Monitoring",
      risk: "Low",
      organization: "Northwind Holdings",
      lastSeen: "2025-09-28",
      detail: {
        metadata: [
          { label: "IP", value: "172.20.10.11" },
          { label: "ASN", value: "AS-private" },
          { label: "Provider", value: "On-Prem" },
        ],
        riskIndicators: ["Internal access"],
        relationships: [{ label: "Linked Hosts", items: ["vpn.northwind.com"] }],
        timeline: [
          { label: "Discovered", value: "2023-07-08" },
          { label: "Last Seen", value: "2025-09-28" },
        ],
        notes: ["Internal only."],
        tags: ["IP", "Internal"],
      },
    },
  ],
  ipRanges: [
    {
      id: "range-1",
      name: "34.120.0.0/16",
      provider: "Google Cloud",
      region: "us-central1",
      exposure: "Public",
      status: "Active",
      risk: "Medium",
      organization: "Northwind Holdings",
      lastSeen: "2025-10-02",
      detail: {
        metadata: [
          { label: "Range", value: "34.120.0.0/16" },
          { label: "Provider", value: "Google Cloud" },
          { label: "Region", value: "us-central1" },
        ],
        riskIndicators: ["Public range exposure"],
        relationships: [{ label: "IPs", items: ["34.120.11.22", "34.120.18.41"] }],
        timeline: [
          { label: "Discovered", value: "2025-02-11" },
          { label: "Last Seen", value: "2025-10-02" },
        ],
        notes: ["Review firewall coverage."],
        tags: ["Cloud"],
      },
    },
    {
      id: "range-2",
      name: "172.20.10.0/24",
      provider: "On-Prem",
      region: "HQ",
      exposure: "Private",
      status: "Monitoring",
      risk: "Low",
      organization: "Northwind Holdings",
      lastSeen: "2025-09-28",
      detail: {
        metadata: [
          { label: "Range", value: "172.20.10.0/24" },
          { label: "Provider", value: "On-Prem" },
          { label: "Region", value: "HQ" },
        ],
        riskIndicators: ["Private range", "Restricted access"],
        relationships: [{ label: "Linked Services", items: ["VPN Gateway", "Bastion Hosts"] }],
        timeline: [
          { label: "Discovered", value: "2023-07-08" },
          { label: "Last Seen", value: "2025-09-28" },
        ],
        notes: ["Documented in network inventory."],
        tags: ["Internal"],
      },
    },
  ],
  portsServices: [
    {
      id: "svc-1",
      name: "HTTPS",
      port: "443",
      protocol: "TCP",
      host: "api.northwind.com",
      exposure: "Exposed",
      status: "Active",
      risk: "Medium",
      organization: "Northwind Holdings",
      lastSeen: "2025-10-02",
      serviceTier: "Internet",
      detail: {
        metadata: [
          { label: "Service", value: "HTTPS" },
          { label: "Port", value: "443" },
          { label: "Host", value: "api.northwind.com" },
        ],
        riskIndicators: ["TLS review pending"],
        relationships: [{ label: "Linked Hosts", items: ["api.northwind.com"] }],
        timeline: [
          { label: "Discovered", value: "2024-05-12" },
          { label: "Last Seen", value: "2025-10-02" },
        ],
        notes: ["Confirm TLS policy."],
        tags: ["Service"],
      },
    },
  ],
  technologies: [
    {
      id: "tech-1",
      name: "Next.js",
      version: "14.2",
      coverage: "Widespread",
      status: "Active",
      risk: "Low",
      organization: "Northwind Holdings",
      lastSeen: "2025-10-01",
      stack: "Frontend",
      detail: {
        metadata: [
          { label: "Technology", value: "Next.js" },
          { label: "Version", value: "14.2" },
          { label: "Coverage", value: "Widespread" },
        ],
        riskIndicators: ["Patch cadence OK"],
        relationships: [{ label: "Linked Hosts", items: ["portal.northwind.com"] }],
        timeline: [
          { label: "Discovered", value: "2023-04-22" },
          { label: "Last Seen", value: "2025-10-01" },
        ],
        notes: ["Ensure quarterly upgrades."],
        tags: ["Tech"],
      },
    },
  ],
  apis: [
    {
      id: "api-1",
      name: "Customer Identity API",
      visibility: "Public",
      auth: "OAuth2",
      exposure: "Exposed",
      status: "Active",
      risk: "High",
      organization: "Northwind Holdings",
      lastSeen: "2025-10-01",
      detail: {
        metadata: [
          { label: "API", value: "Customer Identity API" },
          { label: "Visibility", value: "Public" },
          { label: "Auth", value: "OAuth2" },
        ],
        riskIndicators: ["Exposed endpoints", "High usage spikes"],
        relationships: [{ label: "Linked Repo", items: ["northwind/identity-service"] }],
        timeline: [
          { label: "Discovered", value: "2024-09-03" },
          { label: "Last Seen", value: "2025-10-01" },
        ],
        notes: ["Confirm WAF policies."],
        tags: ["API", "External"],
      },
    },
    {
      id: "api-2",
      name: "Partner Fulfillment API",
      visibility: "Authenticated",
      auth: "mTLS",
      exposure: "Restricted",
      status: "Monitoring",
      risk: "Medium",
      organization: "Northwind Holdings",
      lastSeen: "2025-09-30",
      detail: {
        metadata: [
          { label: "API", value: "Partner Fulfillment API" },
          { label: "Visibility", value: "Authenticated" },
          { label: "Auth", value: "mTLS" },
        ],
        riskIndicators: ["Partner integrations"],
        relationships: [{ label: "Linked Domains", items: ["partners.northwind.com"] }],
        timeline: [
          { label: "Discovered", value: "2024-02-22" },
          { label: "Last Seen", value: "2025-09-30" },
        ],
        notes: ["Review partner access list quarterly."],
        tags: ["Partner"],
      },
    },
    {
      id: "api-3",
      name: "Legacy Partner API",
      visibility: "Public",
      auth: "API Key",
      exposure: "Exposed",
      status: "Deprecated",
      risk: "High",
      organization: "Northwind Holdings",
      lastSeen: "2025-08-18",
      detail: {
        metadata: [
          { label: "API", value: "Legacy Partner API" },
          { label: "Visibility", value: "Public" },
          { label: "Auth", value: "API Key" },
        ],
        riskIndicators: ["Deprecated endpoint", "Exposed traffic"],
        relationships: [{ label: "Linked Domains", items: ["legacy-api.northwind.com"] }],
        timeline: [
          { label: "Discovered", value: "2021-05-10" },
          { label: "Last Seen", value: "2025-08-18" },
        ],
        notes: ["Schedule deprecation alert."],
        tags: ["API", "Deprecated"],
      },
    },
  ],
  repos: [
    {
      id: "repo-1",
      name: "northwind/identity-service",
      platform: "GitHub",
      visibility: "Private",
      secrets: "None",
      lastCommit: "2025-09-28",
      status: "Active",
      risk: "Medium",
      organization: "Northwind Holdings",
      lastSeen: "2025-10-01",
      detail: {
        metadata: [
          { label: "Repository", value: "northwind/identity-service" },
          { label: "Platform", value: "GitHub" },
          { label: "Visibility", value: "Private" },
        ],
        riskIndicators: ["Secrets scan clean"],
        relationships: [{ label: "Linked APIs", items: ["Customer Identity API"] }],
        timeline: [
          { label: "Discovered", value: "2023-03-11" },
          { label: "Last Commit", value: "2025-09-28" },
        ],
        notes: ["CI pipeline validated."],
        tags: ["Repo", "Critical Service"],
      },
    },
    {
      id: "repo-2",
      name: "northwind/legacy-portal",
      platform: "GitLab",
      visibility: "Public",
      secrets: "Detected",
      lastCommit: "2025-06-18",
      status: "Monitoring",
      risk: "High",
      organization: "Northwind Holdings",
      lastSeen: "2025-09-12",
      detail: {
        metadata: [
          { label: "Repository", value: "northwind/legacy-portal" },
          { label: "Platform", value: "GitLab" },
          { label: "Visibility", value: "Public" },
        ],
        riskIndicators: ["Secret detected", "Legacy repo"],
        relationships: [{ label: "Linked Domains", items: ["legacy.northwind.com"] }],
        timeline: [
          { label: "Discovered", value: "2022-10-01" },
          { label: "Last Commit", value: "2025-06-18" },
        ],
        notes: ["Rotate leaked tokens."],
        tags: ["Repo", "Sensitive"],
      },
    },
  ],
  certificates: [
    {
      id: "cert-1",
      name: "northwind.com",
      issuer: "DigiCert",
      expiry: "2026-02-14",
      status: "Valid",
      risk: "Low",
      organization: "Northwind Holdings",
      lastSeen: "2025-10-01",
      detail: {
        metadata: [
          { label: "Certificate", value: "northwind.com" },
          { label: "Issuer", value: "DigiCert" },
          { label: "Expiry", value: "2026-02-14" },
        ],
        riskIndicators: ["Valid certificate"],
        relationships: [{ label: "Domains", items: ["northwind.com", "api.northwind.com"] }],
        timeline: [
          { label: "Issued", value: "2024-02-14" },
          { label: "Last Seen", value: "2025-10-01" },
        ],
        notes: ["Auto-renew enabled."],
        tags: ["TLS"],
      },
    },
    {
      id: "cert-2",
      name: "partners.northwind.com",
      issuer: "Let's Encrypt",
      expiry: "2025-11-02",
      status: "Expiring Soon",
      risk: "Medium",
      organization: "Northwind Holdings",
      lastSeen: "2025-09-30",
      detail: {
        metadata: [
          { label: "Certificate", value: "partners.northwind.com" },
          { label: "Issuer", value: "Let's Encrypt" },
          { label: "Expiry", value: "2025-11-02" },
        ],
        riskIndicators: ["Expiry in 30 days"],
        relationships: [{ label: "Domains", items: ["partners.northwind.com"] }],
        timeline: [
          { label: "Issued", value: "2025-08-04" },
          { label: "Last Seen", value: "2025-09-30" },
        ],
        notes: ["Renewal ticket open."],
        tags: ["TLS"],
      },
    },
  ],
  cloudAssets: [
    {
      id: "cloud-1",
      name: "northwind-prod-bucket",
      provider: "AWS",
      region: "us-east-1",
      service: "S3",
      exposure: "Public",
      status: "Active",
      risk: "High",
      organization: "Northwind Holdings",
      lastSeen: "2025-10-02",
      detail: {
        metadata: [
          { label: "Resource", value: "northwind-prod-bucket" },
          { label: "Provider", value: "AWS" },
          { label: "Region", value: "us-east-1" },
        ],
        riskIndicators: ["Public bucket", "Sensitive data"],
        relationships: [{ label: "Linked Domains", items: ["cdn.northwind.com"] }],
        timeline: [
          { label: "Discovered", value: "2025-03-18" },
          { label: "Last Seen", value: "2025-10-02" },
        ],
        notes: ["Escalated to cloud team."],
        tags: ["Cloud", "Critical"],
      },
    },
    {
      id: "cloud-2",
      name: "northwind-data-lake",
      provider: "Azure",
      region: "west-europe",
      service: "Blob Storage",
      exposure: "Restricted",
      status: "Monitoring",
      risk: "Medium",
      organization: "Northwind Holdings",
      lastSeen: "2025-09-27",
      detail: {
        metadata: [
          { label: "Resource", value: "northwind-data-lake" },
          { label: "Provider", value: "Azure" },
          { label: "Region", value: "west-europe" },
        ],
        riskIndicators: ["Private blob storage"],
        relationships: [{ label: "Linked Services", items: ["analytics.northwind.com"] }],
        timeline: [
          { label: "Discovered", value: "2024-09-10" },
          { label: "Last Seen", value: "2025-09-27" },
        ],
        notes: ["Ensure access reviews."],
        tags: ["Cloud"],
      },
    },
  ],
  social: [
    {
      id: "social-1",
      name: "Northwind Support",
      platform: "Instagram",
      verification: "Unverified",
      impersonationRisk: "High",
      status: "Monitoring",
      risk: "High",
      organization: "Northwind Holdings",
      lastSeen: "2025-10-01",
      detail: {
        metadata: [
          { label: "Account", value: "Northwind Support" },
          { label: "Platform", value: "Instagram" },
          { label: "Verification", value: "Unverified" },
        ],
        riskIndicators: ["Impersonation risk"],
        relationships: [{ label: "Executives", items: ["Sana Khalid"] }],
        timeline: [
          { label: "Discovered", value: "2025-06-14" },
          { label: "Last Seen", value: "2025-10-01" },
        ],
        notes: ["Monitor for takedown."],
        tags: ["Social", "Impersonation"],
      },
    },
    {
      id: "social-2",
      name: "Northwind Careers",
      platform: "LinkedIn",
      verification: "Verified",
      impersonationRisk: "Low",
      status: "Active",
      risk: "Low",
      organization: "Northwind Holdings",
      lastSeen: "2025-09-29",
      detail: {
        metadata: [
          { label: "Account", value: "Northwind Careers" },
          { label: "Platform", value: "LinkedIn" },
          { label: "Verification", value: "Verified" },
        ],
        riskIndicators: ["Official account"],
        relationships: [{ label: "Linked Domains", items: ["careers.northwind.com"] }],
        timeline: [
          { label: "Discovered", value: "2022-04-01" },
          { label: "Last Seen", value: "2025-09-29" },
        ],
        notes: ["Primary HR social account."],
        tags: ["Social"],
      },
    },
  ],
  executives: [
    {
      id: "exec-1",
      name: "Sana Khalid",
      role: "CISO",
      platform: "LinkedIn",
      assetType: "Executive Profile",
      status: "Active",
      risk: "Medium",
      organization: "Northwind Holdings",
      lastSeen: "2025-10-01",
      detail: {
        metadata: [
          { label: "Executive", value: "Sana Khalid" },
          { label: "Role", value: "CISO" },
          { label: "Platform", value: "LinkedIn" },
        ],
        riskIndicators: ["High follower count", "Brand impersonation risk"],
        relationships: [{ label: "Social Media", items: ["LinkedIn", "X"] }],
        timeline: [
          { label: "Discovered", value: "2023-01-18" },
          { label: "Last Seen", value: "2025-10-01" },
        ],
        notes: ["Monitor for impersonation."],
        tags: ["Executive"],
      },
    },
    {
      id: "exec-2",
      name: "Marco Nguyen",
      role: "CTO",
      platform: "X",
      assetType: "Executive Profile",
      status: "Monitoring",
      risk: "High",
      organization: "Northwind Holdings",
      lastSeen: "2025-09-30",
      detail: {
        metadata: [
          { label: "Executive", value: "Marco Nguyen" },
          { label: "Role", value: "CTO" },
          { label: "Platform", value: "X" },
        ],
        riskIndicators: ["Impersonation attempts detected"],
        relationships: [{ label: "Social Media", items: ["X", "LinkedIn"] }],
        timeline: [
          { label: "Discovered", value: "2023-08-01" },
          { label: "Last Seen", value: "2025-09-30" },
        ],
        notes: ["Escalate spoofing alerts."],
        tags: ["Executive"],
      },
    },
  ],
  mobileApps: [
    {
      id: "mobile-1",
      name: "Northwind Mobile",
      platform: "iOS",
      store: "App Store",
      status: "Active",
      risk: "Low",
      organization: "Northwind Holdings",
      lastSeen: "2025-09-28",
      detail: {
        metadata: [
          { label: "App", value: "Northwind Mobile" },
          { label: "Platform", value: "iOS" },
          { label: "Store", value: "App Store" },
        ],
        riskIndicators: ["Verified publisher"],
        relationships: [{ label: "Domains", items: ["mobile.northwind.com"] }],
        timeline: [
          { label: "Discovered", value: "2022-11-03" },
          { label: "Last Seen", value: "2025-09-28" },
        ],
        notes: ["Official release."],
        tags: ["Mobile"],
      },
    },
    {
      id: "mobile-2",
      name: "Northwind Rewards",
      platform: "Android",
      store: "Google Play",
      status: "Monitoring",
      risk: "Medium",
      organization: "Northwind Holdings",
      lastSeen: "2025-09-25",
      detail: {
        metadata: [
          { label: "App", value: "Northwind Rewards" },
          { label: "Platform", value: "Android" },
          { label: "Store", value: "Google Play" },
        ],
        riskIndicators: ["Permissions review"],
        relationships: [{ label: "Domains", items: ["rewards.northwind.com"] }],
        timeline: [
          { label: "Discovered", value: "2024-06-18" },
          { label: "Last Seen", value: "2025-09-25" },
        ],
        notes: ["Review permissions quarterly."],
        tags: ["Mobile"],
      },
    },
  ],
  webAssets: [
    {
      id: "web-1",
      name: "northwind.com/portal",
      hosting: "Cloudflare",
      exposure: "Public",
      status: "Active",
      risk: "Medium",
      organization: "Northwind Holdings",
      lastSeen: "2025-10-02",
      detail: {
        metadata: [
          { label: "Web Asset", value: "northwind.com/portal" },
          { label: "Hosting", value: "Cloudflare" },
          { label: "Exposure", value: "Public" },
        ],
        riskIndicators: ["Public portal"],
        relationships: [{ label: "Linked Services", items: ["SSO", "Payments API"] }],
        timeline: [
          { label: "Discovered", value: "2023-04-22" },
          { label: "Last Seen", value: "2025-10-02" },
        ],
        notes: ["Monitor login flows."],
        tags: ["Web"],
      },
    },
    {
      id: "web-2",
      name: "northwind.com/status",
      hosting: "Statuspage",
      exposure: "Public",
      status: "Active",
      risk: "Low",
      organization: "Northwind Holdings",
      lastSeen: "2025-10-01",
      detail: {
        metadata: [
          { label: "Web Asset", value: "northwind.com/status" },
          { label: "Hosting", value: "Statuspage" },
          { label: "Exposure", value: "Public" },
        ],
        riskIndicators: ["Low risk"],
        relationships: [{ label: "Linked Domains", items: ["status.northwind.com"] }],
        timeline: [
          { label: "Discovered", value: "2022-07-01" },
          { label: "Last Seen", value: "2025-10-01" },
        ],
        notes: ["External status page."],
        tags: ["Web"],
      },
    },
  ],
  bins: [
    {
      id: "bin-1",
      name: "542312",
      issuer: "Northwind Bank",
      region: "NA",
      exposure: "Open",
      status: "Monitoring",
      risk: "High",
      organization: "Northwind Holdings",
      lastSeen: "2025-09-29",
      detail: {
        metadata: [
          { label: "BIN", value: "542312" },
          { label: "Issuer", value: "Northwind Bank" },
          { label: "Region", value: "NA" },
        ],
        riskIndicators: ["BIN exposure detected"],
        relationships: [{ label: "Linked Domains", items: ["payments.northwind.com"] }],
        timeline: [
          { label: "Discovered", value: "2025-02-18" },
          { label: "Last Seen", value: "2025-09-29" },
        ],
        notes: ["Confirm with compliance team."],
        tags: ["Financial"],
      },
    },
    {
      id: "bin-2",
      name: "542399",
      issuer: "Northwind Bank",
      region: "EU",
      exposure: "Restricted",
      status: "Active",
      risk: "Medium",
      organization: "Northwind Holdings",
      lastSeen: "2025-09-26",
      detail: {
        metadata: [
          { label: "BIN", value: "542399" },
          { label: "Issuer", value: "Northwind Bank" },
          { label: "Region", value: "EU" },
        ],
        riskIndicators: ["Limited exposure"],
        relationships: [{ label: "Linked Services", items: ["Payment Gateway"] }],
        timeline: [
          { label: "Discovered", value: "2024-12-09" },
          { label: "Last Seen", value: "2025-09-26" },
        ],
        notes: ["Monitor for carding activity."],
        tags: ["Financial"],
      },
    },
  ],
  rules: [
    {
      id: "rule-1",
      name: "Shadow Domain Detection",
      category: "External Exposure",
      scope: "Domains",
      status: "Active",
      risk: "High",
      organization: "Northwind Holdings",
      lastSeen: "2025-10-01",
      ownerTeam: "Security",
      detail: {
        metadata: [
          { label: "Rule", value: "Shadow Domain Detection" },
          { label: "Category", value: "External Exposure" },
          { label: "Scope", value: "Domains" },
        ],
        riskIndicators: ["Unregistered brand domains", "High takeover risk"],
        relationships: [{ label: "Linked Assets", items: ["northwind-support.net"] }],
        timeline: [
          { label: "Created", value: "2024-09-01" },
          { label: "Last Updated", value: "2025-10-01" },
        ],
        notes: ["Alert on any newly discovered domain within 24 hours."],
        tags: ["Detection"],
      },
    },
    {
      id: "rule-2",
      name: "Expired Certificate Alert",
      category: "Compliance",
      scope: "Certificates",
      status: "Monitoring",
      risk: "Medium",
      organization: "Northwind Holdings",
      lastSeen: "2025-09-22",
      ownerTeam: "IT Ops",
      detail: {
        metadata: [
          { label: "Rule", value: "Expired Certificate Alert" },
          { label: "Category", value: "Compliance" },
          { label: "Scope", value: "Certificates" },
        ],
        riskIndicators: ["TLS expiry window < 14 days"],
        relationships: [{ label: "Linked Assets", items: ["gateway.northwind.com"] }],
        timeline: [
          { label: "Created", value: "2024-02-14" },
          { label: "Last Updated", value: "2025-09-22" },
        ],
        notes: ["Send alerts to compliance weekly."],
        tags: ["Compliance"],
      },
    },
  ],
}

const columnsByType: Record<AssetTypeId, ColumnDef[]> = {
  domains: [
    { key: "identity", label: "Asset", className: "w-[320px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "w-[200px] text-right" },
  ],
  hosts: [
    { key: "identity", label: "Asset", className: "w-[320px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "w-[200px] text-right" },
  ],
  ips: [
    { key: "identity", label: "Asset", className: "w-[320px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "w-[200px] text-right" },
  ],
  ipRanges: [
    { key: "identity", label: "Asset", className: "w-[320px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "w-[200px] text-right" },
  ],
  portsServices: [
    { key: "identity", label: "Asset", className: "w-[320px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "w-[200px] text-right" },
  ],
  technologies: [
    { key: "identity", label: "Asset", className: "w-[320px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "w-[200px] text-right" },
  ],
  apis: [
    { key: "identity", label: "Asset", className: "w-[320px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "w-[200px] text-right" },
  ],
  repos: [
    { key: "identity", label: "Asset", className: "w-[320px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "w-[200px] text-right" },
  ],
  certificates: [
    { key: "identity", label: "Asset", className: "w-[320px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "w-[200px] text-right" },
  ],
  cloudAssets: [
    { key: "identity", label: "Asset", className: "w-[320px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "w-[200px] text-right" },
  ],
  social: [
    { key: "identity", label: "Asset", className: "w-[320px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "w-[200px] text-right" },
  ],
  executives: [
    { key: "identity", label: "Asset", className: "w-[320px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "w-[200px] text-right" },
  ],
  mobileApps: [
    { key: "identity", label: "Asset", className: "w-[320px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "w-[200px] text-right" },
  ],
  webAssets: [
    { key: "identity", label: "Asset", className: "w-[320px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "w-[200px] text-right" },
  ],
  bins: [
    { key: "identity", label: "Asset", className: "w-[320px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "w-[200px] text-right" },
  ],
  rules: [
    { key: "identity", label: "Asset", className: "w-[320px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "w-[200px] text-right" },
  ],
}

const filtersByType: Record<AssetTypeId, FilterDef[]> = {
  domains: [
    { key: "tld", label: "TLD", options: [".com", ".ai", ".net"] },
    { key: "registrar", label: "Registrar", options: ["MarkMonitor", "Namecheap", "GoDaddy"] },
    { key: "expiryStatus", label: "Expiry Status", options: ["Active", "Expiring Soon", "Expired"] },
    { key: "dnsProvider", label: "DNS Provider", options: ["Cloudflare", "Route53", "Akamai"] },
  ],
  hosts: [
    { key: "environment", label: "Environment", options: ["Production", "Staging", "Development"] },
    { key: "ownerTeam", label: "Owner Team", options: ["IT Ops", "Security", "Marketing"] },
  ],
  ips: [
    { key: "asn", label: "ASN", options: ["AS15169", "AS13335", "AS20940"] },
    { key: "country", label: "Country", options: ["United States", "Canada", "Germany"] },
    { key: "provider", label: "Cloud Provider", options: ["AWS", "Azure", "GCP", "On-Prem"] },
    { key: "exposure", label: "Exposure Type", options: ["Public", "Private"] },
  ],
  ipRanges: [
    { key: "provider", label: "Provider", options: ["Google Cloud", "On-Prem"] },
    { key: "exposure", label: "Exposure", options: ["Public", "Private"] },
  ],
  portsServices: [
    { key: "protocol", label: "Protocol", options: ["TCP", "UDP", "HTTP"] },
    { key: "serviceTier", label: "Service Tier", options: ["Internet", "Internal"] },
  ],
  technologies: [
    { key: "stack", label: "Stack", options: ["Frontend", "Backend", "Database"] },
    { key: "coverage", label: "Coverage", options: ["Widespread", "Limited"] },
  ],
  apis: [
    { key: "visibility", label: "Visibility", options: ["Public", "Authenticated"] },
    { key: "auth", label: "Auth", options: ["OAuth2", "mTLS", "API Key"] },
    { key: "exposure", label: "Exposure", options: ["Exposed", "Restricted"] },
  ],
  repos: [
    { key: "platform", label: "Platform", options: ["GitHub", "GitLab", "Bitbucket"] },
    { key: "visibility", label: "Visibility", options: ["Public", "Private"] },
    { key: "secrets", label: "Secrets Detected", options: ["None", "Detected"] },
  ],
  certificates: [
    { key: "issuer", label: "Issuer", options: ["DigiCert", "Let's Encrypt"] },
    { key: "status", label: "Status", options: ["Valid", "Expiring Soon"] },
  ],
  cloudAssets: [
    { key: "provider", label: "Provider", options: ["AWS", "Azure", "GCP"] },
    { key: "exposure", label: "Exposure", options: ["Public", "Restricted"] },
  ],
  social: [
    { key: "platform", label: "Platform", options: ["Instagram", "LinkedIn", "X"] },
    { key: "verification", label: "Verified", options: ["Verified", "Unverified"] },
    { key: "impersonationRisk", label: "Impersonation Risk", options: ["Low", "High"] },
  ],
  executives: [
    { key: "platform", label: "Platform", options: ["LinkedIn", "X"] },
    { key: "role", label: "Role", options: ["CISO", "CTO", "CEO"] },
  ],
  mobileApps: [
    { key: "platform", label: "Platform", options: ["iOS", "Android"] },
    { key: "store", label: "Store", options: ["App Store", "Google Play"] },
  ],
  webAssets: [
    { key: "hosting", label: "Hosting", options: ["Cloudflare", "Statuspage"] },
    { key: "exposure", label: "Exposure", options: ["Public", "Restricted"] },
  ],
  bins: [
    { key: "region", label: "Region", options: ["NA", "EU"] },
    { key: "exposure", label: "Exposure", options: ["Open", "Restricted"] },
  ],
  rules: [
    { key: "category", label: "Category", options: ["External Exposure", "Compliance"] },
    { key: "scope", label: "Scope", options: ["Domains", "Certificates"] },
    { key: "ownerTeam", label: "Owner Team", options: ["Security", "IT Ops"] },
  ],
}

const searchFieldsByType: Record<AssetTypeId, string[]> = {
  domains: ["name", "registrar", "dnsProvider"],
  hosts: ["name", "domain", "ip"],
  ips: ["name", "asn", "provider", "country"],
  ipRanges: ["name", "provider", "region"],
  portsServices: ["name", "host", "port"],
  technologies: ["name", "version", "coverage"],
  apis: ["name", "visibility", "auth"],
  repos: ["name", "platform", "visibility"],
  certificates: ["name", "issuer", "expiry"],
  cloudAssets: ["name", "provider", "region"],
  social: ["name", "platform", "verification"],
  executives: ["name", "role", "platform"],
  mobileApps: ["name", "platform", "store"],
  webAssets: ["name", "hosting", "exposure"],
  bins: ["name", "issuer", "region"],
  rules: ["name", "category", "scope"],
}

const searchPlaceholdersByType: Record<AssetTypeId, string> = {
  domains: "Search domain, registrar, keyword...",
  hosts: "Search hostname, parent domain, IP...",
  ips: "Search IP, ASN, country, keyword...",
  ipRanges: "Search range, provider, region...",
  portsServices: "Search service, port, protocol...",
  technologies: "Search technology, version, stack...",
  apis: "Search API, exposure, auth...",
  repos: "Search repository, platform, visibility...",
  certificates: "Search certificate, issuer, expiry...",
  cloudAssets: "Search cloud asset, provider, account...",
  social: "Search account, platform, status...",
  executives: "Search executive, role, platform...",
  mobileApps: "Search app, store, platform...",
  webAssets: "Search web asset, hosting, exposure...",
  bins: "Search BIN, issuer, region...",
  rules: "Search rule, category, scope...",
}

type AttributeItem = {
  label: string
  value: string
}

type AttributeGroup = {
  title: string
  items: AttributeItem[]
}

type AssetTypeMeta = {
  label: string
  icon: (props: { className?: string }) => JSX.Element
}

const assetTypeMeta: Record<AssetTypeId, AssetTypeMeta> = {
  domains: { label: "Domain", icon: Globe },
  hosts: { label: "Subdomain", icon: Server },
  ips: { label: "IP", icon: Activity },
  ipRanges: { label: "IP Range", icon: Layers },
  portsServices: { label: "Service", icon: Key },
  technologies: { label: "Technology", icon: Cpu },
  apis: { label: "API", icon: Key },
  repos: { label: "Repository", icon: GitBranch },
  certificates: { label: "Certificate", icon: ShieldCheck },
  cloudAssets: { label: "Cloud", icon: Cloud },
  social: { label: "Social", icon: Users },
  executives: { label: "Executive", icon: Users },
  mobileApps: { label: "Mobile App", icon: Smartphone },
  webAssets: { label: "Web Asset", icon: Monitor },
  bins: { label: "BIN", icon: CreditCard },
  rules: { label: "Rule", icon: ScrollText },
}

const mapCriticality = (value: AssetListRow["criticality"]): AssetRow["risk"] => {
  if (value === "critical") return "High"
  if (value === "high") return "High"
  if (value === "medium") return "Medium"
  return "Low"
}

const mapStatus = (value: AssetListRow["status"]) => (value === "managed" ? "Managed" : "Unmanaged")

const getAssetStatus = (row: AssetRow) => {
  if (row.status === "Deprecated" || row.status === "Expired") return "Deprecated"
  if (row.status === "Monitoring" || row.status === "Expiring Soon") return "Monitoring"
  if (row.status === "Unmanaged") return "Dormant"
  return "Active"
}

const normalizeStatusFilter = (value: string) => {
  if (["Active", "Live", "Managed", "Valid"].includes(value)) return "Active"
  if (["Monitoring", "Expiring Soon"].includes(value)) return "Monitoring"
  if (["Expired", "Deprecated"].includes(value)) return "Deprecated"
  if (value === "Unmanaged") return "Dormant"
  return value
}

const getStatTone = (label: string): StatDef["tone"] => {
  const lower = label.toLowerCase()
  if (lower.includes("high") || lower.includes("critical") || lower.includes("expired")) return "danger"
  if (lower.includes("medium") || lower.includes("monitor")) return "warning"
  if (lower.includes("low") || lower.includes("active") || lower.includes("secure")) return "success"
  return "info"
}

const getStatIcon = (label: string) => {
  const lower = label.toLowerCase()
  if (lower.includes("total")) return Layers
  if (lower.includes("active")) return CheckCircle2
  if (lower.includes("monitor")) return Radar
  if (lower.includes("expired") || lower.includes("deprecated")) return CalendarClock
  if (lower.includes("high") || lower.includes("critical")) return AlertTriangle
  if (lower.includes("new") || lower.includes("recent")) return Sparkles
  if (lower.includes("exposed")) return ShieldAlert
  return Activity
}

const formatAttribute = (label: string, value?: string) => {
  if (!value) return null
  return { label, value }
}

const buildGroup = (title: string, items: Array<AttributeItem | null>): AttributeGroup | null => {
  const filtered = items.filter(Boolean) as AttributeItem[]
  if (filtered.length === 0) return null
  return { title, items: filtered.slice(0, 2) }
}

const getSecondaryIdentifier = (activeType: AssetTypeId, row: AssetRow) => {
  switch (activeType) {
    case "domains":
      return row.registrar ? `Registrar: ${row.registrar}` : row.dnsProvider ? `DNS: ${row.dnsProvider}` : undefined
    case "hosts":
      return [row.domain, row.ip].filter(Boolean).join(" • ")
    case "ips":
      return [row.asn, row.country].filter(Boolean).join(" • ")
    case "ipRanges":
      return [row.region, row.provider].filter(Boolean).join(" • ")
    case "portsServices": {
      const portProtocol = row.port ? `${row.port}${row.protocol ? `/${row.protocol}` : ""}` : ""
      return [row.host, portProtocol].filter(Boolean).join(" • ")
    }
    case "technologies":
      return [row.version, row.coverage].filter(Boolean).join(" • ")
    case "apis":
      return [row.visibility, row.auth].filter(Boolean).join(" • ")
    case "repos":
      return [row.platform, row.visibility].filter(Boolean).join(" • ")
    case "certificates":
      return [row.issuer, row.expiry].filter(Boolean).join(" • ")
    case "cloudAssets":
      return [row.provider, row.region].filter(Boolean).join(" • ")
    case "social":
      return [row.platform, row.verification].filter(Boolean).join(" • ")
    case "executives":
      return [row.role, row.platform].filter(Boolean).join(" • ")
    case "mobileApps":
      return [row.platform, row.store].filter(Boolean).join(" • ")
    case "webAssets":
      return [row.hosting, row.exposure].filter(Boolean).join(" • ")
    case "bins":
      return [row.issuer, row.region].filter(Boolean).join(" • ")
    case "rules":
      return [row.category, row.scope].filter(Boolean).join(" • ")
    default:
      return undefined
  }
}

const getAttributeGroups = (activeType: AssetTypeId, row: AssetRow): AttributeGroup[] => {
  const groups = [
    activeType === "domains"
      ? buildGroup("Registry", [formatAttribute("Registrar", row.registrar), formatAttribute("DNS", row.dnsProvider)])
      : null,
    activeType === "domains"
      ? buildGroup("Lifecycle", [formatAttribute("Expiry", row.expiryStatus), formatAttribute("TLD", row.tld)])
      : null,
    activeType === "hosts"
      ? buildGroup("Network", [formatAttribute("Domain", row.domain), formatAttribute("IP", row.ip)])
      : null,
    activeType === "hosts"
      ? buildGroup("Environment", [
          formatAttribute("Tier", row.environment),
          formatAttribute("Last Seen", row.lastSeen),
        ])
      : null,
    activeType === "ips"
      ? buildGroup("Network", [formatAttribute("ASN", row.asn), formatAttribute("Country", row.country)])
      : null,
    activeType === "ips"
      ? buildGroup("Platform", [formatAttribute("Provider", row.provider), formatAttribute("Exposure", row.exposure)])
      : null,
    activeType === "ipRanges"
      ? buildGroup("Network", [formatAttribute("Region", row.region), formatAttribute("Provider", row.provider)])
      : null,
    activeType === "ipRanges"
      ? buildGroup("Exposure", [formatAttribute("Exposure", row.exposure), formatAttribute("Status", row.status)])
      : null,
    activeType === "portsServices"
      ? buildGroup("Service", [formatAttribute("Port", row.port), formatAttribute("Protocol", row.protocol)])
      : null,
    activeType === "portsServices"
      ? buildGroup("Host", [formatAttribute("Host", row.host), formatAttribute("Tier", row.serviceTier)])
      : null,
    activeType === "technologies"
      ? buildGroup("Stack", [formatAttribute("Version", row.version), formatAttribute("Stack", row.stack)])
      : null,
    activeType === "technologies"
      ? buildGroup("Coverage", [formatAttribute("Coverage", row.coverage), formatAttribute("Last Seen", row.lastSeen)])
      : null,
    activeType === "apis"
      ? buildGroup("Access", [formatAttribute("Visibility", row.visibility), formatAttribute("Auth", row.auth)])
      : null,
    activeType === "apis"
      ? buildGroup("Exposure", [formatAttribute("Exposure", row.exposure), formatAttribute("Last Seen", row.lastSeen)])
      : null,
    activeType === "repos"
      ? buildGroup("Platform", [formatAttribute("Platform", row.platform), formatAttribute("Visibility", row.visibility)])
      : null,
    activeType === "repos"
      ? buildGroup("Security", [formatAttribute("Secrets", row.secrets), formatAttribute("Last Commit", row.lastCommit)])
      : null,
    activeType === "certificates"
      ? buildGroup("Issuer", [formatAttribute("Issuer", row.issuer), formatAttribute("Expiry", row.expiry)])
      : null,
    activeType === "certificates"
      ? buildGroup("State", [formatAttribute("Status", row.status), formatAttribute("Last Seen", row.lastSeen)])
      : null,
    activeType === "cloudAssets"
      ? buildGroup("Cloud", [formatAttribute("Provider", row.provider), formatAttribute("Region", row.region)])
      : null,
    activeType === "cloudAssets"
      ? buildGroup("Service", [formatAttribute("Service", row.service), formatAttribute("Exposure", row.exposure)])
      : null,
    activeType === "social"
      ? buildGroup("Account", [formatAttribute("Platform", row.platform), formatAttribute("Verified", row.verification)])
      : null,
    activeType === "social"
      ? buildGroup("Risk Signals", [
          formatAttribute("Impersonation", row.impersonationRisk),
          formatAttribute("Last Seen", row.lastSeen),
        ])
      : null,
    activeType === "executives"
      ? buildGroup("Profile", [formatAttribute("Role", row.role), formatAttribute("Platform", row.platform)])
      : null,
    activeType === "executives"
      ? buildGroup("Exposure", [formatAttribute("Asset", row.assetType), formatAttribute("Last Seen", row.lastSeen)])
      : null,
    activeType === "mobileApps"
      ? buildGroup("Storefront", [formatAttribute("Platform", row.platform), formatAttribute("Store", row.store)])
      : null,
    activeType === "mobileApps"
      ? buildGroup("State", [formatAttribute("Status", row.status), formatAttribute("Last Seen", row.lastSeen)])
      : null,
    activeType === "webAssets"
      ? buildGroup("Hosting", [formatAttribute("Hosting", row.hosting), formatAttribute("Exposure", row.exposure)])
      : null,
    activeType === "webAssets"
      ? buildGroup("State", [formatAttribute("Status", row.status), formatAttribute("Last Seen", row.lastSeen)])
      : null,
    activeType === "bins"
      ? buildGroup("Issuer", [formatAttribute("Issuer", row.issuer), formatAttribute("Region", row.region)])
      : null,
    activeType === "bins"
      ? buildGroup("Exposure", [formatAttribute("Exposure", row.exposure), formatAttribute("Last Seen", row.lastSeen)])
      : null,
    activeType === "rules"
      ? buildGroup("Scope", [formatAttribute("Category", row.category), formatAttribute("Scope", row.scope)])
      : null,
    activeType === "rules"
      ? buildGroup("Lifecycle", [formatAttribute("Status", row.status), formatAttribute("Last Updated", row.lastSeen)])
      : null,
  ]

  return groups.filter(Boolean) as AttributeGroup[]
}

const getInlineBadges = (row: AssetRow) => {
  const badges: { label: string; tone: "info" | "warning" | "danger" }[] = []
  if (row.risk === "High") {
    badges.push({ label: "High Risk", tone: "danger" })
  }
  if (row.status === "Monitoring") {
    badges.push({ label: "Changed", tone: "warning" })
  }
  if (row.lastSeen) {
    const lastSeen = new Date(row.lastSeen)
    const now = new Date()
    const diffDays = Math.floor((now.getTime() - lastSeen.getTime()) / (1000 * 60 * 60 * 24))
    if (diffDays <= 14) {
      badges.push({ label: "New", tone: "info" })
    }
  }
  return badges
}

export default function AssetsPage() {
  const { organizations, selectedOrganization } = useOrganizations()
  const scopedOrganizations = selectedOrganization ? [selectedOrganization] : organizations
  const assetRows = useMemo(() => collectAssetRows(scopedOrganizations), [scopedOrganizations])

  const hostRows = useMemo(() => {
    const rows = assetRows.filter((asset) => asset.category === "host")
    return rows.map<AssetRow>((asset) => ({
      id: asset.id,
      name: asset.name,
      domain: asset.domain,
      ip: asset.ip,
      status: mapStatus(asset.status),
      risk: mapCriticality(asset.criticality),
      organization: asset.organization,
      lastSeen: asset.lastSeen,
      environment: "Production",
      ownerTeam: "IT Ops",
      detail: {
        metadata: [
          { label: "Host", value: asset.name },
          { label: "Domain", value: asset.domain },
          { label: "IP", value: asset.ip },
        ],
        riskIndicators: ["Service exposure", "TLS review"],
        relationships: [
          { label: "Linked Services", items: [asset.type] },
          { label: "Technologies", items: [asset.technology] },
        ],
        timeline: [
          { label: "Discovered", value: asset.discovered },
          { label: "Last Seen", value: asset.lastSeen },
        ],
        notes: ["Imported from existing inventory."],
        tags: asset.tags,
      },
    }))
  }, [assetRows])

  const ipRows = useMemo(() => {
    const rows = assetRows.filter((asset) => asset.category === "ip")
    return rows.map<AssetRow>((asset) => ({
      id: asset.id,
      name: asset.ip,
      asn: "AS15169",
      provider: "GCP",
      country: "United States",
      exposure: "Public",
      status: mapStatus(asset.status),
      risk: mapCriticality(asset.criticality),
      organization: asset.organization,
      lastSeen: asset.lastSeen,
      detail: {
        metadata: [
          { label: "IP", value: asset.ip },
          { label: "ASN", value: "AS15169" },
          { label: "Provider", value: "GCP" },
        ],
        riskIndicators: ["Public exposure"],
        relationships: [
          { label: "Linked Hosts", items: [asset.name] },
          { label: "Services", items: [asset.type] },
        ],
        timeline: [
          { label: "Discovered", value: asset.discovered },
          { label: "Last Seen", value: asset.lastSeen },
        ],
        notes: ["Monitor firewall policies."],
        tags: asset.tags,
      },
    }))
  }, [assetRows])

  const serviceRows = useMemo(() => {
    const rows = assetRows.filter((asset) => asset.category === "service")
    return rows.map<AssetRow>((asset) => ({
      id: asset.id,
      name: asset.type,
      port: asset.port?.toString() ?? "443",
      protocol: asset.protocol ?? "TCP",
      host: asset.name,
      exposure: asset.port && asset.port > 1024 ? "Restricted" : "Exposed",
      status: mapStatus(asset.status),
      risk: mapCriticality(asset.criticality),
      organization: asset.organization,
      lastSeen: asset.lastSeen,
      serviceTier: "Internet",
      detail: {
        metadata: [
          { label: "Service", value: asset.type },
          { label: "Port", value: asset.port?.toString() ?? "443" },
          { label: "Host", value: asset.name },
        ],
        riskIndicators: ["Service exposed"],
        relationships: [{ label: "Linked Hosts", items: [asset.name] }],
        timeline: [
          { label: "Discovered", value: asset.discovered },
          { label: "Last Seen", value: asset.lastSeen },
        ],
        notes: ["Review service banner."],
        tags: asset.tags,
      },
    }))
  }, [assetRows])

  const technologyRows = useMemo(() => {
    const rows = assetRows.filter((asset) => asset.category === "technology")
    return rows.map<AssetRow>((asset) => ({
      id: asset.id,
      name: asset.technology,
      version: "v2.4.1",
      coverage: "Widespread",
      status: mapStatus(asset.status),
      risk: mapCriticality(asset.criticality),
      organization: asset.organization,
      lastSeen: asset.lastSeen,
      stack: "Backend",
      detail: {
        metadata: [
          { label: "Technology", value: asset.technology },
          { label: "Version", value: "v2.4.1" },
          { label: "Coverage", value: "Widespread" },
        ],
        riskIndicators: ["Patch cadence review"],
        relationships: [{ label: "Linked Hosts", items: [asset.name] }],
        timeline: [
          { label: "Discovered", value: asset.discovered },
          { label: "Last Seen", value: asset.lastSeen },
        ],
        notes: ["Track patching schedule."],
        tags: asset.tags,
      },
    }))
  }, [assetRows])

  const assetsByType: Record<AssetTypeId, AssetRow[]> = useMemo(
    () => ({
      ...mockAssets,
      hosts: hostRows.length ? hostRows : mockAssets.hosts,
      ips: ipRows.length ? ipRows : mockAssets.ips,
      portsServices: serviceRows.length ? serviceRows : mockAssets.portsServices,
      technologies: technologyRows.length ? technologyRows : mockAssets.technologies,
    }),
    [hostRows, ipRows, serviceRows, technologyRows],
  )

  const [activeType, setActiveType] = useState<AssetTypeId>("domains")
  const [isSwitching, setIsSwitching] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [orgFilter, setOrgFilter] = useState(selectedOrganization?.name ?? "All organizations")
  const [statusFilter, setStatusFilter] = useState("All")
  const [riskFilter, setRiskFilter] = useState("All")
  const [contextFilters, setContextFilters] = useState<Record<string, string>>({})
  const [selectedAsset, setSelectedAsset] = useState<AssetRow | null>(null)
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false)

  useEffect(() => {
    setContextFilters({})
    setSelectedAsset(null)
    setStatusFilter("All")
    setRiskFilter("All")
    setShowAdvancedFilters(false)
    setIsSwitching(true)
    const timeout = window.setTimeout(() => setIsSwitching(false), 320)
    return () => window.clearTimeout(timeout)
  }, [activeType])

  const activeRows = assetsByType[activeType]
  const activeColumns = columnsByType[activeType]
  const contextFiltersForType = filtersByType[activeType]
  const searchFields = searchFieldsByType[activeType]
  const searchPlaceholder = searchPlaceholdersByType[activeType]
  const primaryFiltersForType = useMemo(() => contextFiltersForType.slice(0, 2), [contextFiltersForType])
  const advancedFiltersForType = useMemo(() => contextFiltersForType.slice(2), [contextFiltersForType])
  const hasAdvancedFilters = advancedFiltersForType.length > 0 || organizations.length > 1
  const activeTypeLabel = useMemo(
    () => assetTypes.find((type) => type.id === activeType)?.label ?? "Assets",
    [activeType],
  )

  const statusOptions = useMemo(() => {
    const values = Array.from(new Set(activeRows.map((row) => getAssetStatus(row))))
    return ["All", ...values]
  }, [activeRows])

  const riskOptions = useMemo(() => {
    const values = Array.from(new Set(activeRows.map((row) => row.risk)))
    return ["All", ...values]
  }, [activeRows])

  const filteredRows = useMemo(() => {
    return activeRows.filter((row) => {
      const matchesOrg = orgFilter === "All organizations" || row.organization === orgFilter
      const matchesStatus = statusFilter === "All" || getAssetStatus(row) === statusFilter
      const matchesRisk = riskFilter === "All" || row.risk === riskFilter
      const matchesContext = contextFiltersForType.every((filter) => {
        const value = contextFilters[filter.key]
        if (!value || value === "All") return true
        return row[filter.key] === value
      })
      const query = searchQuery.trim().toLowerCase()
      const matchesSearch =
        !query ||
        searchFields.some((field) => {
          const value = row[field]
          return typeof value === "string" && value.toLowerCase().includes(query)
        })
      return matchesOrg && matchesStatus && matchesRisk && matchesContext && matchesSearch
    })
  }, [activeRows, contextFilters, contextFiltersForType, orgFilter, riskFilter, searchFields, searchQuery, statusFilter])

  const stats = useMemo<StatDef[]>(() => {
    switch (activeType) {
      case "domains":
        return [
          { label: "Total Domains", value: activeRows.length },
          {
            label: "Active Domains",
            value: activeRows.filter((row) => getAssetStatus(row) === "Active").length,
            set: { status: "Active" },
          },
          {
            label: "Expired Domains",
            value: activeRows.filter((row) => row.expiryStatus === "Expired").length,
            set: { context: { expiryStatus: "Expired" } },
          },
          {
            label: "High-Risk Domains",
            value: activeRows.filter((row) => row.risk === "High").length,
            set: { risk: "High" },
          },
          {
            label: "Recently Discovered",
            value: activeRows.filter((row) => row.lastSeen >= "2025-09-28").length,
          },
        ]
      case "ips":
        return [
          { label: "Total IPs", value: activeRows.length },
          {
            label: "Cloud IPs",
            value: activeRows.filter((row) => row.provider !== "On-Prem").length,
            set: { context: { provider: "GCP" } },
          },
          {
            label: "On-Prem IPs",
            value: activeRows.filter((row) => row.provider === "On-Prem").length,
            set: { context: { provider: "On-Prem" } },
          },
          {
            label: "High-Risk IPs",
            value: activeRows.filter((row) => row.risk === "High").length,
            set: { risk: "High" },
          },
          {
            label: "Exposed Services",
            value: activeRows.filter((row) => row.exposure === "Public").length,
            set: { context: { exposure: "Public" } },
          },
        ]
      case "apis":
        return [
          { label: "Public APIs", value: activeRows.filter((row) => row.visibility === "Public").length },
          { label: "Authenticated APIs", value: activeRows.filter((row) => row.visibility === "Authenticated").length },
          { label: "Exposed APIs", value: activeRows.filter((row) => row.exposure === "Exposed").length },
          { label: "Deprecated APIs", value: activeRows.filter((row) => row.status === "Deprecated").length },
        ]
      default:
        return [
          { label: "Total Assets", value: activeRows.length },
          {
            label: "High Risk",
            value: activeRows.filter((row) => row.risk === "High").length,
            set: { risk: "High" },
          },
          {
            label: "Active",
            value: activeRows.filter((row) => getAssetStatus(row) === "Active").length,
            set: { status: "Active" },
          },
          {
            label: "Monitoring",
            value: activeRows.filter((row) => getAssetStatus(row) === "Monitoring").length,
            set: { status: "Monitoring" },
          },
        ]
    }
  }, [activeRows, activeType])

  const applyStatFilter = (stat: StatDef) => {
    if (!stat.set) return
    if (stat.set.status) setStatusFilter(normalizeStatusFilter(stat.set.status))
    if (stat.set.risk) setRiskFilter(stat.set.risk)
    if (stat.set.context) setContextFilters((prev) => ({ ...prev, ...stat.set?.context }))
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="px-4 sm:px-6 pb-8 sm:pb-10 pt-4 sm:pt-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-balance">Asset Inventory</h1>
              <p className="mt-1 text-muted-foreground">
                Intelligence-driven inventory across domains, infrastructure, and exposure surfaces.
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline">
                <Download className="mr-2 h-4 w-4" />
                Export
              </Button>
              <Link href="/assets/new">
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Asset
                </Button>
              </Link>
            </div>
          </div>

          <div className="mt-6 space-y-5">
            <div className="rounded-2xl border border-border/70 bg-card/70 p-3 shadow-sm">
              <div className="flex flex-wrap gap-2">
                {assetTypes.map((type) => (
                  <button
                    key={type.id}
                    type="button"
                    onClick={() => setActiveType(type.id)}
                    className={cn(
                      "whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition",
                      activeType === type.id
                        ? "border border-primary/60 bg-primary/20 text-primary shadow-sm"
                        : "border border-transparent text-muted-foreground hover:border-border/60 hover:text-foreground",
                    )}
                  >
                    {type.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-border/70 bg-card/70 shadow-sm">
              <div className="grid gap-3 p-3 sm:grid-cols-2 xl:grid-cols-5">
                {stats.map((stat) => {
                  const tone = stat.tone ?? getStatTone(stat.label)
                  const toneClass =
                    tone === "danger"
                      ? "text-rose-400"
                      : tone === "warning"
                        ? "text-amber-400"
                        : tone === "success"
                          ? "text-emerald-400"
                          : "text-sky-400"
                  const Icon = getStatIcon(stat.label)
                  return (
                    <button
                      key={stat.label}
                      type="button"
                      onClick={() => applyStatFilter(stat)}
                      className="rounded-xl border border-border/70 bg-muted/20 px-4 py-3 text-left transition hover:border-primary/50"
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-xs uppercase text-muted-foreground">{stat.label}</p>
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-muted/40">
                          <Icon className="h-4 w-4 text-muted-foreground" />
                        </span>
                      </div>
                      <p className={cn("mt-2 text-2xl font-semibold", toneClass)}>{stat.value.toLocaleString()}</p>
                      {stat.hint ? <p className="text-xs text-muted-foreground">{stat.hint}</p> : null}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-border/70 bg-card/70 p-4 shadow-sm">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder={searchPlaceholder}
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    className="h-11 pl-9"
                  />
                </div>
                <Separator className="hidden h-9 lg:block" orientation="vertical" />
                <div className="flex flex-wrap items-center gap-2">
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="h-9 w-[170px]">
                      <Filter className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      {statusOptions.map((status) => (
                        <SelectItem key={status} value={status}>
                          {status}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={riskFilter} onValueChange={setRiskFilter}>
                    <SelectTrigger className="h-9 w-[170px]">
                      <AlertTriangle className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
                      <SelectValue placeholder="Risk" />
                    </SelectTrigger>
                    <SelectContent>
                      {riskOptions.map((risk) => (
                        <SelectItem key={risk} value={risk}>
                          {risk}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {primaryFiltersForType.map((filter) => (
                    <Select
                      key={filter.key}
                      value={contextFilters[filter.key] ?? "All"}
                      onValueChange={(value) => setContextFilters((prev) => ({ ...prev, [filter.key]: value }))}
                    >
                      <SelectTrigger className="h-9 w-[190px]">
                        <Filter className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
                        <SelectValue placeholder={filter.label} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="All">All</SelectItem>
                        {filter.options.map((option) => (
                          <SelectItem key={option} value={option}>
                            {option}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ))}
                  {hasAdvancedFilters && (
                    <Button
                      variant="outline"
                      className="h-9 gap-2"
                      onClick={() => setShowAdvancedFilters((open) => !open)}
                    >
                      <SlidersHorizontal className="h-4 w-4" />
                      More Filters
                      <ChevronDown
                        className={cn("h-4 w-4 transition", showAdvancedFilters && "rotate-180")}
                      />
                    </Button>
                  )}
                </div>
              </div>
              {hasAdvancedFilters && (
                <div
                  className={cn(
                    "overflow-hidden transition-[max-height,opacity] duration-300",
                    showAdvancedFilters ? "max-h-[400px] opacity-100" : "max-h-0 opacity-0",
                  )}
                >
                  <div className="mt-4 rounded-xl border border-border/70 bg-muted/20 p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Advanced Filters
                      </p>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => setContextFilters({})}
                      >
                        Reset
                      </Button>
                    </div>
                    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                      {advancedFiltersForType.map((filter) => (
                        <Select
                          key={filter.key}
                          value={contextFilters[filter.key] ?? "All"}
                          onValueChange={(value) => setContextFilters((prev) => ({ ...prev, [filter.key]: value }))}
                        >
                          <SelectTrigger className="h-9">
                            <SelectValue placeholder={filter.label} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="All">All</SelectItem>
                            {filter.options.map((option) => (
                              <SelectItem key={option} value={option}>
                                {option}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ))}
                      {organizations.length > 1 && (
                        <Select value={orgFilter} onValueChange={setOrgFilter}>
                          <SelectTrigger className="h-9">
                            <SelectValue placeholder="Organization" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="All organizations">All organizations</SelectItem>
                            {organizations.map((org) => (
                              <SelectItem key={org.id} value={org.name}>
                                {org.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <Card className="overflow-hidden border-border/70 bg-card/70 shadow-sm">
              <CardHeader className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 py-4">
                <div>
                  <CardTitle className="text-lg">{activeTypeLabel}</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Showing {filteredRows.length.toLocaleString()} of {activeRows.length.toLocaleString()} assets
                  </p>
                </div>
                <div className="text-xs text-muted-foreground">
                  {isSwitching ? "Updating inventory..." : "Live data snapshot"}
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="max-h-[620px] overflow-auto">
                  <TooltipProvider>
                    <Table className="border-separate border-spacing-y-2">
                      <TableHeader className="sticky top-0 z-10 bg-card/95 backdrop-blur">
                        <TableRow>
                          {activeColumns.map((column) => (
                            <TableHead
                              key={column.key}
                              className={cn(
                                "text-xs font-semibold uppercase tracking-wide text-muted-foreground",
                                column.className,
                              )}
                            >
                              {column.label}
                            </TableHead>
                          ))}
                          <TableHead className="w-16 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Actions
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {isSwitching &&
                          Array.from({ length: 6 }).map((_, index) => (
                            <TableRow key={`skeleton-${index}`} className="group">
                          {activeColumns.map((column, index) => (
                            <TableCell
                              key={column.key}
                              className={cn(
                                "bg-muted/20 px-4 py-4",
                                index === 0 && "rounded-l-2xl",
                                column.className,
                                "group-hover:bg-muted/30",
                              )}
                            >
                              <Skeleton className="h-4 w-full" />
                            </TableCell>
                          ))}
                          <TableCell className="bg-muted/20 px-4 py-4 text-right rounded-r-2xl group-hover:bg-muted/30">
                            <Skeleton className="ml-auto h-8 w-8 rounded-full" />
                          </TableCell>
                        </TableRow>
                      ))}
                        {!isSwitching && filteredRows.length === 0 && (
                          <TableRow>
                            <TableCell colSpan={activeColumns.length + 1} className="py-16 text-center">
                              <div className="flex flex-col items-center gap-3 text-muted-foreground">
                                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/40">
                                  <FileSearch className="h-5 w-5" />
                                </div>
                                <div>
                                  <p className="text-sm font-medium text-foreground">No assets match this view</p>
                                  <p className="text-xs text-muted-foreground">
                                    Adjust filters or switch asset type to continue.
                                  </p>
                                </div>
                              </div>
                            </TableCell>
                          </TableRow>
                        )}
                        {!isSwitching &&
                          filteredRows.map((row) => (
                            <TableRow
                              key={row.id}
                              className="group cursor-pointer transition"
                              onClick={() => setSelectedAsset(row)}
                            >
                              {activeColumns.map((column, index) => (
                                <TableCell
                                  key={column.key}
                                  className={cn(
                                    "bg-muted/20 px-4 py-4 align-top text-sm transition group-hover:bg-muted/40",
                                    index === 0 && "rounded-l-2xl",
                                    column.className,
                                  )}
                                >
                                  {renderCell(row, column.key, activeType)}
                                </TableCell>
                              ))}
                              <TableCell className="bg-muted/20 px-4 py-4 text-right rounded-r-2xl transition group-hover:bg-muted/40">
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <div className="flex justify-end gap-1 opacity-0 transition group-hover:opacity-100">
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-8 w-8"
                                        onClick={(event) => {
                                          event.stopPropagation()
                                          setSelectedAsset(row)
                                        }}
                                      >
                                        <Eye className="h-4 w-4" />
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-8 w-8"
                                        onClick={(event) => event.stopPropagation()}
                                      >
                                        <MoreHorizontal className="h-4 w-4" />
                                      </Button>
                                    </div>
                                  </TooltipTrigger>
                                  <TooltipContent>Actions</TooltipContent>
                                </Tooltip>
                              </TableCell>
                            </TableRow>
                          ))}
                      </TableBody>
                    </Table>
                  </TooltipProvider>
                </div>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>

      {selectedAsset && <AssetDetailDrawer asset={selectedAsset} onClose={() => setSelectedAsset(null)} />}
    </div>
  )
}

function renderCell(row: AssetRow, key: string, activeType: AssetTypeId) {
  if (key === "identity") {
    const meta = assetTypeMeta[activeType]
    const secondary = getSecondaryIdentifier(activeType, row)
    const badges = getInlineBadges(row)
    const Icon = meta.icon
    return (
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-lg border border-border/60 bg-muted/30 text-muted-foreground">
          <Icon className="h-4 w-4" />
        </div>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-foreground">{row.name}</span>
            <Badge variant="outline" className="border-primary/40 bg-primary/10 text-[10px] uppercase text-primary">
              {meta.label}
            </Badge>
          </div>
          {secondary && <p className="text-xs leading-4 text-muted-foreground">{secondary}</p>}
          {badges.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              {badges.map((badge) => (
                <Badge
                  key={badge.label}
                  variant="outline"
                  className={cn(
                    "border px-2 py-0 text-[10px] uppercase",
                    badge.tone === "danger" && "border-rose-500/40 text-rose-300",
                    badge.tone === "warning" && "border-amber-500/40 text-amber-300",
                    badge.tone === "info" && "border-sky-500/40 text-sky-300",
                  )}
                >
                  {badge.label}
                </Badge>
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }
  if (key === "attributes") {
    const groups = getAttributeGroups(activeType, row)
    if (groups.length === 0) return <span className="text-sm text-muted-foreground">-</span>
    return (
      <div className="flex flex-wrap gap-6">
        {groups.map((group, index) => (
          <div
            key={group.title}
            className={cn("min-w-[140px] space-y-1", index > 0 && "border-l border-border/50 pl-4")}
          >
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{group.title}</p>
            <div className="space-y-1">
              {group.items.map((item) => (
                <div key={`${item.label}-${item.value}`} className="text-sm text-foreground/90">
                  <span className="text-xs text-muted-foreground">{item.label}:</span> {item.value}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    )
  }
  if (key === "riskStatus") {
    const normalized = getAssetStatus(row)
    const statusStyles =
      normalized === "Active"
        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
        : normalized === "Monitoring"
          ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
          : normalized === "Dormant"
            ? "border-slate-400/40 bg-slate-400/10 text-slate-300"
            : "border-zinc-500/40 bg-zinc-500/10 text-zinc-300"
    const StatusIcon =
      normalized === "Active"
        ? CheckCircle2
        : normalized === "Monitoring"
          ? Radar
          : normalized === "Dormant"
            ? PauseCircle
            : Ban
    const riskStyles =
      row.risk === "High"
        ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
        : row.risk === "Medium"
          ? "border-amber-400/40 bg-amber-500/10 text-amber-300"
          : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
    const owner = typeof row.ownerTeam === "string" ? row.ownerTeam : row.organization
    return (
      <div className="flex flex-col items-end gap-2 text-right">
        <Badge variant="outline" className={statusStyles}>
          <StatusIcon className="mr-1 h-3 w-3" />
          {normalized}
        </Badge>
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge variant="outline" className={riskStyles}>
              {row.risk}
            </Badge>
          </TooltipTrigger>
          <TooltipContent>Risk severity</TooltipContent>
        </Tooltip>
        <span className="text-xs text-muted-foreground">{owner}</span>
      </div>
    )
  }
  if (key === "lastSeen") {
    return <span className="text-sm text-muted-foreground">{row.lastSeen}</span>
  }
  const value = row[key]
  return <span>{typeof value === "string" ? value : "-"}</span>
}

function AssetDetailDrawer({ asset, onClose }: { asset: AssetRow; onClose: () => void }) {
  return (
    <div className="fixed right-0 top-0 z-50 h-screen w-[520px] border-l border-border bg-card shadow-2xl">
      <div className="flex items-center justify-between border-b border-border bg-card/95 px-5 py-4">
        <div>
          <p className="text-xs uppercase text-muted-foreground">{asset.organization}</p>
          <h2 className="text-xl font-semibold">{asset.name}</h2>
          <p className="text-sm text-muted-foreground">Status: {getAssetStatus(asset)}</p>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="h-[calc(100vh-72px)] overflow-y-auto px-5 py-6">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Metadata</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {asset.detail.metadata.map((item) => (
                <div key={item.label} className="flex items-center justify-between">
                  <span className="text-muted-foreground">{item.label}</span>
                  <span className="font-medium">{item.value}</span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Risk Indicators</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {asset.detail.riskIndicators.map((indicator) => (
                <Badge key={indicator} variant="outline">
                  {indicator}
                </Badge>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Relationships</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              {asset.detail.relationships.map((group) => (
                <div key={group.label}>
                  <p className="text-xs uppercase text-muted-foreground">{group.label}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {group.items.map((item) => (
                      <Badge key={item} variant="outline">
                        {item}
                      </Badge>
                    ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Timeline</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {asset.detail.timeline.map((event) => (
                <div key={event.label} className="flex items-center justify-between">
                  <span className="text-muted-foreground">{event.label}</span>
                  <span className="font-medium">{event.value}</span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Notes & Tags</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="space-y-1">
                {asset.detail.notes.map((note) => (
                  <p key={note} className="text-muted-foreground">
                    {note}
                  </p>
                ))}
              </div>
              <Separator />
              <div className="flex flex-wrap gap-2">
                {asset.detail.tags.map((tag) => (
                  <Badge key={tag} variant="outline">
                    {tag}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
