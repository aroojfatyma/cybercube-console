"use client"

import React, { useMemo, useState, useEffect, useCallback } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { TopHeader } from "@/components/top-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Checkbox } from "@/components/ui/checkbox"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { SearchableFilterSelect } from "@/components/searchable-filter-select"
import { StringMultiSelect } from "@/components/ui/string-multi-select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useOrganizations } from "@/hooks/use-organizations"
import { usePermissions } from "@/hooks/use-permissions"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useAssets } from "@/hooks/use-assets"
import { toast } from "sonner"
import { transformAssets } from "@/lib/asset-transform"
import { formatAssetRequestError, resolveOrganizationOrgId } from "@/lib/asset-utils"
import { apiClient } from "@/lib/api-client"
import {
  countEnrichmentAssets,
  fetchLatestOrganizationEnrichmentAssetsUncached,
  formatEnrichmentCountsSummary,
  pollAssetEnrichmentJob,
} from "@/lib/cs-asset-enrichment"
import { extractArrayData } from "@/lib/api-utils"
import { DeleteConfirmationModal } from "@/components/shared/delete-confirmation-modal"
import { AssetMetricSidebar } from "@/components/cubesight/assets/asset-metric-sidebar"
import {
  DomainsMainPanel,
  DomainsSwitchPanel,
  DomainsViewProvider,
  DomainsViewSkeleton,
} from "@/components/cubesight/assets/domains-view"
import { HostsView, HostsViewSkeleton } from "@/components/cubesight/assets/hosts-view"
import { IpsView, IpsViewSkeleton } from "@/components/cubesight/assets/ips-view"
import { PortsView, PortsViewSkeleton } from "@/components/cubesight/assets/ports-view"
import { CertificatesView, CertificatesViewSkeleton } from "@/components/cubesight/assets/certificates-view"
import { WebsitesView, WebsitesViewSkeleton } from "@/components/cubesight/assets/websites-view"
import { TechnologiesView, TechnologiesViewSkeleton } from "@/components/cubesight/assets/technologies-view"
import { DnsView, DnsViewSkeleton } from "@/components/cubesight/assets/dns-view"
import { BinsView, BinsViewSkeleton } from "@/components/cubesight/assets/bins-view"
import { ExecutivesView, ExecutivesViewSkeleton } from "@/components/cubesight/assets/executives-view"
import { ThirdPartyView, ThirdPartyViewSkeleton } from "@/components/cubesight/assets/third-party-view"
import { SocialView, SocialViewSkeleton } from "@/components/cubesight/assets/social-view"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import type { AssetListRow } from "@/types/assets"
import {
  AlertCircle,
  AlertTriangle,
  Activity,
  Ban,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit,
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
  Scan,
  Sparkles,
  ShieldAlert,
  ShieldCheck,
  Cpu,
  Trash2,
  X,
  Loader2,
} from "lucide-react"

type AssetTypeId =
  | "domains"
  | "hosts"
  | "ips"
  | "portsServices"
  | "certificates"
  | "webAssets"
  | "technologies"
  | "dns"
  | "bins"
  | "executives"
  | "thirdPartyWebsites"
  | "social"

type AssetDetail = {
  metadata: { label: string; value: string }[]
  riskIndicators: string[]
  relationships: { label: string; items: string[] }[]
  timeline: { label: string; value: string }[]
  notes: string[]
  tags: string[]
}

export type AssetRow = {
  id: string
  name: string
  organization: string
  status: string
  risk: "Low" | "Medium" | "High"
  lastSeen: string
  detail: AssetDetail
  [key: string]: string | AssetDetail
}

type TagInventoryItem = {
  id: string | number
  name: string
  platform?: string
  status?: string
  color?: string | null
}

const FALLBACK_TAG_COLORS = [
  "#7c5bc8",
  "#8c70d2",
  "#7d5fa8",
  "#a78bfa",
  "#362766",
  "#6f4ab1",
  "#9b7fd4",
]

type ColumnDef = {
  key: string
  label: string
  className?: string
}

type FilterDef = {
  key: string
  label: string
  options: string[]
  getValues: (row: AssetRow) => string[]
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
  { id: "hosts", label: "Hostnames" },
  { id: "ips", label: "IPs" },
  { id: "portsServices", label: "Open Ports" },
  { id: "certificates", label: "Certificates" },
  { id: "webAssets", label: "Websites" },
  { id: "technologies", label: "Technologies" },
  { id: "dns", label: "DNS" },
  { id: "bins", label: "Card BINs" },
  { id: "executives", label: "Executives" },
  { id: "thirdPartyWebsites", label: "ThirdParty" },
  { id: "social", label: "Social Media" },
]

const ASSET_TYPE_ENDPOINT: Record<AssetTypeId, string> = {
  domains: "/cs-domains",
  hosts: "/cs-hostnames",
  ips: "/cs-ips",
  portsServices: "/cs-open-ports",
  certificates: "/cs-certificates",
  webAssets: "/cs-websites",
  technologies: "/cs-technologies",
  dns: "/cs-dns-records",
  bins: "/cs-card-bins",
  executives: "/cs-executives",
  thirdPartyWebsites: "/cs-website-urls",
  social: "/cs-social-media-profiles",
}

const columnsByType: Record<AssetTypeId, ColumnDef[]> = {
  domains: [
    { key: "identity", label: "Domain Name", className: "w-[280px]" },
    { key: "organization", label: "Organization", className: "w-[200px] min-w-[180px]" },
    { key: "ipAddress", label: "IP Address", className: "w-[140px] min-w-[120px]" },
    { key: "firstSeen", label: "First Seen", className: "w-[120px] min-w-[110px]" },
  ],
  hosts: [
    { key: "identity", label: "Hostname", className: "w-[280px]" },
    { key: "organization", label: "Organization", className: "w-[200px] min-w-[180px]" },
    { key: "domain", label: "Parent Domain", className: "w-[220px] min-w-[180px]" },
  ],
  ips: [
    { key: "identity", label: "IP Address", className: "w-[200px]" },
    { key: "organization", label: "Organization", className: "w-[200px] min-w-[180px]" },
    { key: "resolvedHostnames", label: "Resolved Hostname(s)", className: "w-[240px] min-w-[200px]" },
    { key: "lastSeen", label: "Last Seen", className: "w-[120px] min-w-[110px]" },
  ],
  portsServices: [
    { key: "identity", label: "Service", className: "w-[180px]" },
    { key: "organization", label: "Organization", className: "w-[200px] min-w-[180px]" },
    { key: "asset", label: "Asset (IP / Hostname)", className: "w-[220px] min-w-[180px]" },
    { key: "port", label: "Port", className: "w-[80px] min-w-[80px]" },
    { key: "protocol", label: "Protocol", className: "w-[100px] min-w-[90px]" },
    { key: "state", label: "State", className: "w-[100px] min-w-[90px]" },
    { key: "lastSeen", label: "Last Seen", className: "w-[120px] min-w-[110px]" },
  ],
  certificates: [
    { key: "identity", label: "Certificate", className: "w-[260px]" },
    { key: "organization", label: "Organization", className: "w-[200px] min-w-[180px]" },
    { key: "issuer", label: "Issuer", className: "w-[220px] min-w-[180px]" },
    { key: "validTo", label: "Expires", className: "w-[120px] min-w-[110px]" },
    { key: "status", label: "Status", className: "w-[100px] min-w-[90px]" },
    { key: "lastSeen", label: "Last Seen", className: "w-[120px] min-w-[110px]" },
  ],
  webAssets: [
    { key: "identity", label: "Website", className: "w-[300px]" },
    { key: "organization", label: "Organization", className: "w-[200px] min-w-[180px]" },
    { key: "hasHttps", label: "HTTPS", className: "w-[90px] min-w-[80px]" },
    { key: "status", label: "Status", className: "w-[100px] min-w-[90px]" },
    { key: "lastSeen", label: "Last Seen", className: "w-[120px] min-w-[110px]" },
  ],
  technologies: [
    { key: "identity", label: "Technology", className: "w-[260px]" },
    { key: "organization", label: "Organization", className: "w-[200px] min-w-[180px]" },
    { key: "lastSeen", label: "Last Seen", className: "w-[120px] min-w-[110px]" },
  ],
  dns: [
    { key: "identity", label: "DNS Record", className: "w-[280px]" },
    { key: "organization", label: "Organization", className: "w-[200px] min-w-[180px]" },
    { key: "recordType", label: "Type", className: "w-[100px] min-w-[90px]" },
    { key: "ttl", label: "TTL", className: "w-[90px] min-w-[80px]" },
    { key: "value", label: "Value", className: "w-[240px] min-w-[200px]" },
  ],
  bins: [
    { key: "identity", label: "BIN Number", className: "w-[180px]" },
    { key: "organization", label: "Organization", className: "w-[200px] min-w-[180px]" },
    { key: "brand", label: "Brand", className: "w-[120px] min-w-[100px]" },
    { key: "cardType", label: "Card Type", className: "w-[120px] min-w-[100px]" },
    { key: "level", label: "Level", className: "w-[100px] min-w-[90px]" },
    { key: "country", label: "Country", className: "w-[110px] min-w-[90px]" },
    { key: "issuerBank", label: "Issuer Bank", className: "w-[180px] min-w-[160px]" },
  ],
  executives: [
    { key: "identity", label: "Executive", className: "w-[280px]" },
    { key: "organization", label: "Organization", className: "w-[200px] min-w-[180px]" },
    { key: "position", label: "Position", className: "w-[240px] min-w-[240px]" },
    { key: "currentlyWorking", label: "Currently Working", className: "w-[160px] min-w-[160px]" },
    { key: "socialMediaProfiles", label: "Social Profiles", className: "w-[180px] min-w-[180px]" },
  ],
  thirdPartyWebsites: [
    { key: "identity", label: "Website URL", className: "w-[320px]" },
    { key: "organization", label: "Organization", className: "w-[200px] min-w-[180px]" },
    { key: "domain", label: "Domain", className: "w-[240px] min-w-[240px]" },
    { key: "organizationId", label: "Organization ID", className: "w-[180px] min-w-[180px]" },
    { key: "firstSeen", label: "First Seen", className: "w-[140px] min-w-[140px]" },
    { key: "lastSeen", label: "Last Seen", className: "w-[140px] min-w-[140px]" },
  ],
  social: [
    { key: "identity", label: "Profile URL", className: "w-[320px]" },
    { key: "organization", label: "Organization", className: "w-[200px] min-w-[180px]" },
    { key: "platform", label: "Platform", className: "w-[140px] min-w-[140px]" },
    { key: "firstName", label: "First Name", className: "w-[160px] min-w-[160px]" },
    { key: "lastSeen", label: "Last Seen", className: "w-[140px] min-w-[140px]" },
  ],
}

const normalizeFilterToken = (value: string) => value.trim().toLowerCase()

const normalizeFilterValues = (values: string[]) => {
  const unique = new Map<string, string>()
  for (const raw of values) {
    const cleaned = raw.trim()
    if (!cleaned) continue
    const token = normalizeFilterToken(cleaned)
    if (!unique.has(token)) {
      unique.set(token, cleaned)
    }
  }
  return Array.from(unique.values()).sort((a, b) => a.localeCompare(b))
}

const getFilterValuesFromUnknownList = (list: unknown[]): string[] => {
  return normalizeFilterValues(
    list
      .flatMap((item) => {
        if (typeof item === "string") return [item]
        if (typeof item === "number") return [String(item)]
        if (item && typeof item === "object") {
          const record = item as Record<string, unknown>
          const candidate =
            record.name ??
            record.hostname ??
            record.technology_name ??
            record.product_name ??
            record.port ??
            record.value
          if (typeof candidate === "string" || typeof candidate === "number") {
            return [String(candidate)]
          }
        }
        return []
      })
      .filter(Boolean),
  )
}

// Dynamic filter definitions per asset type (options populated from selected org data)
const getFilterDefinitions = (): Record<AssetTypeId, FilterDef[]> => {
  return {
    domains: [
      {
        key: "registrar",
        label: "Registrar",
        options: [],
        getValues: (row) => (typeof row.registrar === "string" ? normalizeFilterValues([row.registrar]) : []),
      },
    ],
    hosts: [
      {
        key: "domain",
        label: "Domain",
        options: [],
        getValues: (row) => (typeof row.domain === "string" ? normalizeFilterValues([row.domain]) : []),
      },
      {
        key: "hostname",
        label: "Asset (Hostname)",
        options: [],
        getValues: (row) => normalizeFilterValues([row.name]),
      },
      {
        key: "ip",
        label: "IP",
        options: [],
        getValues: (row) => {
          const resolved = typeof row.resolvedIp === "string" ? row.resolvedIp : ""
          const fallback = typeof row.ip === "string" ? row.ip : ""
          return normalizeFilterValues([resolved, fallback].filter(Boolean))
        },
      },
      {
        key: "ports",
        label: "Ports",
        options: [],
        getValues: (row) => {
          const list = Array.isArray((row as any).openPorts) ? (row as any).openPorts : []
          return getFilterValuesFromUnknownList(list)
        },
      },
      {
        key: "technology",
        label: "Technology",
        options: [],
        getValues: (row) => {
          const list = Array.isArray((row as any).technologies) ? (row as any).technologies : []
          return getFilterValuesFromUnknownList(list)
        },
      },
      {
        key: "country",
        label: "Country",
        options: [],
        getValues: (row) => (typeof row.country === "string" ? normalizeFilterValues([row.country]) : []),
      },
    ],
    ips: [
      {
        key: "ip",
        label: "IP Address",
        options: [],
        getValues: (row) => (typeof row.name === "string" ? normalizeFilterValues([row.name]) : []),
      },
      {
        key: "hostname",
        label: "Asset (Hostname)",
        options: [],
        getValues: (row) => {
          const primary = typeof (row as any).hostname === "string" ? (row as any).hostname : ""
          const hostnames = Array.isArray((row as any).hostnames) ? (row as any).hostnames : []
          const list = hostnames.map((host: any) => (typeof host === "string" ? host : host?.hostname || host?.hostname_id || ""))
          return normalizeFilterValues([primary, ...list].filter(Boolean))
        },
      },
      {
        key: "asnOwner",
        label: "ASN Owner",
        options: [],
        getValues: (row) => {
          const asnOrg = typeof (row as any).asnOrg === "string" ? (row as any).asnOrg : ""
          const asnOwner = typeof (row as any).asnOwner === "string" ? (row as any).asnOwner : ""
          return normalizeFilterValues([asnOrg, asnOwner].filter(Boolean))
        },
      },
      {
        key: "country",
        label: "Country",
        options: [],
        getValues: (row) => {
          const country = typeof (row as any).country === "string" ? (row as any).country : ""
          const countryName = typeof (row as any).countryName === "string" ? (row as any).countryName : ""
          return normalizeFilterValues([country, countryName].filter(Boolean))
        },
      },
      {
        key: "cloudProvider",
        label: "Cloud Provider",
        options: [],
        getValues: (row) =>
          typeof (row as any).cloudProvider === "string"
            ? normalizeFilterValues([(row as any).cloudProvider])
            : [],
      },
    ],
    portsServices: [
      {
        key: "service",
        label: "Service",
        options: [],
        getValues: (row) => {
          const serviceName = typeof (row as any).serviceName === "string" ? (row as any).serviceName : ""
          return normalizeFilterValues([row.name, serviceName].filter(Boolean))
        },
      },
      {
        key: "port",
        label: "Port",
        options: [],
        getValues: (row) => (typeof (row as any).port === "string" ? normalizeFilterValues([(row as any).port]) : []),
      },
      {
        key: "hostname",
        label: "Asset (Hostname)",
        options: [],
        getValues: (row) => {
          const host = typeof (row as any).host === "string" ? (row as any).host : ""
          return normalizeFilterValues([host].filter(Boolean))
        },
      },
      {
        key: "ip",
        label: "IP",
        options: [],
        getValues: (row) => {
          const assetIp = typeof (row as any).assetIp === "string" ? (row as any).assetIp : ""
          const ipAddress = typeof (row as any).ipAddress === "string" ? (row as any).ipAddress : ""
          return normalizeFilterValues([assetIp, ipAddress].filter(Boolean))
        },
      },
    ],
    certificates: [
      {
        key: "status",
        label: "Status",
        options: [],
        getValues: (row) => (typeof row.status === "string" ? normalizeFilterValues([row.status]) : []),
      },
      {
        key: "issuer",
        label: "Issuer",
        options: [],
        getValues: (row) => (typeof row.issuer === "string" ? normalizeFilterValues([row.issuer]) : []),
      },
      {
        key: "validationType",
        label: "Validation",
        options: [],
        getValues: (row) => {
          const value = typeof (row as any).validationType === "string" ? (row as any).validationType : ""
          return normalizeFilterValues([value].filter(Boolean))
        },
      },
      {
        key: "selfSigned",
        label: "Self-signed",
        options: [],
        getValues: (row) => {
          const value = (row as any).isSelfSigned
          if (value === true) return ["Yes"]
          if (value === false) return ["No"]
          return []
        },
      },
    ],
    webAssets: [
      { key: "status", label: "Status", options: [], getValues: (row) => (typeof row.status === "string" ? normalizeFilterValues([row.status]) : []) },
      {
        key: "https",
        label: "HTTPS",
        options: [],
        getValues: (row) => {
          const value = typeof (row as any).hasHttps === "string" ? (row as any).hasHttps : ""
          return value ? normalizeFilterValues([value]) : []
        },
      },
      {
        key: "exposure",
        label: "Exposure",
        options: [],
        getValues: (row) => {
          const value = typeof (row as any).exposure === "string" ? (row as any).exposure : ""
          return value ? normalizeFilterValues([value]) : []
        },
      },
      {
        key: "hosting",
        label: "Hosting",
        options: [],
        getValues: (row) => {
          const hosting =
            typeof (row as any).hostingProvider === "string"
              ? (row as any).hostingProvider
              : typeof (row as any).hosting === "string"
                ? (row as any).hosting
                : ""
          return hosting ? normalizeFilterValues([hosting]) : []
        },
      },
      {
        key: "domain",
        label: "Domain",
        options: [],
        getValues: (row) => {
          const domain = typeof (row as any).domain === "string" ? (row as any).domain : ""
          return domain ? normalizeFilterValues([domain]) : []
        },
      },
    ],
    technologies: [
      {
        key: "vendor",
        label: "Vendor",
        options: [],
        getValues: (row) => {
          const value = typeof (row as any).vendor === "string" ? (row as any).vendor : ""
          return value ? normalizeFilterValues([value]) : []
        },
      },
      {
        key: "category",
        label: "Category",
        options: [],
        getValues: (row) => {
          const category = typeof (row as any).category === "string" ? (row as any).category : ""
          const stack = typeof (row as any).stack === "string" ? (row as any).stack : ""
          return normalizeFilterValues([category, stack].filter(Boolean))
        },
      },
      {
        key: "coverage",
        label: "Coverage",
        options: [],
        getValues: (row) => {
          const value = typeof (row as any).coverage === "string" ? (row as any).coverage : ""
          return value ? normalizeFilterValues([value]) : []
        },
      },
      {
        key: "asset",
        label: "Asset",
        options: [],
        getValues: (row) => {
          const assetsIp = typeof (row as any).assetsIp === "string" ? (row as any).assetsIp : ""
          const hostnames = Array.isArray((row as any).hostnames) ? (row as any).hostnames : []
          const hostList = hostnames.map((host: any) => (typeof host === "string" ? host : host?.hostname || host?.hostname_id || ""))
          return normalizeFilterValues([assetsIp, ...hostList].filter(Boolean))
        },
      },
    ],
    dns: [
      {
        key: "asset",
        label: "Asset (Domain / Hostname)",
        options: [],
        getValues: (row) => normalizeFilterValues([row.name]),
      },
      {
        key: "recordType",
        label: "DNS Record Type",
        options: [],
        getValues: (row) => {
          const type = typeof (row as any).type === "string" ? (row as any).type : ""
          const recordType = typeof (row as any).recordType === "string" ? (row as any).recordType : ""
          return normalizeFilterValues([recordType, type].filter(Boolean))
        },
      },
    ],
    bins: [
      {
        key: "brand",
        label: "Brand",
        options: [],
        getValues: (row) => {
          const value = typeof (row as any).brand === "string" ? (row as any).brand : ""
          return value ? normalizeFilterValues([value]) : []
        },
      },
      {
        key: "cardType",
        label: "Card Type",
        options: [],
        getValues: (row) => {
          const value = typeof (row as any).cardType === "string" ? (row as any).cardType : ""
          return value ? normalizeFilterValues([value]) : []
        },
      },
      {
        key: "country",
        label: "Country",
        options: [],
        getValues: (row) => {
          const value = typeof (row as any).country === "string" ? (row as any).country : ""
          return value ? normalizeFilterValues([value]) : []
        },
      },
      {
        key: "exposure",
        label: "Exposure",
        options: [],
        getValues: (row) => {
          const value = typeof (row as any).exposure === "string" ? (row as any).exposure : ""
          return value ? normalizeFilterValues([value]) : []
        },
      },
      {
        key: "issuer",
        label: "Issuer",
        options: [],
        getValues: (row) => {
          const value = typeof (row as any).issuerBank === "string" ? (row as any).issuerBank : ""
          return value ? normalizeFilterValues([value]) : []
        },
      },
    ],
    executives: [
      {
        key: "currentlyWorking",
        label: "Currently Working",
        options: [],
        getValues: (row) => {
          const value = typeof (row as any).currentlyWorking === "string" ? (row as any).currentlyWorking : ""
          return value ? normalizeFilterValues([value]) : []
        },
      },
      {
        key: "position",
        label: "Position",
        options: [],
        getValues: (row) => {
          const position = typeof (row as any).position === "string" ? (row as any).position : ""
          const role = typeof (row as any).role === "string" ? (row as any).role : ""
          return normalizeFilterValues([position, role].filter(Boolean))
        },
      },
    ],
    thirdPartyWebsites: [
      {
        key: "domain",
        label: "Domain",
        options: [],
        getValues: (row) => {
          const value = typeof (row as any).domain === "string" ? (row as any).domain : ""
          return value ? normalizeFilterValues([value]) : []
        },
      },
    ],
    social: [
      {
        key: "platform",
        label: "Platform",
        options: [],
        getValues: (row) => (typeof (row as any).platform === "string" ? normalizeFilterValues([(row as any).platform]) : []),
      },
      {
        key: "verification",
        label: "Verification",
        options: [],
        getValues: (row) => {
          const value = typeof (row as any).verification === "string" ? (row as any).verification : ""
          return value ? normalizeFilterValues([value]) : []
        },
      },
    ],
  }
}

const searchFieldsByType: Record<AssetTypeId, string[]> = {
  domains: ["name", "registrar", "dnsProvider"],
  hosts: ["name", "domain", "ip", "resolvedIp"],
  ips: ["name", "asn", "cloudProvider", "country", "asnOrg"],
  portsServices: ["name", "host", "port"],
  certificates: ["name", "issuer", "expiry", "fingerprintSha256", "validationType", "serialNumber"],
  webAssets: ["name", "hosting", "exposure", "domain", "ipAddress", "hasHttps", "url"],
  technologies: ["name", "coverage", "assetsIp", "vendor", "category", "productVersion", "version", "cpe"],
  dns: ["name", "type", "value", "recordType", "ttl", "priority"],
  bins: ["name", "issuer", "region", "brand", "cardType", "country", "issuerBank", "exposure"],
  executives: ["name", "role", "platform", "position", "currentlyWorking"],
  thirdPartyWebsites: ["name", "provider", "exposure", "domain", "url"],
  social: ["name", "platform", "verification", "firstName", "profileUrl"],
}

const searchPlaceholdersByType: Record<AssetTypeId, string> = {
  domains: "Search domain, registrar, keyword...",
  hosts: "Search hostname, parent domain, IP...",
  ips: "Search IP, ASN, country, keyword...",
  portsServices: "Search service, port, protocol...",
  certificates: "Search certificate, issuer, expiry...",
  webAssets: "Search website, domain, hosting, IP...",
  technologies: "Search technology, vendor, category, CPE...",
  dns: "Search DNS record, type, value, TTL...",
  bins: "Search BIN, issuer, region...",
  executives: "Search executive, role, platform...",
  thirdPartyWebsites: "Search third-party website, provider...",
  social: "Search account, platform, status...",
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
  icon: React.ComponentType<{ className?: string }>
}

const assetTypeMeta: Record<AssetTypeId, AssetTypeMeta> = {
  domains: { label: "Domain", icon: Globe },
  hosts: { label: "Hostname", icon: Server },
  ips: { label: "IP", icon: Activity },
  portsServices: { label: "Open Port", icon: Key },
  certificates: { label: "Certificate", icon: ShieldCheck },
  webAssets: { label: "Website", icon: Monitor },
  technologies: { label: "Technology", icon: Cpu },
  dns: { label: "DNS", icon: Globe },
  bins: { label: "Card BIN", icon: CreditCard },
  executives: { label: "Executive", icon: Users },
  thirdPartyWebsites: { label: "ThirdParty Website", icon: Monitor },
  social: { label: "Social Media", icon: Users },
}

const assetTypeAccentClasses: Record<AssetTypeId, { accentClass: string; accentBgClass: string }> = {
  domains: { accentClass: "text-chart-1", accentBgClass: "border-chart-1/25 bg-chart-1/15" },
  hosts: { accentClass: "text-primary", accentBgClass: "border-primary/25 bg-primary/15" },
  ips: { accentClass: "text-chart-2", accentBgClass: "border-chart-2/25 bg-chart-2/15" },
  portsServices: { accentClass: "text-chart-5", accentBgClass: "border-chart-5/25 bg-chart-5/15" },
  certificates: { accentClass: "text-chart-4", accentBgClass: "border-chart-4/25 bg-chart-4/15" },
  webAssets: { accentClass: "text-chart-2", accentBgClass: "border-chart-2/25 bg-chart-2/15" },
  technologies: { accentClass: "text-chart-5", accentBgClass: "border-chart-5/25 bg-chart-5/15" },
  dns: { accentClass: "text-chart-1", accentBgClass: "border-chart-1/25 bg-chart-1/15" },
  bins: { accentClass: "text-chart-4", accentBgClass: "border-chart-4/25 bg-chart-4/15" },
  executives: { accentClass: "text-chart-2", accentBgClass: "border-chart-2/25 bg-chart-2/15" },
  thirdPartyWebsites: { accentClass: "text-chart-5", accentBgClass: "border-chart-5/25 bg-chart-5/15" },
  social: { accentClass: "text-chart-1", accentBgClass: "border-chart-1/25 bg-chart-1/15" },
}

const ASSET_PANEL_CLASS = "rounded-2xl border border-border/70 bg-card/70 shadow-sm"
const ASSET_FILTER_BUTTON_CLASS =
  "h-9 min-w-[120px] justify-between gap-2 border-border/70 bg-background/80"
const ASSET_SEARCH_CLASS =
  "h-11 border-border/70 bg-background/80 pl-9 focus-visible:ring-primary/40"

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

const formatDate = (dateString: string | null | undefined): string => {
  if (!dateString) return "-"
  try {
    const date = new Date(dateString)
    if (isNaN(date.getTime())) return dateString // Return original if invalid date
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    })
  } catch {
    return dateString
  }
}

const formatAttribute = (label: string, value?: string | AssetDetail) => {
  if (!value || typeof value !== "string") return null
  // Format dates for "Last Seen" and similar date fields
  if (label.toLowerCase().includes("seen") || label.toLowerCase().includes("expiry") || label.toLowerCase().includes("expired")) {
    const formatted = formatDate(value)
    return { label, value: formatted }
  }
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
      return undefined // Registrar and DNS Provider are now in separate columns
    case "hosts":
      return undefined // Domain and Resolved IP are now in separate columns
    case "ips":
      return undefined // ASN, Country, and other fields are now in separate columns
    case "portsServices":
      return undefined // Port, Protocol, State, IP ID, and Last Seen are now in separate columns
    case "certificates":
      return [row.issuer, row.expiry].filter(Boolean).join(" • ")
    case "webAssets":
      return undefined // IP Address, HTTPS, and Status are now in separate columns
    case "technologies":
      return undefined // Vendor, Version, and Category are now in separate columns
    case "dns":
      return undefined // Record Type, TTL, Priority, and Value are now in separate columns
    case "bins":
      return undefined // Brand, Card Type, Level, Country, and Issuer Bank are now in separate columns
    case "executives":
      return undefined // Position, Currently Working, and Social Media Profiles are now in separate columns
    case "thirdPartyWebsites":
      return undefined // Domain, Organization ID, First Seen, and Last Seen are now in separate columns
    case "social":
      return undefined // Platform, First Name, and Last Seen are now in separate columns
    default:
      return undefined
  }
}

const getAttributeGroups = (activeType: AssetTypeId, row: AssetRow): AttributeGroup[] => {
  const groups = [
    activeType === "domains"
      ? buildGroup("Registry", [formatAttribute("DNS", row.dnsProvider)])
      : null,
    activeType === "domains"
      ? buildGroup("Lifecycle", [formatAttribute("TLD", row.tld)])
      : null,
    activeType === "hosts"
      ? buildGroup("Network", [formatAttribute("Domain", row.domain), formatAttribute("IP", row.resolvedIp || (row as any).ip)])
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
    activeType === "portsServices"
      ? buildGroup("Service", [formatAttribute("Port", row.port), formatAttribute("Protocol", row.protocol)])
      : null,
    activeType === "portsServices"
      ? buildGroup("Host", [formatAttribute("Host", row.host), formatAttribute("Tier", row.serviceTier)])
      : null,
    activeType === "technologies"
      ? buildGroup("Assets", [formatAttribute("Assets/IP", row.assetsIp), formatAttribute("Stack", row.stack)])
      : null,
    activeType === "technologies"
      ? buildGroup("Coverage", [formatAttribute("Coverage", row.coverage), formatAttribute("Last Seen", row.lastSeen)])
      : null,
    activeType === "certificates"
      ? buildGroup("Issuer", [formatAttribute("Issuer", row.issuer), formatAttribute("Expiry", row.expiry)])
      : null,
    activeType === "certificates"
      ? buildGroup("State", [formatAttribute("Status", row.status), formatAttribute("Last Seen", row.lastSeen)])
      : null,
    activeType === "webAssets"
      ? buildGroup("Hosting", [formatAttribute("Hosting", row.hosting), formatAttribute("Exposure", row.exposure)])
      : null,
    activeType === "webAssets"
      ? buildGroup("State", [formatAttribute("Status", row.status), formatAttribute("Last Seen", row.lastSeen)])
      : null,
    activeType === "dns"
      ? buildGroup("DNS Record", [formatAttribute("Type", row.type), formatAttribute("Value", row.value)])
      : null,
    activeType === "dns"
      ? buildGroup("TTL", [formatAttribute("TTL", row.ttl), formatAttribute("Last Seen", row.lastSeen)])
      : null,
    activeType === "bins"
      ? buildGroup("Issuer", [formatAttribute("Issuer", row.issuer), formatAttribute("Region", row.region)])
      : null,
    activeType === "bins"
      ? buildGroup("Exposure", [formatAttribute("Exposure", row.exposure), formatAttribute("Last Seen", row.lastSeen)])
      : null,
    activeType === "executives"
      ? buildGroup("Profile", [formatAttribute("Role", row.role), formatAttribute("Platform", row.platform)])
      : null,
    activeType === "executives"
      ? buildGroup("Exposure", [formatAttribute("Asset", row.assetType), formatAttribute("Last Seen", row.lastSeen)])
      : null,
    activeType === "thirdPartyWebsites"
      ? buildGroup("Provider", [formatAttribute("Provider", row.provider), formatAttribute("Exposure", row.exposure)])
      : null,
    activeType === "thirdPartyWebsites"
      ? buildGroup("State", [formatAttribute("Status", row.status), formatAttribute("Last Seen", row.lastSeen)])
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

const validTabIds: AssetTypeId[] = ["domains", "hosts", "ips", "portsServices", "certificates", "webAssets", "technologies", "dns", "bins", "executives", "thirdPartyWebsites", "social"]

export default function AssetsPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { organizations, selectedOrganization, selectedOrganizationId } = useOrganizations()
  const { selectedOrganizations: selectedOrgIds } = useCubeSightUI()
  const [activeType, setActiveType] = useState<AssetTypeId>("domains")
  const [profileUserType, setProfileUserType] = useState<string | null>(null)

  useEffect(() => {
    document.documentElement.classList.add("asset-stable-scroll")
    return () => {
      document.documentElement.classList.remove("asset-stable-scroll")
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    apiClient.get<{ userType?: string }>("/auth/profile").then((res) => {
      if (cancelled || res.error) return
      const userType = (res.data as any)?.userType ?? null
      setProfileUserType(userType)
    })
    return () => { cancelled = true }
  }, [])

  const isClientUser = profileUserType !== null && String(profileUserType).toLowerCase() === "client"
  const isInternalUser = profileUserType !== null && String(profileUserType).toLowerCase() === "internal"
  const { can } = usePermissions()
  const canAddAsset = can("CubeSight", "Assets", "Add asset")
  const canRequestAssetAddition = can("CubeSight", "Assets", "Request asset addition")
  const canRequestAssetRemoval = can("CubeSight", "Assets", "Request asset removal")
  const canEditAsset = can("CubeSight", "Assets", "Edit asset")
  const canRemoveAsset = can("CubeSight", "Assets", "Remove asset")

  // Sync active tab from URL ?tab= on load (e.g. /assets?tab=domains or /assets?tab=hosts)
  useEffect(() => {
    const tab = searchParams.get("tab")
    if (tab && validTabIds.includes(tab as AssetTypeId)) {
      setActiveType(tab as AssetTypeId)
    }
  }, [searchParams])

  const handleSelectAssetType = useCallback(
    (id: AssetTypeId) => {
      setActiveType(id)
      const params = new URLSearchParams(searchParams.toString())
      params.set("tab", id)
      for (const key of Array.from(params.keys())) {
        if (key.startsWith("f_")) params.delete(key)
      }
      const next = params.toString()
      const current = searchParams.toString()
      if (next !== current) {
        router.replace(`/cubesight/assets?${next}`)
      }
    },
    [router, searchParams],
  )

  const [isSwitching, setIsSwitching] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [assetToDelete, setAssetToDelete] = useState<{ id: string; name: string } | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const [requestAdditionOpen, setRequestAdditionOpen] = useState(false)
  const [requestAdditionDomain, setRequestAdditionDomain] = useState("")
  const [requestAdditionOrgId, setRequestAdditionOrgId] = useState("")
  const [requestAdditionSubmitting, setRequestAdditionSubmitting] = useState(false)
  const [isEnrichingAssets, setIsEnrichingAssets] = useState(false)
  const [enrichingDomainName, setEnrichingDomainName] = useState<string | null>(null)
  const [requestAdditionError, setRequestAdditionError] = useState<string | null>(null)

  const [requestRemovalOpen, setRequestRemovalOpen] = useState(false)
  const [assetToRequestRemoval, setAssetToRequestRemoval] = useState<{ id: string; name: string; organizationId?: number } | null>(null)
  const [requestRemovalSubmitting, setRequestRemovalSubmitting] = useState(false)
  const [requestRemovalError, setRequestRemovalError] = useState<string | null>(null)

  // When specific org(s) are selected, pass them so API returns only those orgs' assets.
  // When "All organizations" is selected, pass [] so we do not send organization_id;
  // the backend scopes to the user's assigned orgs for the active subscription.
  const orgIdsForFiltering = useMemo(() => {
    if (selectedOrgIds && selectedOrgIds.length > 0) {
      return [...selectedOrgIds].sort((a, b) => a - b)
    }
    return []
  }, [selectedOrgIds])

  // "Request asset addition" org list: match CubeSight header — all user-assigned subscription orgs when "All" is selected,
  // otherwise only the organizations currently selected via the profile menu switcher (numeric ids).
  const isAllOrgsInHeaderSelected = selectedOrgIds.length === 0 && organizations.length > 0
  const organizationsForRequestAddition = useMemo(() => {
    if (isAllOrgsInHeaderSelected) {
      return organizations
    }
    if (selectedOrgIds.length > 0) {
      return organizations.filter((org) => {
        const n = org.numericId ?? Number(org.id)
        return Number.isFinite(n) && selectedOrgIds.includes(n)
      })
    }
    if (selectedOrganization) {
      return [selectedOrganization]
    }
    return []
  }, [organizations, selectedOrgIds, selectedOrganization, isAllOrgsInHeaderSelected])

  const showRequestAdditionOrgDropdown = organizationsForRequestAddition.length > 1

  // Fetch assets for all types so we can show counts on every tab (based on selected organization)
  const domainsRes = useAssets({ assetType: "domains", enabled: true, orgIds: orgIdsForFiltering })
  const hostsRes = useAssets({ assetType: "hosts", enabled: true, orgIds: orgIdsForFiltering })
  const ipsRes = useAssets({ assetType: "ips", enabled: true, orgIds: orgIdsForFiltering })
  const portsServicesRes = useAssets({ assetType: "portsServices", enabled: true, orgIds: orgIdsForFiltering })
  const certificatesRes = useAssets({ assetType: "certificates", enabled: true, orgIds: orgIdsForFiltering })
  const webAssetsRes = useAssets({ assetType: "webAssets", enabled: true, orgIds: orgIdsForFiltering })
  const technologiesRes = useAssets({ assetType: "technologies", enabled: true, orgIds: orgIdsForFiltering })
  const dnsRes = useAssets({ assetType: "dns", enabled: true, orgIds: orgIdsForFiltering })
  const binsRes = useAssets({ assetType: "bins", enabled: true, orgIds: orgIdsForFiltering })
  const executivesRes = useAssets({ assetType: "executives", enabled: true, orgIds: orgIdsForFiltering })
  const thirdPartyWebsitesRes = useAssets({ assetType: "thirdPartyWebsites", enabled: true, orgIds: orgIdsForFiltering })
  const socialRes = useAssets({ assetType: "social", enabled: true, orgIds: orgIdsForFiltering })

  const assetsResultsByType = useMemo(
    () => ({
      domains: domainsRes,
      hosts: hostsRes,
      ips: ipsRes,
      portsServices: portsServicesRes,
      certificates: certificatesRes,
      webAssets: webAssetsRes,
      technologies: technologiesRes,
      dns: dnsRes,
      bins: binsRes,
      executives: executivesRes,
      thirdPartyWebsites: thirdPartyWebsitesRes,
      social: socialRes,
    }),
    [
      domainsRes,
      hostsRes,
      ipsRes,
      portsServicesRes,
      certificatesRes,
      webAssetsRes,
      technologiesRes,
      dnsRes,
      binsRes,
      executivesRes,
      thirdPartyWebsitesRes,
      socialRes,
    ],
  )

  const activeResult = assetsResultsByType[activeType]
  const apiAssets = activeResult.data
  const apiLoading = activeResult.loading
  const apiError = activeResult.error
  const refetchAssets = activeResult.refetch
  const remove = activeResult.remove

  const itemsPerPage =
    activeType === "hosts" ||
    activeType === "ips" ||
    activeType === "portsServices" ||
    activeType === "certificates" ||
    activeType === "webAssets" ||
    activeType === "technologies" ||
    activeType === "dns" ||
    activeType === "bins" ||
    activeType === "executives" ||
    activeType === "thirdPartyWebsites" ||
    activeType === "social"
      ? 5
      : 100
  const [currentPageData, setCurrentPageData] = useState<any[]>([])
  const [currentPageTotal, setCurrentPageTotal] = useState(0)
  const [pageLoading, setPageLoading] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [allHostsRawData, setAllHostsRawData] = useState<any[]>([])
  const [allHostsLoading, setAllHostsLoading] = useState(false)
  const [allIpsRawData, setAllIpsRawData] = useState<any[]>([])
  const [allIpsLoading, setAllIpsLoading] = useState(false)
  const [allPortsRawData, setAllPortsRawData] = useState<any[]>([])
  const [allPortsLoading, setAllPortsLoading] = useState(false)
  const [allCertsRawData, setAllCertsRawData] = useState<any[]>([])
  const [allCertsLoading, setAllCertsLoading] = useState(false)
  const [allWebsitesRawData, setAllWebsitesRawData] = useState<any[]>([])
  const [allWebsitesLoading, setAllWebsitesLoading] = useState(false)
  const [allTechnologiesRawData, setAllTechnologiesRawData] = useState<any[]>([])
  const [allTechnologiesLoading, setAllTechnologiesLoading] = useState(false)
  const [allDnsRawData, setAllDnsRawData] = useState<any[]>([])
  const [allDnsLoading, setAllDnsLoading] = useState(false)
  const [allBinsRawData, setAllBinsRawData] = useState<any[]>([])
  const [allBinsLoading, setAllBinsLoading] = useState(false)
  const [allExecutivesRawData, setAllExecutivesRawData] = useState<any[]>([])
  const [allExecutivesLoading, setAllExecutivesLoading] = useState(false)
  const [allThirdPartyRawData, setAllThirdPartyRawData] = useState<any[]>([])
  const [allThirdPartyLoading, setAllThirdPartyLoading] = useState(false)
  const [allSocialRawData, setAllSocialRawData] = useState<any[]>([])
  const [allSocialLoading, setAllSocialLoading] = useState(false)

  // Pass organization_id only when specific orgs are selected. Empty = omit; backend scopes
  // to the user's assigned orgs for the active subscription.
  const orgIdForApi =
    orgIdsForFiltering && orgIdsForFiltering.length > 0 ? orgIdsForFiltering.map(String).join(",") : undefined
  const isMultiOrg = Boolean(orgIdsForFiltering && orgIdsForFiltering.length > 1)

  useEffect(() => {
    setCurrentPage(1)
  }, [activeType, orgIdsForFiltering])

  // Always fetch the current page from API (page 1 → request page 1, page 2 → request page 2, etc.)
  // so that changing page triggers a real request and avoids cache showing wrong data.
  // Hostnames/IPs tabs load the full inventory separately for client-side filter + pagination.
  useEffect(() => {
    if (
      activeType === "hosts" ||
      activeType === "ips" ||
      activeType === "portsServices" ||
      activeType === "certificates" ||
      activeType === "webAssets" ||
      activeType === "technologies" ||
      activeType === "dns" ||
      activeType === "bins" ||
      activeType === "executives" ||
      activeType === "thirdPartyWebsites" ||
      activeType === "social"
    ) {
      setPageLoading(false)
      return
    }

    let cancelled = false
    setPageLoading(true)
    const endpoint = ASSET_TYPE_ENDPOINT[activeType]

    apiClient
      .getAssetListPaginated(endpoint, orgIdForApi, currentPage, itemsPerPage)
      .then((res) => {
        if (cancelled) return
        const data = res.data && typeof res.data === "object" && "data" in res.data ? (res.data as { data: any[] }).data : []
        const list = Array.isArray(data) ? data : []
        const total = res.data && typeof res.data === "object" && "total" in res.data ? (res.data as { total: number }).total : list.length
        setCurrentPageData(list)
        setCurrentPageTotal(typeof total === "number" ? total : list.length)
      })
      .catch(() => {
        if (!cancelled) {
          setCurrentPageData([])
          setCurrentPageTotal(0)
        }
      })
      .finally(() => {
        if (!cancelled) setPageLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [activeType, orgIdForApi, itemsPerPage, currentPage])

  const loadAllInventoryForType = useCallback(
    async (
      type:
        | "hosts"
        | "ips"
        | "portsServices"
        | "certificates"
        | "webAssets"
        | "technologies"
        | "dns"
        | "bins"
        | "executives"
        | "thirdPartyWebsites"
        | "social",
    ) => {
      const limit = 100
      let page = 1
      let allData: any[] = []
      let total = 0

      while (true) {
        const res = await apiClient.getAssetListPaginated(ASSET_TYPE_ENDPOINT[type], orgIdForApi, page, limit)
        if (res.error) {
          throw new Error(res.error)
        }
        const list = Array.isArray(res.data?.data) ? res.data.data : []
        total = typeof res.data?.total === "number" ? res.data.total : list.length
        allData = allData.concat(list)
        if (allData.length >= total || list.length === 0) break
        page += 1
      }

      return allData
    },
    [orgIdForApi],
  )

  const loadAllHostsInventory = useCallback(() => loadAllInventoryForType("hosts"), [loadAllInventoryForType])
  const loadAllIpsInventory = useCallback(() => loadAllInventoryForType("ips"), [loadAllInventoryForType])
  const loadAllPortsInventory = useCallback(
    () => loadAllInventoryForType("portsServices"),
    [loadAllInventoryForType],
  )
  const loadAllCertsInventory = useCallback(
    () => loadAllInventoryForType("certificates"),
    [loadAllInventoryForType],
  )
  const loadAllWebsitesInventory = useCallback(
    () => loadAllInventoryForType("webAssets"),
    [loadAllInventoryForType],
  )
  const loadAllTechnologiesInventory = useCallback(
    () => loadAllInventoryForType("technologies"),
    [loadAllInventoryForType],
  )
  const loadAllDnsInventory = useCallback(
    () => loadAllInventoryForType("dns"),
    [loadAllInventoryForType],
  )
  const loadAllBinsInventory = useCallback(
    () => loadAllInventoryForType("bins"),
    [loadAllInventoryForType],
  )
  const loadAllExecutivesInventory = useCallback(
    () => loadAllInventoryForType("executives"),
    [loadAllInventoryForType],
  )
  const loadAllThirdPartyInventory = useCallback(
    () => loadAllInventoryForType("thirdPartyWebsites"),
    [loadAllInventoryForType],
  )
  const loadAllSocialInventory = useCallback(
    () => loadAllInventoryForType("social"),
    [loadAllInventoryForType],
  )

  useEffect(() => {
    if (activeType !== "hosts") return

    let cancelled = false
    setAllHostsLoading(true)

    loadAllHostsInventory()
      .then((allData) => {
        if (!cancelled) setAllHostsRawData(allData)
      })
      .catch(() => {
        if (!cancelled) setAllHostsRawData([])
      })
      .finally(() => {
        if (!cancelled) setAllHostsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [activeType, loadAllHostsInventory])

  useEffect(() => {
    if (activeType !== "ips") return

    let cancelled = false
    setAllIpsLoading(true)

    loadAllIpsInventory()
      .then((allData) => {
        if (!cancelled) setAllIpsRawData(allData)
      })
      .catch(() => {
        if (!cancelled) setAllIpsRawData([])
      })
      .finally(() => {
        if (!cancelled) setAllIpsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [activeType, loadAllIpsInventory])

  useEffect(() => {
    if (activeType !== "portsServices") return

    let cancelled = false
    setAllPortsLoading(true)

    loadAllPortsInventory()
      .then((allData) => {
        if (!cancelled) setAllPortsRawData(allData)
      })
      .catch(() => {
        if (!cancelled) setAllPortsRawData([])
      })
      .finally(() => {
        if (!cancelled) setAllPortsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [activeType, loadAllPortsInventory])

  useEffect(() => {
    if (activeType !== "certificates") return

    let cancelled = false
    setAllCertsLoading(true)

    loadAllCertsInventory()
      .then((allData) => {
        if (!cancelled) setAllCertsRawData(allData)
      })
      .catch(() => {
        if (!cancelled) setAllCertsRawData([])
      })
      .finally(() => {
        if (!cancelled) setAllCertsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [activeType, loadAllCertsInventory])

  useEffect(() => {
    if (activeType !== "webAssets") return

    let cancelled = false
    setAllWebsitesLoading(true)

    loadAllWebsitesInventory()
      .then((allData) => {
        if (!cancelled) setAllWebsitesRawData(allData)
      })
      .catch(() => {
        if (!cancelled) setAllWebsitesRawData([])
      })
      .finally(() => {
        if (!cancelled) setAllWebsitesLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [activeType, loadAllWebsitesInventory])

  useEffect(() => {
    if (activeType !== "technologies") return

    let cancelled = false
    setAllTechnologiesLoading(true)

    loadAllTechnologiesInventory()
      .then((allData) => {
        if (!cancelled) setAllTechnologiesRawData(allData)
      })
      .catch(() => {
        if (!cancelled) setAllTechnologiesRawData([])
      })
      .finally(() => {
        if (!cancelled) setAllTechnologiesLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [activeType, loadAllTechnologiesInventory])

  useEffect(() => {
    if (activeType !== "dns") return

    let cancelled = false
    setAllDnsLoading(true)

    loadAllDnsInventory()
      .then((allData) => {
        if (!cancelled) setAllDnsRawData(allData)
      })
      .catch(() => {
        if (!cancelled) setAllDnsRawData([])
      })
      .finally(() => {
        if (!cancelled) setAllDnsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [activeType, loadAllDnsInventory])

  useEffect(() => {
    if (activeType !== "bins") return
    let cancelled = false
    setAllBinsLoading(true)
    loadAllBinsInventory()
      .then((allData) => { if (!cancelled) setAllBinsRawData(allData) })
      .catch(() => { if (!cancelled) setAllBinsRawData([]) })
      .finally(() => { if (!cancelled) setAllBinsLoading(false) })
    return () => { cancelled = true }
  }, [activeType, loadAllBinsInventory])

  useEffect(() => {
    if (activeType !== "executives") return
    let cancelled = false
    setAllExecutivesLoading(true)
    loadAllExecutivesInventory()
      .then((allData) => { if (!cancelled) setAllExecutivesRawData(allData) })
      .catch(() => { if (!cancelled) setAllExecutivesRawData([]) })
      .finally(() => { if (!cancelled) setAllExecutivesLoading(false) })
    return () => { cancelled = true }
  }, [activeType, loadAllExecutivesInventory])

  useEffect(() => {
    if (activeType !== "thirdPartyWebsites") return
    let cancelled = false
    setAllThirdPartyLoading(true)
    loadAllThirdPartyInventory()
      .then((allData) => { if (!cancelled) setAllThirdPartyRawData(allData) })
      .catch(() => { if (!cancelled) setAllThirdPartyRawData([]) })
      .finally(() => { if (!cancelled) setAllThirdPartyLoading(false) })
    return () => { cancelled = true }
  }, [activeType, loadAllThirdPartyInventory])

  useEffect(() => {
    if (activeType !== "social") return
    let cancelled = false
    setAllSocialLoading(true)
    loadAllSocialInventory()
      .then((allData) => { if (!cancelled) setAllSocialRawData(allData) })
      .catch(() => { if (!cancelled) setAllSocialRawData([]) })
      .finally(() => { if (!cancelled) setAllSocialLoading(false) })
    return () => { cancelled = true }
  }, [activeType, loadAllSocialInventory])

  const refreshCurrentAssetPage = useCallback(async (cacheBust: boolean = false) => {
    const endpoint = ASSET_TYPE_ENDPOINT[activeType]
    const params = new URLSearchParams()
    if (orgIdForApi) {
      const ids = orgIdForApi
        .split(",")
        .map((value) => value.trim())
        .filter((value) => /^\d+$/.test(value))
      if (ids.length === 1) {
        params.append("organization_id", ids[0])
      } else if (ids.length > 1) {
        params.append("organization_ids", ids.join(","))
      }
    }
    params.append("page", String(currentPage))
    params.append("limit", String(itemsPerPage))
    if (cacheBust) {
      params.append("_ts", String(Date.now()))
    }
    const query = params.toString()
    const res = await apiClient.get<{
      data?: any[]
      total?: number
    } | any[]>(`${endpoint}${query ? `?${query}` : ""}`, undefined, true)
    const rawData = res.data && typeof res.data === "object" && "data" in res.data
      ? (res.data as { data?: any[] }).data
      : res.data
    const list = Array.isArray(rawData) ? rawData : []
    const total = res.data && typeof res.data === "object" && "total" in res.data
      ? (res.data as { total?: number }).total
      : list.length
    setCurrentPageData(list)
    setCurrentPageTotal(typeof total === "number" ? total : list.length)
  }, [activeType, currentPage, itemsPerPage, orgIdForApi])

  const countsByType = useMemo<Record<AssetTypeId, number>>(
    () => ({
      domains: domainsRes.total ?? (Array.isArray(domainsRes.data) ? domainsRes.data.length : 0),
      hosts: hostsRes.total ?? (Array.isArray(hostsRes.data) ? hostsRes.data.length : 0),
      ips: ipsRes.total ?? (Array.isArray(ipsRes.data) ? ipsRes.data.length : 0),
      portsServices: portsServicesRes.total ?? (Array.isArray(portsServicesRes.data) ? portsServicesRes.data.length : 0),
      certificates: certificatesRes.total ?? (Array.isArray(certificatesRes.data) ? certificatesRes.data.length : 0),
      webAssets: webAssetsRes.total ?? (Array.isArray(webAssetsRes.data) ? webAssetsRes.data.length : 0),
      technologies: technologiesRes.total ?? (Array.isArray(technologiesRes.data) ? technologiesRes.data.length : 0),
      dns: dnsRes.total ?? (Array.isArray(dnsRes.data) ? dnsRes.data.length : 0),
      bins: binsRes.total ?? (Array.isArray(binsRes.data) ? binsRes.data.length : 0),
      executives: executivesRes.total ?? (Array.isArray(executivesRes.data) ? executivesRes.data.length : 0),
      thirdPartyWebsites: thirdPartyWebsitesRes.total ?? (Array.isArray(thirdPartyWebsitesRes.data) ? thirdPartyWebsitesRes.data.length : 0),
      social: socialRes.total ?? (Array.isArray(socialRes.data) ? socialRes.data.length : 0),
    }),
    [
      domainsRes.data,
      domainsRes.total,
      hostsRes.data,
      hostsRes.total,
      ipsRes.data,
      ipsRes.total,
      portsServicesRes.data,
      portsServicesRes.total,
      certificatesRes.data,
      certificatesRes.total,
      webAssetsRes.data,
      webAssetsRes.total,
      technologiesRes.data,
      technologiesRes.total,
      dnsRes.data,
      dnsRes.total,
      binsRes.data,
      binsRes.total,
      executivesRes.data,
      executivesRes.total,
      thirdPartyWebsitesRes.data,
      thirdPartyWebsitesRes.total,
      socialRes.data,
      socialRes.total,
    ],
  )

  const loadingByType = useMemo<Record<AssetTypeId, boolean>>(
    () => ({
      domains: domainsRes.loading,
      hosts: hostsRes.loading,
      ips: ipsRes.loading,
      portsServices: portsServicesRes.loading,
      certificates: certificatesRes.loading,
      webAssets: webAssetsRes.loading,
      technologies: technologiesRes.loading,
      dns: dnsRes.loading,
      bins: binsRes.loading,
      executives: executivesRes.loading,
      thirdPartyWebsites: thirdPartyWebsitesRes.loading,
      social: socialRes.loading,
    }),
    [
      domainsRes.loading,
      hostsRes.loading,
      ipsRes.loading,
      portsServicesRes.loading,
      certificatesRes.loading,
      webAssetsRes.loading,
      technologiesRes.loading,
      dnsRes.loading,
      binsRes.loading,
      executivesRes.loading,
      thirdPartyWebsitesRes.loading,
      socialRes.loading,
    ],
  )

  const handleDeleteClick = useCallback((assetId: string, assetName: string) => {
    setAssetToDelete({ id: assetId, name: assetName })
    setDeleteModalOpen(true)
    setDeleteError(null)
  }, [])

  const handleDeleteConfirm = async () => {
    if (!assetToDelete) return

    setIsDeleting(true)
    setDeleteError(null)
    
    try {
      const success = await remove(parseInt(assetToDelete.id))
      if (success) {
        toast.success("Asset deleted successfully")
        setDeleteModalOpen(false)
        setAssetToDelete(null)
        refetchAssets()
        if (activeType === "hosts") {
          loadAllHostsInventory()
            .then((allData) => setAllHostsRawData(allData))
            .catch(() => setAllHostsRawData([]))
        }
        if (activeType === "ips") {
          loadAllIpsInventory()
            .then((allData) => setAllIpsRawData(allData))
            .catch(() => setAllIpsRawData([]))
        }
        if (activeType === "portsServices") {
          loadAllPortsInventory()
            .then((allData) => setAllPortsRawData(allData))
            .catch(() => setAllPortsRawData([]))
        }
        if (activeType === "certificates") {
          loadAllCertsInventory()
            .then((allData) => setAllCertsRawData(allData))
            .catch(() => setAllCertsRawData([]))
        }
        if (activeType === "webAssets") {
          loadAllWebsitesInventory()
            .then((allData) => setAllWebsitesRawData(allData))
            .catch(() => setAllWebsitesRawData([]))
        }
        if (activeType === "technologies") {
          loadAllTechnologiesInventory()
            .then((allData) => setAllTechnologiesRawData(allData))
            .catch(() => setAllTechnologiesRawData([]))
        }
        if (activeType === "dns") {
          loadAllDnsInventory()
            .then((allData) => setAllDnsRawData(allData))
            .catch(() => setAllDnsRawData([]))
        }
        if (activeType === "bins") {
          loadAllBinsInventory()
            .then((allData) => setAllBinsRawData(allData))
            .catch(() => setAllBinsRawData([]))
        }
        if (activeType === "executives") {
          loadAllExecutivesInventory()
            .then((allData) => setAllExecutivesRawData(allData))
            .catch(() => setAllExecutivesRawData([]))
        }
        if (activeType === "thirdPartyWebsites") {
          loadAllThirdPartyInventory()
            .then((allData) => setAllThirdPartyRawData(allData))
            .catch(() => setAllThirdPartyRawData([]))
        }
        if (activeType === "social") {
          loadAllSocialInventory()
            .then((allData) => setAllSocialRawData(allData))
            .catch(() => setAllSocialRawData([]))
        }
      } else {
        setDeleteError("Failed to delete asset")
      }
    } catch (error: any) {
      setDeleteError(error.message || "Failed to delete asset")
    } finally {
      setIsDeleting(false)
    }
  }

  const handleDeleteCancel = useCallback(() => {
    setDeleteModalOpen(false)
    setAssetToDelete(null)
    setDeleteError(null)
  }, [])

  const resolveEnrichmentOrganizationId = useCallback((): string | number | null => {
    if (orgIdsForFiltering && orgIdsForFiltering.length === 1) {
      return orgIdsForFiltering[0]
    }
    if (selectedOrganization?.id != null) return selectedOrganization.id
    if (selectedOrganizationId != null) return selectedOrganizationId
    if (orgIdsForFiltering && orgIdsForFiltering.length > 0) {
      return orgIdsForFiltering[0]
    }
    return null
  }, [orgIdsForFiltering, selectedOrganization, selectedOrganizationId])

  const refreshInventoryAfterEnrichment = useCallback(async () => {
    await Promise.allSettled([
      refetchAssets(),
      refreshCurrentAssetPage(true),
      domainsRes.refetch(),
      hostsRes.refetch(),
      ipsRes.refetch(),
      portsServicesRes.refetch(),
      certificatesRes.refetch(),
      webAssetsRes.refetch(),
      technologiesRes.refetch(),
      dnsRes.refetch(),
      socialRes.refetch(),
    ])
  }, [
    refetchAssets,
    refreshCurrentAssetPage,
    domainsRes,
    hostsRes,
    ipsRes,
    portsServicesRes,
    certificatesRes,
    webAssetsRes,
    technologiesRes,
    dnsRes,
    socialRes,
  ])

  const handleEnrichOrganizationAssets = useCallback(async () => {
    const organizationId = resolveEnrichmentOrganizationId()
    if (organizationId == null) {
      toast.error("Select an organization before running asset enrichment.")
      return
    }
    if (orgIdsForFiltering && orgIdsForFiltering.length > 1) {
      toast.info(
        `Multiple organizations are selected. Enriching organization ${organizationId} only.`,
      )
    }

    setIsEnrichingAssets(true)
    try {
      const orgScanResponse = await apiClient.enrichOrganizationAssets(organizationId)
      if (orgScanResponse.error) {
        toast.error(
          orgScanResponse.error ||
            orgScanResponse.message ||
            "Failed to start asset enrichment",
        )
        return
      }

      const jobId =
        orgScanResponse.data?.jobId ||
        (orgScanResponse.data as { job_id?: string } | undefined)?.job_id ||
        null
      toast.success(
        orgScanResponse.data?.message ||
          orgScanResponse.message ||
          (jobId
            ? `Asset enrichment started. Job ID: ${jobId}`
            : "Asset enrichment started."),
      )
      if (!jobId) return

      const { status, data, timedOut } = await pollAssetEnrichmentJob(jobId, {
        onStatus: (normalizedStatus) => {
          if (normalizedStatus === "running") {
            toast.info("Asset enrichment is running...")
          }
        },
      })

      if (status === "completed" || status === "success") {
        let counts = countEnrichmentAssets(data)
        try {
          const latest = await fetchLatestOrganizationEnrichmentAssetsUncached(organizationId)
          counts = countEnrichmentAssets(latest)
        } catch {
          // fall back to job payload counts
        }
        await refreshInventoryAfterEnrichment()
        toast.success(`Asset enrichment completed. ${formatEnrichmentCountsSummary(counts)}.`)
      } else if (status === "failed" || status === "error") {
        toast.error(data?.job?.error || data?.message || "Asset enrichment failed")
      } else if (timedOut) {
        toast.warning(
          `Asset enrichment job ${jobId} is still running after 10 minutes. Refresh assets later.`,
        )
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to start asset enrichment")
    } finally {
      setIsEnrichingAssets(false)
    }
  }, [
    resolveEnrichmentOrganizationId,
    orgIdsForFiltering,
    refreshInventoryAfterEnrichment,
  ])

  const handleEnrichDomain = useCallback(
    async (domainName: string, rowOrganizationId?: number) => {
      const domain = domainName.trim()
      if (!domain) return

      const organizationId =
        rowOrganizationId ??
        resolveEnrichmentOrganizationId()

      setEnrichingDomainName(domain)
      setIsEnrichingAssets(true)
      try {
        const orgIdString =
          organizationId != null ? String(organizationId) : undefined
        const scanResponse = await apiClient.enrichDomainAssets(domain, orgIdString)
        if (scanResponse.error) {
          toast.error(scanResponse.error || "Failed to start domain enrichment")
          return
        }

        const jobId = scanResponse.data?.jobId
        toast.info(
          scanResponse.data?.message ||
            `Asset enrichment for "${domain}" has started.`,
        )
        if (!jobId) return

        const { status, data, timedOut } = await pollAssetEnrichmentJob(jobId, {
          onStatus: (normalizedStatus) => {
            if (normalizedStatus === "running") {
              toast.info(`Asset enrichment for "${domain}" is running...`)
            }
          },
        })

        if (status === "completed" || status === "success") {
          await refreshInventoryAfterEnrichment()
          toast.success(`Asset enrichment for "${domain}" completed successfully.`)
        } else if (status === "failed" || status === "error") {
          toast.error(
            data?.job?.error || data?.message || `Enrichment failed for ${domain}`,
          )
        } else if (timedOut) {
          toast.warning(
            `Enrichment for ${domain} is still pending after 10 minutes.`,
          )
        }
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : `Failed to enrich ${domain}`)
      } finally {
        setEnrichingDomainName(null)
        setIsEnrichingAssets(false)
      }
    },
    [resolveEnrichmentOrganizationId, refreshInventoryAfterEnrichment],
  )

  const orgIdForRequest = selectedOrgIds && selectedOrgIds.length > 0 ? selectedOrgIds[0] : undefined
  const handleRequestAdditionOpen = useCallback(() => {
    setRequestAdditionDomain("")
    const first = organizationsForRequestAddition[0]
    setRequestAdditionOrgId(first ? String(first.id) : "")
    setRequestAdditionError(null)
    setRequestAdditionOpen(true)
  }, [organizationsForRequestAddition])
  const handleRequestAdditionSubmit = useCallback(async () => {
    const domain = requestAdditionDomain.trim()
    const org_id =
      resolveOrganizationOrgId(organizations, { orgId: requestAdditionOrgId }) ??
      resolveOrganizationOrgId(organizations, {
        orgId: organizationsForRequestAddition.length === 1 ? organizationsForRequestAddition[0].id : undefined,
      }) ??
      resolveOrganizationOrgId(organizations, { orgId: selectedOrganization?.id }) ??
      resolveOrganizationOrgId(organizations, { orgId: selectedOrganizationId })
    if (!domain) {
      setRequestAdditionError("Domain name is required")
      return
    }
    if (!org_id) {
      setRequestAdditionError("Please select an organization before submitting this request.")
      return
    }
    setRequestAdditionSubmitting(true)
    setRequestAdditionError(null)
    try {
      const res = await apiClient.createAssetRequest({
        type: "add",
        assetType: "domains",
        payload: { domain_name: domain, org_id },
        org_id,
      })
      if (res.error) {
        setRequestAdditionError(formatAssetRequestError(res.error))
        return
      }
      toast.success("Request submitted", { description: "Asset addition request is under review." })
      setRequestAdditionOpen(false)
      refetchAssets()
    } catch (e: any) {
      setRequestAdditionError(formatAssetRequestError(e?.message || "Failed to submit request"))
    } finally {
      setRequestAdditionSubmitting(false)
    }
  }, [
    requestAdditionDomain,
    requestAdditionOrgId,
    organizations,
    organizationsForRequestAddition,
    selectedOrganization,
    selectedOrganizationId,
    refetchAssets,
  ])

  const handleRequestRemovalClick = useCallback((assetId: string, assetName: string, rowOrganizationId?: number) => {
    setAssetToRequestRemoval({ id: assetId, name: assetName, organizationId: rowOrganizationId })
    setRequestRemovalError(null)
    setRequestRemovalOpen(true)
  }, [])
  const handleRequestRemovalConfirm = useCallback(async () => {
    if (!assetToRequestRemoval) return
    const org_id =
      resolveOrganizationOrgId(organizations, { numericId: assetToRequestRemoval.organizationId }) ??
      resolveOrganizationOrgId(organizations, { numericId: orgIdForRequest }) ??
      resolveOrganizationOrgId(organizations, { orgId: selectedOrganization?.id }) ??
      resolveOrganizationOrgId(organizations, { orgId: selectedOrganizationId })
    if (!org_id) {
      setRequestRemovalError("Please select an organization before submitting this request.")
      return
    }
    setRequestRemovalSubmitting(true)
    setRequestRemovalError(null)
    try {
      const res = await apiClient.createAssetRequest({
        type: "remove",
        assetType: activeType,
        assetId: parseInt(assetToRequestRemoval.id, 10),
        org_id,
      })
      if (res.error) {
        setRequestRemovalError(formatAssetRequestError(res.error))
        return
      }
      toast.success("Request submitted", { description: "Asset removal request requires approval." })
      setRequestRemovalOpen(false)
      setAssetToRequestRemoval(null)
      refetchAssets()
    } catch (e: any) {
      setRequestRemovalError(formatAssetRequestError(e?.message || "Failed to submit request"))
    } finally {
      setRequestRemovalSubmitting(false)
    }
  }, [
    assetToRequestRemoval,
    activeType,
    orgIdForRequest,
    organizations,
    selectedOrganization,
    selectedOrganizationId,
    refetchAssets,
  ])

  const handleCloseDrawer = useCallback(() => {
    setSelectedAsset(null)
  }, [])
  
  // Table data: always use current page from API (per-page fetch) so page 2 requests page 2, etc.
  const rawDataForTable = Array.isArray(currentPageData) ? currentPageData : []
  // Transform assets to UI format; for hosts, merge IP data (ASN, country, etc.)
  const transformedApiAssets = useMemo(() => {
    const assetsArray = Array.isArray(rawDataForTable) ? rawDataForTable : []
    if (assetsArray.length === 0) {
      return []
    }
    const orgName = selectedOrganization?.name || organizations[0]?.name || "Unknown"
    try {
      let transformed = transformAssets(assetsArray, activeType, orgName) as AssetRow[]
      if (activeType === "hosts" && transformed.length > 0) {
        const ipList = Array.isArray(ipsRes?.data) ? ipsRes.data : []
        transformed = transformed.map((row) => {
          const matchingIps = ipList.filter((ip: any) => ip.hostname_id === row.name)
          const ip = matchingIps.find((i: any) => i.ip_address === (row as any).resolvedIp) || matchingIps[0]
          if (!ip) return row
          const asnName = ip.completeWhoIsResponse?.network?.asn?.asn_name ?? ""
          return {
            ...row,
            asn: ip.asn_number?.toString() || ip.asn || (row as any).asn,
            asnOwner: ip.asn_org || (row as any).asnOwner,
            asnOrg: ip.asn_org || (row as any).asnOrg,
            asnName: asnName || (row as any).asnName,
            country: ip.country || (row as any).country,
            region: ip.region || (row as any).region,
            cloudProvider: ip.cloud_provider || (row as any).cloudProvider,
            hostingInfo: ip.cloud_provider || ip.isp_name || (row as any).hostingInfo,
            isp: ip.isp_name || (row as any).isp,
            ispName: ip.isp_name || (row as any).ispName,
            ptrRecord: ip.ptr_record != null ? String(ip.ptr_record) : (row as any).ptrRecord,
          }
        })
      }
      if (activeType === "portsServices" && transformed.length > 0) {
        const ipList = Array.isArray(ipsRes?.data) ? ipsRes.data : []
        transformed = transformed.map((row) => {
          const ipId = (row as any).ipId != null ? String((row as any).ipId) : ""
          if (!ipId) return row
          const ipIdNum = parseInt(ipId, 10)
          if (Number.isNaN(ipIdNum)) return row
          const ip = ipList.find((i: any) => i.id === ipIdNum || i.id === ipId)
          if (!ip) return row
          const hostnameId = ip.hostname_id ?? ""
          const ipAddress = ip.ip_address ?? ""
          return {
            ...row,
            host: hostnameId || (row as any).host,
            asset: hostnameId || (row as any).asset,
            assetIp: ipAddress || (row as any).assetIp,
          }
        })
      }
      return transformed || []
    } catch (error) {
      return []
    }
  }, [rawDataForTable, activeType, selectedOrganization, organizations, ipsRes?.data])

  // Initialize all asset types as empty arrays, only populate with API data
  const assetsByType: Record<AssetTypeId, AssetRow[]> = useMemo(
    () => {
      const base: Record<AssetTypeId, AssetRow[]> = {
        domains: [],
        hosts: [],
        ips: [],
        portsServices: [],
        certificates: [],
        webAssets: [],
        technologies: [],
        dns: [],
        bins: [],
        executives: [],
        thirdPartyWebsites: [],
        social: [],
      }
      
      // Only use API data - no fallback to mock data
      if (transformedApiAssets.length > 0) {
        base[activeType] = transformedApiAssets
      }
      
      return base
    },
    [transformedApiAssets, activeType],
  )
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("All")
  const [riskFilter, setRiskFilter] = useState("All")
  const [tagFilter, setTagFilter] = useState("all")
  const [contextFilters, setContextFilters] = useState<Record<string, string[]>>({})
  const [selectedAssetIds, setSelectedAssetIds] = useState<string[]>([])
  const [bulkTags, setBulkTags] = useState<string[]>([])
  const [bulkTagsToRemove, setBulkTagsToRemove] = useState<string[]>([])
  const [isBulkTagging, setIsBulkTagging] = useState(false)
  const [tagInventory, setTagInventory] = useState<TagInventoryItem[]>([])
  const [isLoadingTagInventory, setIsLoadingTagInventory] = useState(false)
  const [selectedAsset, setSelectedAsset] = useState<AssetRow | null>(null)

  const handleRowClick = useCallback((row: AssetRow) => {
    // If drawer is already open, close it instead of switching to another item
    // If drawer is closed, open it with the clicked row
    if (selectedAsset) {
      setSelectedAsset(null)
    } else {
      setSelectedAsset(row)
    }
  }, [selectedAsset])

  useEffect(() => {
    setSearchQuery("")
    setContextFilters({})
    setSelectedAsset(null)
    setStatusFilter("All")
    setRiskFilter("All")
    setTagFilter("all")
    setSelectedAssetIds([])
    setBulkTags([])
    setBulkTagsToRemove([])
    setCurrentPage(1) // Reset to first page when switching asset types
    setIsSwitching(true)
    // Refetch assets when active type changes
    refetchAssets()
    const timeout = window.setTimeout(() => setIsSwitching(false), 320)
    return () => window.clearTimeout(timeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeType])

  const activeRows = assetsByType[activeType]
  const activeColumns = columnsByType[activeType]
  const canManageAssetTags = canAddAsset

  const fetchCubeSightTagInventory = useCallback(async () => {
    setIsLoadingTagInventory(true)
    try {
      const response = await apiClient.get<TagInventoryItem[]>("/tag-inventory/platform/CUBESIGHT", undefined, true)
      if (response.error) {
        setTagInventory([])
        return
      }
      const allTags = extractArrayData(response)
      const activeTagsOnly = allTags.filter((tag) => String(tag?.status || "ACTIVE").toUpperCase() === "ACTIVE")
      setTagInventory(activeTagsOnly)
    } catch {
      setTagInventory([])
    } finally {
      setIsLoadingTagInventory(false)
    }
  }, [])

  useEffect(() => {
    void fetchCubeSightTagInventory()
  }, [fetchCubeSightTagInventory])

  const tagColorByName = useMemo(() => {
    const map = new Map<string, string>()
    tagInventory.forEach((tag, index) => {
      const normalizedName = (tag.name || "").trim()
      if (!normalizedName) return
      map.set(normalizedName, FALLBACK_TAG_COLORS[index % FALLBACK_TAG_COLORS.length])
    })
    return map
  }, [tagInventory])

  const inventoryTagOptions = useMemo(
    () =>
      Array.from(
        new Set(
          tagInventory
            .map((tag) => (tag.name || "").trim())
            .filter((name) => name.length > 0),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [tagInventory],
  )

  const getAssetTags = useCallback((row: AssetRow): string[] => {
    const rawTags = (row as any)?.tags ?? row?.detail?.tags
    if (Array.isArray(rawTags)) {
      return rawTags
        .map((tag: unknown) => String(tag || "").trim())
        .filter((tag: string) => tag.length > 0)
    }
    if (typeof rawTags === "string") {
      return rawTags
        .split(",")
        .map((tag) => tag.trim())
        .filter((tag) => tag.length > 0)
    }
    return []
  }, [])

  useEffect(() => {
    if (!selectedAsset) return
    const refreshed = activeRows.find((row) => row.id === selectedAsset.id)
    if (refreshed) {
      setSelectedAsset(refreshed)
    }
  }, [activeRows, selectedAsset])

  // Build hostname -> associated ports map using IP and open-ports datasets
  const hostPortsByHostname = useMemo(() => {
    const ipsRaw = Array.isArray(ipsRes?.data) ? ipsRes.data : []
    const portsRaw = Array.isArray(portsServicesRes?.data) ? portsServicesRes.data : []
    const ipIdToHostnames = new Map<string, Set<string>>()
    const hostToPorts = new Map<string, Set<string>>()

    for (const ip of ipsRaw) {
      const ipId = (ip as any)?.id
      if (ipId == null) continue
      const ipIdKey = String(ipId)
      const hostnameCandidates = [
        (ip as any)?.hostname_id,
        (ip as any)?.hostname?.hostname,
        (ip as any)?.hostname,
      ]
        .map((value) => (typeof value === "string" ? value.trim() : ""))
        .filter(Boolean)

      if (hostnameCandidates.length === 0) continue
      if (!ipIdToHostnames.has(ipIdKey)) {
        ipIdToHostnames.set(ipIdKey, new Set())
      }
      const hostSet = ipIdToHostnames.get(ipIdKey)!
      for (const hostname of hostnameCandidates) {
        hostSet.add(hostname)
      }
    }

    for (const portRow of portsRaw) {
      const ipId = (portRow as any)?.ip_id ?? (portRow as any)?.ip?.id
      if (ipId == null) continue
      const ipIdKey = String(ipId)
      const hostnames = ipIdToHostnames.get(ipIdKey)
      if (!hostnames || hostnames.size === 0) continue

      const portValueRaw =
        (portRow as any)?.port != null
          ? String((portRow as any).port)
          : typeof (portRow as any)?.service_name === "string"
            ? (portRow as any).service_name
            : typeof (portRow as any)?.service === "string"
              ? (portRow as any).service
              : ""
      const portValue = portValueRaw.trim()
      if (!portValue) continue

      for (const hostname of hostnames) {
        if (!hostToPorts.has(hostname)) {
          hostToPorts.set(hostname, new Set())
        }
        hostToPorts.get(hostname)!.add(portValue)
      }
    }

    return hostToPorts
  }, [ipsRes?.data, portsServicesRes?.data])

  const getFilterValuesForRow = useCallback(
    (filter: FilterDef, row: AssetRow) => {
      if (activeType === "hosts" && filter.key === "ports") {
        const portsForHost = hostPortsByHostname.get(row.name) ?? new Set<string>()
        return normalizeFilterValues(Array.from(portsForHost))
      }
      return filter.getValues(row)
    },
    [activeType, hostPortsByHostname],
  )

  const transformInventoryRows = useCallback(
    (source: any[], type: AssetTypeId = activeType): AssetRow[] => {
      if (!Array.isArray(source) || source.length === 0) return []

      const orgName = selectedOrganization?.name || organizations[0]?.name || "Unknown"
      let transformed = transformAssets(source, type, orgName) as AssetRow[]
      if (type === "hosts" && transformed.length > 0) {
        const ipList = Array.isArray(ipsRes?.data) ? ipsRes.data : []
        const portList = Array.isArray(portsServicesRes?.data) ? portsServicesRes.data : []
        const techList = Array.isArray(technologiesRes?.data) ? technologiesRes.data : []
        const portById = new Map<number, any>()
        for (const port of portList) {
          if (port?.id != null) portById.set(Number(port.id), port)
        }
        const techById = new Map<number, any>()
        for (const tech of techList) {
          if (tech?.id != null) techById.set(Number(tech.id), tech)
        }

        transformed = transformed.map((row) => {
          const rowId = Number(row.id)
          const openPortEntries = Array.isArray((row as any).openPorts) ? (row as any).openPorts : []
          const resolvedPorts = openPortEntries
            .map((entry: unknown) => {
              if (entry && typeof entry === "object" && "port" in (entry as object)) return entry
              const id = Number(entry)
              if (!Number.isNaN(id) && portById.has(id)) return portById.get(id)
              return null
            })
            .filter(Boolean)

          const techEntries = Array.isArray((row as any).technologies) ? (row as any).technologies : []
          const resolvedTechsFromIds = techEntries
            .map((entry: unknown) => {
              if (typeof entry === "string" && entry.trim() && Number.isNaN(Number(entry))) return entry.trim()
              if (entry && typeof entry === "object") {
                const record = entry as { name?: string; product_name?: string; technology_name?: string }
                return record.product_name || record.name || record.technology_name || null
              }
              const id = Number(entry)
              if (!Number.isNaN(id) && techById.has(id)) {
                const tech = techById.get(id)!
                return tech.product_name || tech.name || tech.technology_name || null
              }
              return null
            })
            .filter((value): value is string => typeof value === "string" && value.length > 0)

          const linkedTechs = !Number.isNaN(rowId)
            ? techList
                .filter((tech: any) => tech.asset_type === "hostname" && Number(tech.asset_id) === rowId)
                .map((tech: any) => tech.product_name || tech.name || tech.technology_name)
                .filter((value: unknown): value is string => typeof value === "string" && value.length > 0)
            : []

          const mergedTechs = [...new Set([...resolvedTechsFromIds, ...linkedTechs])]

          const matchingIps = ipList.filter((ip: any) => ip.hostname_id === row.name)
          const ip = matchingIps.find((i: any) => i.ip_address === (row as any).resolvedIp) || matchingIps[0]
          const ipFields = ip
            ? {
                asn: ip.asn_number?.toString() || ip.asn || (row as any).asn,
                asnOwner: ip.asn_org || (row as any).asnOwner,
                asnOrg: ip.asn_org || (row as any).asnOrg,
                asnName: ip.completeWhoIsResponse?.network?.asn?.asn_name ?? (row as any).asnName,
                country: ip.country || (row as any).country,
                region: ip.region || (row as any).region,
                cloudProvider: ip.cloud_provider || (row as any).cloudProvider,
                hostingInfo: ip.cloud_provider || ip.isp_name || (row as any).hostingInfo,
                isp: ip.isp_name || (row as any).isp,
                ispName: ip.isp_name || (row as any).ispName,
                ptrRecord: ip.ptr_record != null ? String(ip.ptr_record) : (row as any).ptrRecord,
              }
            : {}

          return {
            ...row,
            ...ipFields,
            openPorts: resolvedPorts.length > 0 ? resolvedPorts : (row as any).openPorts,
            technologies: mergedTechs.length > 0 ? mergedTechs : (row as any).technologies,
          }
        })
      }
      if (type === "portsServices" && transformed.length > 0) {
        const ipList = Array.isArray(ipsRes?.data) ? ipsRes.data : []
        transformed = transformed.map((row) => {
          const ipId = (row as any).ipId != null ? String((row as any).ipId) : ""
          if (!ipId) return row
          const ipIdNum = parseInt(ipId, 10)
          if (Number.isNaN(ipIdNum)) return row
          const ip = ipList.find((i: any) => i.id === ipIdNum || i.id === ipId)
          if (!ip) return row
          const hostnameId = ip.hostname_id ?? ""
          const ipAddress = ip.ip_address ?? ""
          return {
            ...row,
            host: hostnameId || (row as any).host,
            asset: hostnameId || (row as any).asset,
            assetIp: ipAddress || (row as any).assetIp,
          }
        })
      }
      return transformed
    },
    [activeType, organizations, selectedOrganization, ipsRes?.data, portsServicesRes?.data, technologiesRes?.data],
  )

  const allHostsRows = useMemo(
    () => transformInventoryRows(allHostsRawData, "hosts"),
    [allHostsRawData, transformInventoryRows],
  )

  const allIpsRows = useMemo(
    () => transformInventoryRows(allIpsRawData, "ips"),
    [allIpsRawData, transformInventoryRows],
  )

  const allPortsRows = useMemo(
    () => transformInventoryRows(allPortsRawData, "portsServices"),
    [allPortsRawData, transformInventoryRows],
  )

  const allCertsRows = useMemo(
    () => transformInventoryRows(allCertsRawData, "certificates"),
    [allCertsRawData, transformInventoryRows],
  )

  const allWebsitesRows = useMemo(
    () => transformInventoryRows(allWebsitesRawData, "webAssets"),
    [allWebsitesRawData, transformInventoryRows],
  )

  const allTechnologiesRows = useMemo(
    () => transformInventoryRows(allTechnologiesRawData, "technologies"),
    [allTechnologiesRawData, transformInventoryRows],
  )

  const allDnsRows = useMemo(
    () => transformInventoryRows(allDnsRawData, "dns"),
    [allDnsRawData, transformInventoryRows],
  )

  const allBinsRows = useMemo(
    () => transformInventoryRows(allBinsRawData, "bins"),
    [allBinsRawData, transformInventoryRows],
  )

  const allExecutivesRows = useMemo(
    () => transformInventoryRows(allExecutivesRawData, "executives"),
    [allExecutivesRawData, transformInventoryRows],
  )

  const allThirdPartyRows = useMemo(
    () => transformInventoryRows(allThirdPartyRawData, "thirdPartyWebsites"),
    [allThirdPartyRawData, transformInventoryRows],
  )

  const allSocialRows = useMemo(
    () => transformInventoryRows(allSocialRawData, "social"),
    [allSocialRawData, transformInventoryRows],
  )

  const filterSourceRows = useMemo(() => {
    if (activeType === "hosts") {
      return allHostsRows
    }
    if (activeType === "ips") {
      return allIpsRows
    }
    if (activeType === "portsServices") {
      return allPortsRows
    }
    if (activeType === "certificates") {
      return allCertsRows
    }
    if (activeType === "webAssets") {
      return allWebsitesRows
    }
    if (activeType === "technologies") {
      return allTechnologiesRows
    }
    if (activeType === "dns") {
      return allDnsRows
    }
    if (activeType === "bins") {
      return allBinsRows
    }
    if (activeType === "executives") {
      return allExecutivesRows
    }
    if (activeType === "thirdPartyWebsites") {
      return allThirdPartyRows
    }
    if (activeType === "social") {
      return allSocialRows
    }

    const source = Array.isArray(activeResult.data) ? activeResult.data : []
    if (source.length === 0) {
      return activeRows
    }

    return transformInventoryRows(source, activeType)
  }, [
    activeType,
    allHostsRows,
    allIpsRows,
    allPortsRows,
    allCertsRows,
    allWebsitesRows,
    allTechnologiesRows,
    allDnsRows,
    allBinsRows,
    allExecutivesRows,
    allThirdPartyRows,
    allSocialRows,
    activeResult.data,
    activeRows,
    transformInventoryRows,
  ])

  // Generate dynamic filter options from selected organization(s) data
  const contextFiltersForType = useMemo(() => {
    const baseFilters = getFilterDefinitions()[activeType]
    return baseFilters.map((filter) => {
      const values = normalizeFilterValues(
        filterSourceRows.flatMap((row) => getFilterValuesForRow(filter, row)),
      )
      return { ...filter, options: values }
    })
  }, [activeType, filterSourceRows, getFilterValuesForRow])

  const searchFields = searchFieldsByType[activeType]
  const searchPlaceholder = searchPlaceholdersByType[activeType]
  const activeTypeLabel = useMemo(
    () => assetTypes.find((type) => type.id === activeType)?.label ?? "Assets",
    [activeType],
  )
  const filterKeysForType = useMemo(
    () => getFilterDefinitions()[activeType].map((filter) => filter.key),
    [activeType],
  )

  useEffect(() => {
    const nextFilters: Record<string, string[]> = {}
    for (const filterKey of filterKeysForType) {
      const fromUrl = searchParams
        .getAll(`f_${filterKey}`)
        .map((value) => value.trim())
        .filter(Boolean)
      if (fromUrl.length > 0) {
        nextFilters[filterKey] = normalizeFilterValues(fromUrl)
      }
    }
    setContextFilters(nextFilters)
  }, [activeType, filterKeysForType, searchParams])

  const handleQuickFilterNavigate = useCallback(
    (targetType: AssetTypeId, filterKey: string, value: string) => {
      const normalizedValue = value.trim()
      if (!normalizedValue) return
      const params = new URLSearchParams(searchParams.toString())
      params.set("tab", targetType)
      for (const key of Array.from(params.keys())) {
        if (key.startsWith("f_")) params.delete(key)
      }
      params.append(`f_${filterKey}`, normalizedValue)
      router.push(`/cubesight/assets?${params.toString()}`)
    },
    [router, searchParams],
  )

  const statusOptions = useMemo(() => {
    const values = Array.from(new Set(activeRows.map((row) => getAssetStatus(row))))
    return ["All", ...values]
  }, [activeRows])

  const riskOptions = useMemo(() => {
    const values = Array.from(new Set(activeRows.map((row) => row.risk)))
    return ["All", ...values]
  }, [activeRows])

  const inventoryRowsForFilter =
    activeType === "hosts" ||
    activeType === "ips" ||
    activeType === "portsServices" ||
    activeType === "certificates" ||
    activeType === "webAssets" ||
    activeType === "technologies" ||
    activeType === "dns" ||
    activeType === "bins" ||
    activeType === "executives" ||
    activeType === "thirdPartyWebsites" ||
    activeType === "social"
      ? filterSourceRows
      : activeRows

  const filteredRows = useMemo(() => {
    return inventoryRowsForFilter.filter((row) => {
      const matchesStatus = statusFilter === "All" || getAssetStatus(row) === statusFilter
      const matchesRisk = riskFilter === "All" || row.risk === riskFilter
      const rowTags = getAssetTags(row)
      const matchesTag = tagFilter === "all" || rowTags.includes(tagFilter)
      const matchesContext = contextFiltersForType.every((filter) => {
        const selectedValues = contextFilters[filter.key] ?? []
        if (selectedValues.length === 0) return true
        const rowTokens = getFilterValuesForRow(filter, row).map(normalizeFilterToken)
        return selectedValues.some((selectedValue) =>
          rowTokens.includes(normalizeFilterToken(selectedValue)),
        )
      })
      const query = searchQuery.trim().toLowerCase()
      const matchesSearch =
        !query ||
        searchFields.some((field) => {
          const value = row[field]
          return typeof value === "string" && value.toLowerCase().includes(query)
        })
      return matchesStatus && matchesRisk && matchesTag && matchesContext && matchesSearch
    })
  }, [
    inventoryRowsForFilter,
    contextFilters,
    contextFiltersForType,
    getAssetTags,
    getFilterValuesForRow,
    riskFilter,
    searchFields,
    searchQuery,
    statusFilter,
    tagFilter,
  ])

  const filteredSwitchRows = useMemo(() => {
    return filterSourceRows.filter((row) => {
      const matchesContext = contextFiltersForType.every((filter) => {
        const selectedValues = contextFilters[filter.key] ?? []
        if (selectedValues.length === 0) return true
        const rowTokens = getFilterValuesForRow(filter, row).map(normalizeFilterToken)
        return selectedValues.some((selectedValue) =>
          rowTokens.includes(normalizeFilterToken(selectedValue)),
        )
      })
      return matchesContext
    })
  }, [filterSourceRows, contextFilters, contextFiltersForType, getFilterValuesForRow])

  const useClientPagination =
    activeType === "hosts" ||
    activeType === "ips" ||
    activeType === "portsServices" ||
    activeType === "certificates" ||
    activeType === "webAssets" ||
    activeType === "technologies" ||
    activeType === "dns" ||
    activeType === "bins" ||
    activeType === "executives" ||
    activeType === "thirdPartyWebsites" ||
    activeType === "social"
  const totalFromApi = currentPageTotal ?? 0
  const listTotal = useClientPagination ? filteredRows.length : totalFromApi
  const totalPages = Math.ceil(listTotal / itemsPerPage) || 1
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = useClientPagination
    ? Math.min(startIndex + itemsPerPage, filteredRows.length)
    : Math.min(startIndex + itemsPerPage, listTotal)
  const paginatedRows = useMemo(() => {
    if (useClientPagination) {
      return filteredRows.slice(startIndex, startIndex + itemsPerPage)
    }
    return filteredRows
  }, [filteredRows, useClientPagination, startIndex, itemsPerPage])
  const pageAssetIds = useMemo(() => paginatedRows.map((row) => row.id), [paginatedRows])
  const allPageSelected = pageAssetIds.length > 0 && pageAssetIds.every((id) => selectedAssetIds.includes(id))
  const somePageSelected = pageAssetIds.some((id) => selectedAssetIds.includes(id)) && !allPageSelected
  const selectedRowsForBulkTag = useMemo(
    () => filteredRows.filter((row) => selectedAssetIds.includes(row.id)),
    [filteredRows, selectedAssetIds],
  )
  const selectedAssignedTags = useMemo(() => {
    const tags = new Set<string>()
    selectedRowsForBulkTag.forEach((row) => {
      getAssetTags(row).forEach((tag) => {
        const normalizedTag = String(tag || "").trim()
        if (normalizedTag) tags.add(normalizedTag)
      })
    })
    return Array.from(tags).sort((a, b) => a.localeCompare(b))
  }, [getAssetTags, selectedRowsForBulkTag])
  const hasFilteredRows = filteredRows.length > 0
  const hasContextFiltersApplied = useMemo(
    () => Object.values(contextFilters).some((values) => Array.isArray(values) && values.length > 0),
    [contextFilters],
  )
  const hasClientSideFilters =
    searchQuery.trim().length > 0 ||
    hasContextFiltersApplied ||
    statusFilter !== "All" ||
    riskFilter !== "All" ||
    tagFilter !== "all"
  const paginationLocked = useClientPagination
    ? filteredRows.length === 0
    : !hasFilteredRows || hasClientSideFilters

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery, statusFilter, riskFilter, tagFilter, contextFilters])

  useEffect(() => {
    const availableIds = new Set(filteredRows.map((row) => row.id))
    setSelectedAssetIds((prev) => prev.filter((id) => availableIds.has(id)))
  }, [filteredRows])

  useEffect(() => {
    setBulkTagsToRemove((prev) =>
      prev.filter((tag) => selectedAssignedTags.some((assignedTag) => assignedTag.toLowerCase() === tag.toLowerCase())),
    )
  }, [selectedAssignedTags])

  const toggleAssetSelection = useCallback((assetId: string) => {
    setSelectedAssetIds((prev) =>
      prev.includes(assetId) ? prev.filter((id) => id !== assetId) : [...prev, assetId],
    )
  }, [])

  const toggleSelectAllFiltered = useCallback(() => {
    if (allPageSelected) {
      setSelectedAssetIds((prev) => prev.filter((id) => !pageAssetIds.includes(id)))
      return
    }
    setSelectedAssetIds((prev) => Array.from(new Set([...prev, ...pageAssetIds])))
  }, [allPageSelected, pageAssetIds])

  const handleBulkAssignTags = useCallback(async () => {
    if (selectedAssetIds.length === 0 || (bulkTags.length === 0 && bulkTagsToRemove.length === 0)) return
    setIsBulkTagging(true)
    try {
      const selectedRows = selectedRowsForBulkTag
      const selectedRowIdSet = new Set(selectedRows.map((row) => row.id))
      const removeLookup = new Set(bulkTagsToRemove.map((tag) => String(tag || "").trim().toLowerCase()).filter(Boolean))
      const addList = Array.from(new Set(bulkTags.map((tag) => String(tag || "").trim()).filter(Boolean)))
      const mergedTagsById = new Map<string, string[]>(
        selectedRows.map((row) => {
          const nextByLower = new Map<string, string>()
          getAssetTags(row).forEach((tag) => {
            const key = tag.toLowerCase()
            if (removeLookup.has(key)) return
            if (!nextByLower.has(key)) nextByLower.set(key, tag)
          })
          addList.forEach((tag) => {
            const key = tag.toLowerCase()
            if (!nextByLower.has(key)) nextByLower.set(key, tag)
          })
          return [row.id, Array.from(nextByLower.values())]
        }),
      )

      // Optimistic local update so tags appear immediately without manual refresh.
      setCurrentPageData((prev) =>
        prev.map((raw: any) => {
          const rawId = String(raw?.id ?? "")
          if (!selectedRowIdSet.has(rawId)) return raw
          const nextTags = mergedTagsById.get(rawId) ?? []
          return { ...raw, tags: nextTags }
        }),
      )
      setSelectedAsset((prev) => {
        if (!prev || !selectedRowIdSet.has(prev.id)) return prev
        const nextTags = mergedTagsById.get(prev.id) ?? getAssetTags(prev)
        return {
          ...prev,
          detail: {
            ...prev.detail,
            tags: nextTags,
          },
        }
      })

      const endpoint = ASSET_TYPE_ENDPOINT[activeType]
      const results = await Promise.allSettled(
        selectedRows.map((row) => {
          const mergedTags = mergedTagsById.get(row.id) ?? getAssetTags(row)
          return apiClient.patch(`${endpoint}/${encodeURIComponent(row.id)}`, { tags: mergedTags }, undefined, true)
        }),
      )

      const successCount = results.filter(
        (result) => result.status === "fulfilled" && !result.value.error,
      ).length
      const failedCount = selectedRows.length - successCount

      if (successCount > 0) {
        await new Promise((resolve) => setTimeout(resolve, 500))
        await Promise.allSettled([refetchAssets(), refreshCurrentAssetPage(true)])
      }

      toast.success(
        failedCount === 0
          ? `Tags updated for ${successCount} asset(s).`
          : `Tags updated for ${successCount} asset(s), ${failedCount} failed.`,
      )

      setSelectedAssetIds([])
      setBulkTags([])
      setBulkTagsToRemove([])
    } catch (error: any) {
      toast.error(error?.message || "Failed to update tags")
    } finally {
      setIsBulkTagging(false)
    }
  }, [
    activeType,
    bulkTags,
    bulkTagsToRemove,
    filteredRows,
    getAssetTags,
    refetchAssets,
    refreshCurrentAssetPage,
    selectedAssetIds,
    selectedRowsForBulkTag,
  ])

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
            value: activeRows.filter((row) => {
              if (!row.lastSeen) return false
              try {
                const lastSeenDate = new Date(row.lastSeen)
                const thirtyDaysAgo = new Date()
                thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
                return lastSeenDate >= thirtyDaysAgo
              } catch {
                return false
              }
            }).length,
          },
        ]
      case "ips":
        return [
          { label: "Total IPs", value: activeRows.length },
          {
            label: "Cloud IPs",
            value: activeRows.filter((row) => {
              const provider = String(row.provider || "").toLowerCase()
              return provider && provider !== "on-prem" && provider !== "onprem"
            }).length,
          },
          {
            label: "On-Prem IPs",
            value: activeRows.filter((row) => {
              const provider = String(row.provider || "").toLowerCase()
              return provider === "on-prem" || provider === "onprem"
            }).length,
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

  const sidebarItems = useMemo(
    () =>
      assetTypes.map((type) => ({
        id: type.id,
        label: type.label,
        count: countsByType[type.id],
        isLoading: loadingByType[type.id],
        icon: assetTypeMeta[type.id].icon,
        accentClass: assetTypeAccentClasses[type.id].accentClass,
        accentBgClass: assetTypeAccentClasses[type.id].accentBgClass,
        selectedCount: type.id === "domains" && selectedAssetIds.length > 0 ? selectedAssetIds.length : undefined,
      })),
    [countsByType, loadingByType, selectedAssetIds.length],
  )

  return (
    <div className="flex min-h-screen w-full min-w-0 bg-background text-foreground">
      <div className="flex-1 w-full min-w-0 transition-[margin] duration-200 ease-out">
        <TopHeader />
        <main className="min-w-0 w-full px-4 sm:px-6 pb-8 sm:pb-10 pt-4 sm:pt-6">
          {activeType !== "domains" &&
            activeType !== "hosts" &&
            activeType !== "ips" &&
            activeType !== "portsServices" &&
            activeType !== "certificates" &&
            activeType !== "webAssets" &&
            activeType !== "technologies" &&
            activeType !== "dns" &&
            activeType !== "bins" &&
            activeType !== "executives" &&
            activeType !== "thirdPartyWebsites" &&
            activeType !== "social" && (
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-balance sm:text-3xl">Asset Inventory</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Intelligence-driven inventory across domains, infrastructure, and exposure surfaces.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline">
                <Download className="mr-2 h-4 w-4" />
                Export
              </Button>
              {canRequestAssetAddition && (
                <Button variant="outline" onClick={handleRequestAdditionOpen}>
                  Request asset addition
                </Button>
              )}
              {canAddAsset && (
                <Link href="/cubesight/assets/new">
                  <Button>
                    <Plus className="mr-2 h-4 w-4" />
                    Add Asset
                  </Button>
                </Link>
              )}
            </div>
          </div>
          )}

          {activeType !== "domains" &&
            activeType !== "hosts" &&
            activeType !== "ips" &&
            activeType !== "portsServices" &&
            activeType !== "certificates" &&
            activeType !== "webAssets" &&
            activeType !== "technologies" &&
            activeType !== "dns" &&
            activeType !== "bins" &&
            activeType !== "executives" &&
            activeType !== "thirdPartyWebsites" &&
            activeType !== "social" && (
          <div className={cn(ASSET_PANEL_CLASS, "mb-6 p-4")}>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[min(100%,220px)] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder={searchPlaceholder}
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  className={cn(ASSET_SEARCH_CLASS, "w-full")}
                />
              </div>
              <SearchableFilterSelect
                value={tagFilter}
                onChange={setTagFilter}
                options={inventoryTagOptions}
                allLabel="All tags"
                searchPlaceholder="Search tags..."
                emptyMessage={isLoadingTagInventory ? "Loading CubeSight tags..." : "No CubeSight tags found."}
                className={cn("h-9 w-[180px]", ASSET_FILTER_BUTTON_CLASS)}
              />
              {contextFiltersForType.map((filter) => (
                <FilterMultiSelect
                  key={filter.key}
                  label={filter.label}
                  options={filter.options}
                  selectedValues={contextFilters[filter.key] ?? []}
                  onChange={(nextValues) =>
                    setContextFilters((prev) => ({
                      ...prev,
                      [filter.key]: nextValues,
                    }))
                  }
                  buttonClassName={ASSET_FILTER_BUTTON_CLASS}
                />
              ))}
            </div>
          </div>
          )}

          {canManageAssetTags &&
            selectedAssetIds.length > 0 &&
            activeType !== "domains" &&
            activeType !== "hosts" &&
            activeType !== "ips" &&
            activeType !== "portsServices" &&
            activeType !== "certificates" &&
            activeType !== "webAssets" &&
            activeType !== "technologies" &&
            activeType !== "dns" &&
            activeType !== "bins" &&
            activeType !== "executives" &&
            activeType !== "thirdPartyWebsites" &&
            activeType !== "social" && (
            <div className="mb-6 flex flex-wrap items-center gap-2 rounded-lg border border-border/70 bg-card/60 p-3">
              <span className="text-sm font-medium text-foreground">{selectedAssetIds.length} selected</span>
              {selectedAssignedTags.length > 0 && (
                <div className="flex max-w-[420px] flex-wrap items-center gap-1.5">
                  {selectedAssignedTags.map((tag) => {
                    const markedForRemoval = bulkTagsToRemove.some((value) => value.toLowerCase() === tag.toLowerCase())
                    return (
                      <button
                        key={`assets-selected-tag-${tag}`}
                        type="button"
                        onClick={() =>
                          setBulkTagsToRemove((prev) =>
                            prev.some((value) => value.toLowerCase() === tag.toLowerCase())
                              ? prev.filter((value) => value.toLowerCase() !== tag.toLowerCase())
                              : [...prev, tag],
                          )
                        }
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] transition",
                          markedForRemoval
                            ? "border-chart-5/60 bg-chart-5/15 text-chart-5"
                            : "border-border/70 bg-muted/30 text-foreground hover:bg-muted/50",
                        )}
                      >
                        <span
                          className={cn("h-2 w-2 rounded-full", markedForRemoval && "opacity-60")}
                          style={{ backgroundColor: tagColorByName.get(tag) || FALLBACK_TAG_COLORS[0] }}
                        />
                        <span className={markedForRemoval ? "line-through opacity-90" : ""}>{tag}</span>
                        <X className="h-3 w-3" />
                      </button>
                    )
                  })}
                </div>
              )}
              <div className="w-[220px]">
                <StringMultiSelect
                  selectedValues={bulkTags}
                  onChange={(values) => {
                    setBulkTags(values)
                    const selectedLookup = new Set(values.map((tag) => tag.toLowerCase()))
                    setBulkTagsToRemove((prev) => prev.filter((tag) => !selectedLookup.has(tag.toLowerCase())))
                  }}
                  options={inventoryTagOptions}
                  getColor={(tag) => tagColorByName.get(tag) || FALLBACK_TAG_COLORS[0]}
                  selectionDisplay="first-or-count"
                  selectedCountLabel="selected"
                  placeholder="Tags"
                  searchPlaceholder="Search CubeSight tags..."
                  emptyMessage="No active CubeSight tags found."
                  loading={isLoadingTagInventory}
                  loadingMessage="Loading CubeSight tags..."
                  disabled={isBulkTagging}
                />
              </div>
              <Button
                size="sm"
                onClick={handleBulkAssignTags}
                disabled={isBulkTagging || (bulkTags.length === 0 && bulkTagsToRemove.length === 0)}
              >
                {isBulkTagging ? "Updating..." : "Assign Tag"}
              </Button>
            </div>
          )}

          <div className="flex w-full min-w-0 flex-col flex-nowrap gap-6 lg:flex-row lg:items-start">
            <AssetMetricSidebar
              items={sidebarItems}
              activeId={activeType}
              onSelect={(id) => handleSelectAssetType(id as AssetTypeId)}
              className="hidden lg:flex"
            />

            {activeType === "domains" && (
              <div className={cn(ASSET_PANEL_CLASS, "w-full p-3 lg:hidden")}>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {sidebarItems.map((item) => {
                    const Icon = item.icon
                    const isActive = activeType === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectAssetType(item.id as AssetTypeId)}
                        className={cn(
                          "flex min-w-[108px] shrink-0 flex-col gap-1 rounded-xl border px-3 py-2 text-left transition",
                          "border-border/60 bg-card/80 hover:border-border hover:bg-muted/20",
                          isActive && "border-primary/60 bg-primary/10 ring-1 ring-primary/30",
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-medium text-foreground/90">{item.label}</span>
                          <div
                            className={cn(
                              "flex h-6 w-6 items-center justify-center rounded-md border",
                              item.accentBgClass ?? "border-primary/25 bg-primary/15",
                            )}
                          >
                            <Icon className={cn("h-3.5 w-3.5", item.accentClass ?? "text-primary")} />
                          </div>
                        </div>
                        <span className="text-base font-bold tabular-nums text-foreground">
                          {item.isLoading ? "…" : item.count.toLocaleString()}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {activeType === "domains" && (pageLoading || isSwitching || apiLoading) && (
              <div className="min-w-0 flex-1 basis-0">
                <DomainsViewSkeleton />
              </div>
            )}

            {activeType === "domains" && !pageLoading && !isSwitching && !apiLoading && apiError && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-chart-5/30 bg-chart-5/5 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-chart-5/10">
                    <AlertCircle className="h-5 w-5 text-chart-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">Error loading domains</p>
                    <p className="text-xs text-muted-foreground">
                      {apiError || "Failed to fetch domains. Please try again."}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "domains" && !pageLoading && !isSwitching && !apiLoading && !apiError && filteredRows.length === 0 && activeRows.length === 0 && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-border/70 bg-card/50 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/40">
                    <FileSearch className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">No domains found</p>
                    <p className="text-xs text-muted-foreground">
                      No domain assets available.{" "}
                      <Link href="/cubesight/assets/new" className="text-primary hover:underline">
                        Add your first asset
                      </Link>
                      {" "}to get started.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "domains" && !pageLoading && !isSwitching && !apiLoading && !apiError && filteredRows.length === 0 && activeRows.length > 0 && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-border/70 bg-card/50 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/40">
                    <FileSearch className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">No domains match this view</p>
                    <p className="text-xs text-muted-foreground">
                      Adjust filters or search to continue.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "domains" && !pageLoading && !isSwitching && !apiLoading && !apiError && paginatedRows.length > 0 && (
              <div className="min-w-0 flex-1 basis-0 space-y-4">
                {canAddAsset && (
                  <div className={cn(ASSET_PANEL_CLASS, "flex flex-wrap items-center justify-between gap-3 px-4 py-3")}>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">Asset enrichment</p>
                      <p className="text-xs text-muted-foreground">
                        Run WHOIS, DNS, hostname, IP, open port, certificate, and website enrichment for the selected organization.
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-9 gap-2"
                      disabled={isEnrichingAssets}
                      onClick={() => void handleEnrichOrganizationAssets()}
                    >
                      {isEnrichingAssets && !enrichingDomainName ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Enriching…
                        </>
                      ) : (
                        <>
                          <Scan className="h-4 w-4" />
                          Enrich Assets
                        </>
                      )}
                    </Button>
                  </div>
                )}
                <DomainsViewProvider
                  rows={paginatedRows}
                  allRows={filteredRows}
                  onDeleteClick={handleDeleteClick}
                  onRequestRemovalClick={handleRequestRemovalClick}
                  onQuickFilterNavigate={handleQuickFilterNavigate}
                  onEnrichDomain={canAddAsset ? handleEnrichDomain : undefined}
                  isEnriching={isEnrichingAssets}
                  enrichingDomainName={enrichingDomainName}
                  canEdit={canEditAsset}
                  canDelete={canRemoveAsset}
                  canRequestRemoval={canRequestAssetRemoval}
                  router={router}
                >
                  <div className="flex w-full min-w-0 flex-col gap-4 md:flex-row md:items-start">
                    <DomainsMainPanel className="min-w-0 flex-1" />
                    <DomainsSwitchPanel />
                  </div>
                </DomainsViewProvider>
              </div>
            )}

            {activeType === "hosts" && (
              <div className={cn(ASSET_PANEL_CLASS, "w-full p-3 lg:hidden")}>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {sidebarItems.map((item) => {
                    const Icon = item.icon
                    const isActive = activeType === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectAssetType(item.id as AssetTypeId)}
                        className={cn(
                          "flex min-w-[108px] shrink-0 flex-col gap-1 rounded-xl border px-3 py-2 text-left transition",
                          "border-border/60 bg-card/80 hover:border-border hover:bg-muted/20",
                          isActive && "border-primary/60 bg-primary/10 ring-1 ring-primary/30",
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-medium text-foreground/90">{item.label}</span>
                          <div
                            className={cn(
                              "flex h-6 w-6 items-center justify-center rounded-md border",
                              item.accentBgClass ?? "border-primary/25 bg-primary/15",
                            )}
                          >
                            <Icon className={cn("h-3.5 w-3.5", item.accentClass ?? "text-primary")} />
                          </div>
                        </div>
                        <span className="text-base font-bold tabular-nums text-foreground">
                          {item.isLoading ? "…" : item.count.toLocaleString()}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {activeType === "hosts" && (allHostsLoading || isSwitching || apiLoading) && (
              <div className="min-w-0 flex-1 basis-0">
                <HostsViewSkeleton cardCount={5} />
              </div>
            )}

            {activeType === "hosts" && !pageLoading && !isSwitching && !apiLoading && apiError && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-chart-5/30 bg-chart-5/5 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-chart-5/10">
                    <AlertCircle className="h-5 w-5 text-chart-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">Error loading hostnames</p>
                    <p className="text-xs text-muted-foreground">
                      {apiError || "Failed to fetch hostnames. Please try again."}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "hosts" && !allHostsLoading && !isSwitching && !apiLoading && !apiError && filteredRows.length === 0 && filterSourceRows.length === 0 && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-border/70 bg-card/50 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/40">
                    <Server className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">No hostnames found</p>
                    <p className="text-xs text-muted-foreground">No hostname assets available yet.</p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "hosts" && !allHostsLoading && !isSwitching && !apiLoading && !apiError && (filterSourceRows.length > 0 || filteredRows.length > 0) && (
              <div className="min-w-0 flex-1 basis-0">
                <HostsView
                  rows={paginatedRows}
                  switchRows={filteredRows}
                  allRows={filterSourceRows}
                  portsByHostname={hostPortsByHostname}
                  switchFilters={contextFiltersForType}
                  contextFilters={contextFilters}
                  searchQuery={searchQuery}
                  onSearchQueryChange={setSearchQuery}
                  searchPlaceholder="Search ..."
                  onContextFilterChange={(key, values) =>
                    setContextFilters((prev) => ({
                      ...prev,
                      [key]: values,
                    }))
                  }
                  onClearContextFilters={() => setContextFilters({})}
                  hasFilters={
                    filteredRows.length !== filterSourceRows.length ||
                    hasContextFiltersApplied ||
                    searchQuery.trim().length > 0
                  }
                >
                  <div className={cn(ASSET_PANEL_CLASS, "flex flex-wrap items-center justify-between gap-3 px-4 py-3")}>
                    <div className="text-xs text-muted-foreground">
                      Showing {filteredRows.length > 0 ? startIndex + 1 : 0} to {endIndex} of {listTotal.toLocaleString()} results
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                        disabled={paginationLocked || currentPage === 1 || totalPages === 0}
                        className={cn("h-8", paginationLocked && "pointer-events-none opacity-50")}
                      >
                        <ChevronLeft className="mr-1 h-4 w-4" />
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((prev) => Math.min(Math.max(1, totalPages), prev + 1))}
                        disabled={paginationLocked || currentPage === totalPages || totalPages === 0}
                        className={cn("h-8", paginationLocked && "pointer-events-none opacity-50")}
                      >
                        Next
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </HostsView>
              </div>
            )}

            {activeType === "ips" && (
              <div className={cn(ASSET_PANEL_CLASS, "w-full p-3 lg:hidden")}>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {sidebarItems.map((item) => {
                    const Icon = item.icon
                    const isActive = activeType === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectAssetType(item.id as AssetTypeId)}
                        className={cn(
                          "flex min-w-[108px] shrink-0 flex-col gap-1 rounded-xl border px-3 py-2 text-left transition",
                          "border-border/60 bg-card/80 hover:border-border hover:bg-muted/20",
                          isActive && "border-primary/60 bg-primary/10 ring-1 ring-primary/30",
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-medium text-foreground/90">{item.label}</span>
                          <div
                            className={cn(
                              "flex h-6 w-6 items-center justify-center rounded-md border",
                              item.accentBgClass ?? "border-primary/25 bg-primary/15",
                            )}
                          >
                            <Icon className={cn("h-3.5 w-3.5", item.accentClass ?? "text-primary")} />
                          </div>
                        </div>
                        <span className="text-base font-bold tabular-nums text-foreground">
                          {item.isLoading ? "…" : item.count.toLocaleString()}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {activeType === "ips" && (allIpsLoading || isSwitching || apiLoading) && (
              <div className="min-w-0 flex-1 basis-0">
                <IpsViewSkeleton cardCount={5} />
              </div>
            )}

            {activeType === "ips" && !pageLoading && !isSwitching && !apiLoading && apiError && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-chart-5/30 bg-chart-5/5 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-chart-5/10">
                    <AlertCircle className="h-5 w-5 text-chart-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">Error loading IPs</p>
                    <p className="text-xs text-muted-foreground">
                      {apiError || "Failed to fetch IPs. Please try again."}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "ips" && !allIpsLoading && !isSwitching && !apiLoading && !apiError && filteredRows.length === 0 && filterSourceRows.length === 0 && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-border/70 bg-card/50 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/40">
                    <Activity className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">No IPs found</p>
                    <p className="text-xs text-muted-foreground">No IP assets available yet.</p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "ips" && !allIpsLoading && !isSwitching && !apiLoading && !apiError && (filterSourceRows.length > 0 || filteredRows.length > 0) && (
              <div className="min-w-0 flex-1 basis-0">
                <IpsView
                  rows={paginatedRows}
                  switchRows={filteredRows}
                  allRows={filterSourceRows}
                  switchFilters={contextFiltersForType}
                  contextFilters={contextFilters}
                  searchQuery={searchQuery}
                  onSearchQueryChange={setSearchQuery}
                  searchPlaceholder="Search IP, ASN, country..."
                  onContextFilterChange={(key, values) =>
                    setContextFilters((prev) => ({
                      ...prev,
                      [key]: values,
                    }))
                  }
                  onClearContextFilters={() => setContextFilters({})}
                  onQuickFilterNavigate={handleQuickFilterNavigate}
                  hasFilters={
                    filteredRows.length !== filterSourceRows.length ||
                    hasContextFiltersApplied ||
                    searchQuery.trim().length > 0
                  }
                >
                  <div className={cn(ASSET_PANEL_CLASS, "flex flex-wrap items-center justify-between gap-3 px-4 py-3")}>
                    <div className="text-xs text-muted-foreground">
                      Showing {filteredRows.length > 0 ? startIndex + 1 : 0} to {endIndex} of {listTotal.toLocaleString()} results
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                        disabled={paginationLocked || currentPage === 1 || totalPages === 0}
                        className={cn("h-8", paginationLocked && "pointer-events-none opacity-50")}
                      >
                        <ChevronLeft className="mr-1 h-4 w-4" />
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((prev) => Math.min(Math.max(1, totalPages), prev + 1))}
                        disabled={paginationLocked || currentPage === totalPages || totalPages === 0}
                        className={cn("h-8", paginationLocked && "pointer-events-none opacity-50")}
                      >
                        Next
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </IpsView>
              </div>
            )}

            {activeType === "portsServices" && (
              <div className={cn(ASSET_PANEL_CLASS, "w-full p-3 lg:hidden")}>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {sidebarItems.map((item) => {
                    const Icon = item.icon
                    const isActive = activeType === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectAssetType(item.id as AssetTypeId)}
                        className={cn(
                          "flex min-w-[108px] shrink-0 flex-col gap-1 rounded-xl border px-3 py-2 text-left transition",
                          "border-border/60 bg-card/80 hover:border-border hover:bg-muted/20",
                          isActive && "border-primary/60 bg-primary/10 ring-1 ring-primary/30",
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-medium text-foreground/90">{item.label}</span>
                          <div
                            className={cn(
                              "flex h-6 w-6 items-center justify-center rounded-md border",
                              item.accentBgClass ?? "border-primary/25 bg-primary/15",
                            )}
                          >
                            <Icon className={cn("h-3.5 w-3.5", item.accentClass ?? "text-primary")} />
                          </div>
                        </div>
                        <span className="text-base font-bold tabular-nums text-foreground">
                          {item.isLoading ? "…" : item.count.toLocaleString()}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {activeType === "portsServices" && (allPortsLoading || isSwitching || apiLoading) && (
              <div className="min-w-0 flex-1 basis-0">
                <PortsViewSkeleton cardCount={5} />
              </div>
            )}

            {activeType === "portsServices" && !pageLoading && !isSwitching && !apiLoading && apiError && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-chart-5/30 bg-chart-5/5 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-chart-5/10">
                    <AlertCircle className="h-5 w-5 text-chart-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">Error loading open ports</p>
                    <p className="text-xs text-muted-foreground">
                      {apiError || "Failed to fetch open ports. Please try again."}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "portsServices" &&
              !allPortsLoading &&
              !isSwitching &&
              !apiLoading &&
              !apiError &&
              filteredRows.length === 0 &&
              filterSourceRows.length === 0 && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-border/70 bg-card/50 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/40">
                    <Key className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">No open ports found</p>
                    <p className="text-xs text-muted-foreground">No open port assets available yet.</p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "portsServices" &&
              !allPortsLoading &&
              !isSwitching &&
              !apiLoading &&
              !apiError &&
              (filterSourceRows.length > 0 || filteredRows.length > 0) && (
              <div className="min-w-0 flex-1 basis-0">
                <PortsView
                  rows={paginatedRows}
                  switchRows={filteredRows}
                  allRows={filterSourceRows}
                  switchFilters={contextFiltersForType}
                  contextFilters={contextFilters}
                  searchQuery={searchQuery}
                  onSearchQueryChange={setSearchQuery}
                  searchPlaceholder="Search service, port, protocol..."
                  onContextFilterChange={(key, values) =>
                    setContextFilters((prev) => ({
                      ...prev,
                      [key]: values,
                    }))
                  }
                  onClearContextFilters={() => setContextFilters({})}
                  onQuickFilterNavigate={handleQuickFilterNavigate}
                  hasFilters={
                    filteredRows.length !== filterSourceRows.length ||
                    hasContextFiltersApplied ||
                    searchQuery.trim().length > 0
                  }
                >
                  <div className={cn(ASSET_PANEL_CLASS, "flex flex-wrap items-center justify-between gap-3 px-4 py-3")}>
                    <div className="text-xs text-muted-foreground">
                      Showing {filteredRows.length > 0 ? startIndex + 1 : 0} to {endIndex} of {listTotal.toLocaleString()} results
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                        disabled={paginationLocked || currentPage === 1 || totalPages === 0}
                        className={cn("h-8", paginationLocked && "pointer-events-none opacity-50")}
                      >
                        <ChevronLeft className="mr-1 h-4 w-4" />
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((prev) => Math.min(Math.max(1, totalPages), prev + 1))}
                        disabled={paginationLocked || currentPage === totalPages || totalPages === 0}
                        className={cn("h-8", paginationLocked && "pointer-events-none opacity-50")}
                      >
                        Next
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </PortsView>
              </div>
            )}

            {activeType === "certificates" && (
              <div className={cn(ASSET_PANEL_CLASS, "w-full p-3 lg:hidden")}>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {sidebarItems.map((item) => {
                    const Icon = item.icon
                    const isActive = activeType === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectAssetType(item.id as AssetTypeId)}
                        className={cn(
                          "flex min-w-[108px] shrink-0 flex-col gap-1 rounded-xl border px-3 py-2 text-left transition",
                          "border-border/60 bg-card/80 hover:border-border hover:bg-muted/20",
                          isActive && "border-primary/60 bg-primary/10 ring-1 ring-primary/30",
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-medium text-foreground/90">{item.label}</span>
                          <div
                            className={cn(
                              "flex h-6 w-6 items-center justify-center rounded-md border",
                              item.accentBgClass ?? "border-primary/25 bg-primary/15",
                            )}
                          >
                            <Icon className={cn("h-3.5 w-3.5", item.accentClass ?? "text-primary")} />
                          </div>
                        </div>
                        <span className="text-base font-bold tabular-nums text-foreground">
                          {item.isLoading ? "…" : item.count.toLocaleString()}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {activeType === "certificates" && (allCertsLoading || isSwitching || apiLoading) && (
              <div className="min-w-0 flex-1 basis-0">
                <CertificatesViewSkeleton cardCount={5} />
              </div>
            )}

            {activeType === "certificates" && !pageLoading && !isSwitching && !apiLoading && apiError && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-chart-5/30 bg-chart-5/5 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-chart-5/10">
                    <AlertCircle className="h-5 w-5 text-chart-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">Error loading certificates</p>
                    <p className="text-xs text-muted-foreground">
                      {apiError || "Failed to fetch certificates. Please try again."}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "certificates" &&
              !allCertsLoading &&
              !isSwitching &&
              !apiLoading &&
              !apiError &&
              filteredRows.length === 0 &&
              filterSourceRows.length === 0 && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-border/70 bg-card/50 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/40">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">No certificates found</p>
                    <p className="text-xs text-muted-foreground">No certificate assets available yet.</p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "certificates" &&
              !allCertsLoading &&
              !isSwitching &&
              !apiLoading &&
              !apiError &&
              (filterSourceRows.length > 0 || filteredRows.length > 0) && (
              <div className="min-w-0 flex-1 basis-0">
                <CertificatesView
                  rows={paginatedRows}
                  switchRows={filteredRows}
                  allRows={filterSourceRows}
                  switchFilters={contextFiltersForType}
                  contextFilters={contextFilters}
                  searchQuery={searchQuery}
                  onSearchQueryChange={setSearchQuery}
                  searchPlaceholder="Search certificate, issuer, expiry..."
                  onContextFilterChange={(key, values) =>
                    setContextFilters((prev) => ({
                      ...prev,
                      [key]: values,
                    }))
                  }
                  onClearContextFilters={() => setContextFilters({})}
                  onQuickFilterNavigate={handleQuickFilterNavigate}
                  hasFilters={
                    filteredRows.length !== filterSourceRows.length ||
                    hasContextFiltersApplied ||
                    searchQuery.trim().length > 0
                  }
                >
                  <div className={cn(ASSET_PANEL_CLASS, "flex flex-wrap items-center justify-between gap-3 px-4 py-3")}>
                    <div className="text-xs text-muted-foreground">
                      Showing {filteredRows.length > 0 ? startIndex + 1 : 0} to {endIndex} of {listTotal.toLocaleString()} results
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                        disabled={paginationLocked || currentPage === 1 || totalPages === 0}
                        className={cn("h-8", paginationLocked && "pointer-events-none opacity-50")}
                      >
                        <ChevronLeft className="mr-1 h-4 w-4" />
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((prev) => Math.min(Math.max(1, totalPages), prev + 1))}
                        disabled={paginationLocked || currentPage === totalPages || totalPages === 0}
                        className={cn("h-8", paginationLocked && "pointer-events-none opacity-50")}
                      >
                        Next
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CertificatesView>
              </div>
            )}

            {activeType === "webAssets" && (
              <div className={cn(ASSET_PANEL_CLASS, "w-full p-3 lg:hidden")}>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {sidebarItems.map((item) => {
                    const Icon = item.icon
                    const isActive = activeType === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectAssetType(item.id as AssetTypeId)}
                        className={cn(
                          "flex min-w-[108px] shrink-0 flex-col gap-1 rounded-xl border px-3 py-2 text-left transition",
                          "border-border/60 bg-card/80 hover:border-border hover:bg-muted/20",
                          isActive && "border-primary/60 bg-primary/10 ring-1 ring-primary/30",
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-medium text-foreground/90">{item.label}</span>
                          <div
                            className={cn(
                              "flex h-6 w-6 items-center justify-center rounded-md border",
                              item.accentBgClass ?? "border-primary/25 bg-primary/15",
                            )}
                          >
                            <Icon className={cn("h-3.5 w-3.5", item.accentClass ?? "text-primary")} />
                          </div>
                        </div>
                        <span className="text-base font-bold tabular-nums text-foreground">
                          {item.isLoading ? "…" : item.count.toLocaleString()}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {activeType === "webAssets" && (allWebsitesLoading || isSwitching || apiLoading) && (
              <div className="min-w-0 flex-1 basis-0">
                <WebsitesViewSkeleton cardCount={5} />
              </div>
            )}

            {activeType === "webAssets" && !pageLoading && !isSwitching && !apiLoading && apiError && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-chart-5/30 bg-chart-5/5 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-chart-5/10">
                    <AlertCircle className="h-5 w-5 text-chart-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">Error loading websites</p>
                    <p className="text-xs text-muted-foreground">
                      {apiError || "Failed to fetch websites. Please try again."}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "webAssets" &&
              !allWebsitesLoading &&
              !isSwitching &&
              !apiLoading &&
              !apiError &&
              filteredRows.length === 0 &&
              filterSourceRows.length === 0 && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-border/70 bg-card/50 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/40">
                    <Monitor className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">No websites found</p>
                    <p className="text-xs text-muted-foreground">No website assets available yet.</p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "webAssets" &&
              !allWebsitesLoading &&
              !isSwitching &&
              !apiLoading &&
              !apiError &&
              (filterSourceRows.length > 0 || filteredRows.length > 0) && (
              <div className="min-w-0 flex-1 basis-0">
                <WebsitesView
                  rows={paginatedRows}
                  switchRows={filteredRows}
                  allRows={filterSourceRows}
                  switchFilters={contextFiltersForType}
                  contextFilters={contextFilters}
                  searchQuery={searchQuery}
                  onSearchQueryChange={setSearchQuery}
                  searchPlaceholder="Search website, domain, hosting, IP..."
                  onContextFilterChange={(key, values) =>
                    setContextFilters((prev) => ({
                      ...prev,
                      [key]: values,
                    }))
                  }
                  onClearContextFilters={() => setContextFilters({})}
                  onQuickFilterNavigate={handleQuickFilterNavigate}
                  hasFilters={
                    filteredRows.length !== filterSourceRows.length ||
                    hasContextFiltersApplied ||
                    searchQuery.trim().length > 0
                  }
                >
                  <div className={cn(ASSET_PANEL_CLASS, "flex flex-wrap items-center justify-between gap-3 px-4 py-3")}>
                    <div className="text-xs text-muted-foreground">
                      Showing {filteredRows.length > 0 ? startIndex + 1 : 0} to {endIndex} of {listTotal.toLocaleString()} results
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                        disabled={paginationLocked || currentPage === 1 || totalPages === 0}
                        className={cn("h-8", paginationLocked && "pointer-events-none opacity-50")}
                      >
                        <ChevronLeft className="mr-1 h-4 w-4" />
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((prev) => Math.min(Math.max(1, totalPages), prev + 1))}
                        disabled={paginationLocked || currentPage === totalPages || totalPages === 0}
                        className={cn("h-8", paginationLocked && "pointer-events-none opacity-50")}
                      >
                        Next
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </WebsitesView>
              </div>
            )}

            {activeType === "technologies" && (
              <div className={cn(ASSET_PANEL_CLASS, "w-full p-3 lg:hidden")}>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {sidebarItems.map((item) => {
                    const Icon = item.icon
                    const isActive = activeType === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectAssetType(item.id as AssetTypeId)}
                        className={cn(
                          "flex min-w-[108px] shrink-0 flex-col gap-1 rounded-xl border px-3 py-2 text-left transition",
                          "border-border/60 bg-card/80 hover:border-border hover:bg-muted/20",
                          isActive && "border-primary/60 bg-primary/10 ring-1 ring-primary/30",
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-medium text-foreground/90">{item.label}</span>
                          <div
                            className={cn(
                              "flex h-6 w-6 items-center justify-center rounded-md border",
                              item.accentBgClass ?? "border-primary/25 bg-primary/15",
                            )}
                          >
                            <Icon className={cn("h-3.5 w-3.5", item.accentClass ?? "text-primary")} />
                          </div>
                        </div>
                        <span className="text-base font-bold tabular-nums text-foreground">
                          {item.isLoading ? "…" : item.count.toLocaleString()}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {activeType === "technologies" && (allTechnologiesLoading || isSwitching || apiLoading) && (
              <div className="min-w-0 flex-1 basis-0">
                <TechnologiesViewSkeleton cardCount={5} />
              </div>
            )}

            {activeType === "technologies" && !pageLoading && !isSwitching && !apiLoading && apiError && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-chart-5/30 bg-chart-5/5 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-chart-5/10">
                    <AlertCircle className="h-5 w-5 text-chart-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">Error loading technologies</p>
                    <p className="text-xs text-muted-foreground">
                      {apiError || "Failed to fetch technologies. Please try again."}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "technologies" &&
              !allTechnologiesLoading &&
              !isSwitching &&
              !apiLoading &&
              !apiError &&
              filteredRows.length === 0 &&
              filterSourceRows.length === 0 && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-border/70 bg-card/50 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/40">
                    <Cpu className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">No technologies found</p>
                    <p className="text-xs text-muted-foreground">No technology assets available yet.</p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "technologies" &&
              !allTechnologiesLoading &&
              !isSwitching &&
              !apiLoading &&
              !apiError &&
              (filterSourceRows.length > 0 || filteredRows.length > 0) && (
              <div className="min-w-0 flex-1 basis-0">
                <TechnologiesView
                  rows={paginatedRows}
                  switchRows={filteredRows}
                  allRows={filterSourceRows}
                  switchFilters={contextFiltersForType}
                  contextFilters={contextFilters}
                  searchQuery={searchQuery}
                  onSearchQueryChange={setSearchQuery}
                  searchPlaceholder="Search technology, vendor, category, CPE..."
                  onContextFilterChange={(key, values) =>
                    setContextFilters((prev) => ({
                      ...prev,
                      [key]: values,
                    }))
                  }
                  onClearContextFilters={() => setContextFilters({})}
                  onQuickFilterNavigate={handleQuickFilterNavigate}
                  hasFilters={
                    filteredRows.length !== filterSourceRows.length ||
                    hasContextFiltersApplied ||
                    searchQuery.trim().length > 0
                  }
                >
                  <div className={cn(ASSET_PANEL_CLASS, "flex flex-wrap items-center justify-between gap-3 px-4 py-3")}>
                    <div className="text-xs text-muted-foreground">
                      Showing {filteredRows.length > 0 ? startIndex + 1 : 0} to {endIndex} of {listTotal.toLocaleString()} results
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                        disabled={paginationLocked || currentPage === 1 || totalPages === 0}
                        className={cn("h-8", paginationLocked && "pointer-events-none opacity-50")}
                      >
                        <ChevronLeft className="mr-1 h-4 w-4" />
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((prev) => Math.min(Math.max(1, totalPages), prev + 1))}
                        disabled={paginationLocked || currentPage === totalPages || totalPages === 0}
                        className={cn("h-8", paginationLocked && "pointer-events-none opacity-50")}
                      >
                        Next
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </TechnologiesView>
              </div>
            )}

            {activeType === "dns" && (
              <div className={cn(ASSET_PANEL_CLASS, "w-full p-3 lg:hidden")}>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {sidebarItems.map((item) => {
                    const Icon = item.icon
                    const isActive = activeType === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectAssetType(item.id as AssetTypeId)}
                        className={cn(
                          "flex min-w-[108px] shrink-0 flex-col gap-1 rounded-xl border px-3 py-2 text-left transition",
                          "border-border/60 bg-card/80 hover:border-border hover:bg-muted/20",
                          isActive && "border-primary/60 bg-primary/10 ring-1 ring-primary/30",
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-medium text-foreground/90">{item.label}</span>
                          <div
                            className={cn(
                              "flex h-6 w-6 items-center justify-center rounded-md border",
                              item.accentBgClass ?? "border-primary/25 bg-primary/15",
                            )}
                          >
                            <Icon className={cn("h-3.5 w-3.5", item.accentClass ?? "text-primary")} />
                          </div>
                        </div>
                        <span className="text-base font-bold tabular-nums text-foreground">
                          {item.isLoading ? "…" : item.count.toLocaleString()}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {activeType === "dns" && (allDnsLoading || isSwitching || apiLoading) && (
              <div className="min-w-0 flex-1 basis-0">
                <DnsViewSkeleton cardCount={5} />
              </div>
            )}

            {activeType === "dns" && !pageLoading && !isSwitching && !apiLoading && apiError && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-chart-5/30 bg-chart-5/5 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-chart-5/10">
                    <AlertCircle className="h-5 w-5 text-chart-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">Error loading DNS records</p>
                    <p className="text-xs text-muted-foreground">
                      {apiError || "Failed to fetch DNS records. Please try again."}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "dns" &&
              !allDnsLoading &&
              !isSwitching &&
              !apiLoading &&
              !apiError &&
              filteredRows.length === 0 &&
              filterSourceRows.length === 0 && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-border/70 bg-card/50 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/40">
                    <Globe className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">No DNS records found</p>
                    <p className="text-xs text-muted-foreground">No DNS assets available yet.</p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "dns" &&
              !allDnsLoading &&
              !isSwitching &&
              !apiLoading &&
              !apiError &&
              (filterSourceRows.length > 0 || filteredRows.length > 0) && (
              <div className="min-w-0 flex-1 basis-0">
                <DnsView
                  rows={paginatedRows}
                  switchRows={filteredRows}
                  allRows={filterSourceRows}
                  switchFilters={contextFiltersForType}
                  contextFilters={contextFilters}
                  searchQuery={searchQuery}
                  onSearchQueryChange={setSearchQuery}
                  searchPlaceholder="Search DNS record, type, value, TTL..."
                  onContextFilterChange={(key, values) =>
                    setContextFilters((prev) => ({
                      ...prev,
                      [key]: values,
                    }))
                  }
                  onClearContextFilters={() => setContextFilters({})}
                  onQuickFilterNavigate={handleQuickFilterNavigate}
                  hasFilters={
                    filteredRows.length !== filterSourceRows.length ||
                    hasContextFiltersApplied ||
                    searchQuery.trim().length > 0
                  }
                >
                  <div className={cn(ASSET_PANEL_CLASS, "flex flex-wrap items-center justify-between gap-3 px-4 py-3")}>
                    <div className="text-xs text-muted-foreground">
                      Showing {filteredRows.length > 0 ? startIndex + 1 : 0} to {endIndex} of {listTotal.toLocaleString()} results
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                        disabled={paginationLocked || currentPage === 1 || totalPages === 0}
                        className={cn("h-8", paginationLocked && "pointer-events-none opacity-50")}
                      >
                        <ChevronLeft className="mr-1 h-4 w-4" />
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((prev) => Math.min(Math.max(1, totalPages), prev + 1))}
                        disabled={paginationLocked || currentPage === totalPages || totalPages === 0}
                        className={cn("h-8", paginationLocked && "pointer-events-none opacity-50")}
                      >
                        Next
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </DnsView>
              </div>
            )}

            {activeType === "bins" && (
              <div className={cn(ASSET_PANEL_CLASS, "w-full p-3 lg:hidden")}>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {sidebarItems.map((item) => {
                    const Icon = item.icon
                    const isActive = activeType === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectAssetType(item.id as AssetTypeId)}
                        className={cn(
                          "flex min-w-[108px] shrink-0 flex-col gap-1 rounded-xl border px-3 py-2 text-left transition",
                          "border-border/60 bg-card/80 hover:border-border hover:bg-muted/20",
                          isActive && "border-primary/60 bg-primary/10 ring-1 ring-primary/30",
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-medium text-foreground/90">{item.label}</span>
                          <div
                            className={cn(
                              "flex h-6 w-6 items-center justify-center rounded-md border",
                              item.accentBgClass ?? "border-primary/25 bg-primary/15",
                            )}
                          >
                            <Icon className={cn("h-3.5 w-3.5", item.accentClass ?? "text-primary")} />
                          </div>
                        </div>
                        <span className="text-base font-bold tabular-nums text-foreground">
                          {item.isLoading ? "…" : item.count.toLocaleString()}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {activeType === "bins" && (allBinsLoading || isSwitching || apiLoading) && (
              <div className="min-w-0 flex-1 basis-0">
                <BinsViewSkeleton cardCount={5} />
              </div>
            )}

            {activeType === "bins" && !pageLoading && !isSwitching && !apiLoading && apiError && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-chart-5/30 bg-chart-5/5 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-chart-5/10">
                    <AlertCircle className="h-5 w-5 text-chart-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">Error loading card BINs</p>
                    <p className="text-xs text-muted-foreground">
                      {apiError || "Failed to fetch data. Please try again."}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "bins" &&
              !allBinsLoading &&
              !isSwitching &&
              !apiLoading &&
              !apiError &&
              filteredRows.length === 0 &&
              filterSourceRows.length === 0 && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-border/70 bg-card/50 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/40">
                    <CreditCard className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">No card BINs found</p>
                    <p className="text-xs text-muted-foreground">No card BIN assets available yet.</p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "bins" &&
              !allBinsLoading &&
              !isSwitching &&
              !apiLoading &&
              !apiError &&
              (filterSourceRows.length > 0 || filteredRows.length > 0) && (
              <div className="min-w-0 flex-1 basis-0">
                <BinsView
                  rows={paginatedRows}
                  switchRows={filteredRows}
                  allRows={filterSourceRows}
                  switchFilters={contextFiltersForType}
                  contextFilters={contextFilters}
                  searchQuery={searchQuery}
                  onSearchQueryChange={setSearchQuery}
                  searchPlaceholder="Search BIN, brand, issuer, country..."
                  onContextFilterChange={(key, values) =>
                    setContextFilters((prev) => ({
                      ...prev,
                      [key]: values,
                    }))
                  }
                  onClearContextFilters={() => setContextFilters({})}
                  onQuickFilterNavigate={handleQuickFilterNavigate}
                  hasFilters={
                    filteredRows.length !== filterSourceRows.length ||
                    hasContextFiltersApplied ||
                    searchQuery.trim().length > 0
                  }
                >
                  <div className={cn(ASSET_PANEL_CLASS, "flex flex-wrap items-center justify-between gap-3 px-4 py-3")}>
                    <div className="text-xs text-muted-foreground">
                      Showing {filteredRows.length > 0 ? startIndex + 1 : 0} to {endIndex} of {listTotal.toLocaleString()} results
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                        disabled={paginationLocked || currentPage === 1 || totalPages === 0}
                        className={cn("h-8", paginationLocked && "pointer-events-none opacity-50")}
                      >
                        <ChevronLeft className="mr-1 h-4 w-4" />
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((prev) => Math.min(Math.max(1, totalPages), prev + 1))}
                        disabled={paginationLocked || currentPage === totalPages || totalPages === 0}
                        className={cn("h-8", paginationLocked && "pointer-events-none opacity-50")}
                      >
                        Next
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </BinsView>
              </div>
            )}

            {activeType === "executives" && (
              <div className={cn(ASSET_PANEL_CLASS, "w-full p-3 lg:hidden")}>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {sidebarItems.map((item) => {
                    const Icon = item.icon
                    const isActive = activeType === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectAssetType(item.id as AssetTypeId)}
                        className={cn(
                          "flex min-w-[108px] shrink-0 flex-col gap-1 rounded-xl border px-3 py-2 text-left transition",
                          "border-border/60 bg-card/80 hover:border-border hover:bg-muted/20",
                          isActive && "border-primary/60 bg-primary/10 ring-1 ring-primary/30",
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-medium text-foreground/90">{item.label}</span>
                          <div
                            className={cn(
                              "flex h-6 w-6 items-center justify-center rounded-md border",
                              item.accentBgClass ?? "border-primary/25 bg-primary/15",
                            )}
                          >
                            <Icon className={cn("h-3.5 w-3.5", item.accentClass ?? "text-primary")} />
                          </div>
                        </div>
                        <span className="text-base font-bold tabular-nums text-foreground">
                          {item.isLoading ? "…" : item.count.toLocaleString()}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {activeType === "executives" && (allExecutivesLoading || isSwitching || apiLoading) && (
              <div className="min-w-0 flex-1 basis-0">
                <ExecutivesViewSkeleton cardCount={5} />
              </div>
            )}

            {activeType === "executives" && !pageLoading && !isSwitching && !apiLoading && apiError && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-chart-5/30 bg-chart-5/5 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-chart-5/10">
                    <AlertCircle className="h-5 w-5 text-chart-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">Error loading executives</p>
                    <p className="text-xs text-muted-foreground">
                      {apiError || "Failed to fetch data. Please try again."}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "executives" &&
              !allExecutivesLoading &&
              !isSwitching &&
              !apiLoading &&
              !apiError &&
              filteredRows.length === 0 &&
              filterSourceRows.length === 0 && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-border/70 bg-card/50 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/40">
                    <Users className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">No executives found</p>
                    <p className="text-xs text-muted-foreground">No executive assets available yet.</p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "executives" &&
              !allExecutivesLoading &&
              !isSwitching &&
              !apiLoading &&
              !apiError &&
              (filterSourceRows.length > 0 || filteredRows.length > 0) && (
              <div className="min-w-0 flex-1 basis-0">
                <ExecutivesView
                  rows={paginatedRows}
                  switchRows={filteredRows}
                  allRows={filterSourceRows}
                  switchFilters={contextFiltersForType}
                  contextFilters={contextFilters}
                  searchQuery={searchQuery}
                  onSearchQueryChange={setSearchQuery}
                  searchPlaceholder="Search executive, position, role..."
                  onContextFilterChange={(key, values) =>
                    setContextFilters((prev) => ({
                      ...prev,
                      [key]: values,
                    }))
                  }
                  onClearContextFilters={() => setContextFilters({})}
                  onQuickFilterNavigate={handleQuickFilterNavigate}
                  hasFilters={
                    filteredRows.length !== filterSourceRows.length ||
                    hasContextFiltersApplied ||
                    searchQuery.trim().length > 0
                  }
                >
                  <div className={cn(ASSET_PANEL_CLASS, "flex flex-wrap items-center justify-between gap-3 px-4 py-3")}>
                    <div className="text-xs text-muted-foreground">
                      Showing {filteredRows.length > 0 ? startIndex + 1 : 0} to {endIndex} of {listTotal.toLocaleString()} results
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                        disabled={paginationLocked || currentPage === 1 || totalPages === 0}
                        className={cn("h-8", paginationLocked && "pointer-events-none opacity-50")}
                      >
                        <ChevronLeft className="mr-1 h-4 w-4" />
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((prev) => Math.min(Math.max(1, totalPages), prev + 1))}
                        disabled={paginationLocked || currentPage === totalPages || totalPages === 0}
                        className={cn("h-8", paginationLocked && "pointer-events-none opacity-50")}
                      >
                        Next
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </ExecutivesView>
              </div>
            )}

            {activeType === "thirdPartyWebsites" && (
              <div className={cn(ASSET_PANEL_CLASS, "w-full p-3 lg:hidden")}>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {sidebarItems.map((item) => {
                    const Icon = item.icon
                    const isActive = activeType === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectAssetType(item.id as AssetTypeId)}
                        className={cn(
                          "flex min-w-[108px] shrink-0 flex-col gap-1 rounded-xl border px-3 py-2 text-left transition",
                          "border-border/60 bg-card/80 hover:border-border hover:bg-muted/20",
                          isActive && "border-primary/60 bg-primary/10 ring-1 ring-primary/30",
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-medium text-foreground/90">{item.label}</span>
                          <div
                            className={cn(
                              "flex h-6 w-6 items-center justify-center rounded-md border",
                              item.accentBgClass ?? "border-primary/25 bg-primary/15",
                            )}
                          >
                            <Icon className={cn("h-3.5 w-3.5", item.accentClass ?? "text-primary")} />
                          </div>
                        </div>
                        <span className="text-base font-bold tabular-nums text-foreground">
                          {item.isLoading ? "…" : item.count.toLocaleString()}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {activeType === "thirdPartyWebsites" && (allThirdPartyLoading || isSwitching || apiLoading) && (
              <div className="min-w-0 flex-1 basis-0">
                <ThirdPartyViewSkeleton cardCount={5} />
              </div>
            )}

            {activeType === "thirdPartyWebsites" && !pageLoading && !isSwitching && !apiLoading && apiError && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-chart-5/30 bg-chart-5/5 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-chart-5/10">
                    <AlertCircle className="h-5 w-5 text-chart-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">Error loading third-party websites</p>
                    <p className="text-xs text-muted-foreground">
                      {apiError || "Failed to fetch data. Please try again."}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "thirdPartyWebsites" &&
              !allThirdPartyLoading &&
              !isSwitching &&
              !apiLoading &&
              !apiError &&
              filteredRows.length === 0 &&
              filterSourceRows.length === 0 && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-border/70 bg-card/50 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/40">
                    <Monitor className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">No third-party websites found</p>
                    <p className="text-xs text-muted-foreground">No third-party website assets available yet.</p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "thirdPartyWebsites" &&
              !allThirdPartyLoading &&
              !isSwitching &&
              !apiLoading &&
              !apiError &&
              (filterSourceRows.length > 0 || filteredRows.length > 0) && (
              <div className="min-w-0 flex-1 basis-0">
                <ThirdPartyView
                  rows={paginatedRows}
                  switchRows={filteredRows}
                  allRows={filterSourceRows}
                  switchFilters={contextFiltersForType}
                  contextFilters={contextFilters}
                  searchQuery={searchQuery}
                  onSearchQueryChange={setSearchQuery}
                  searchPlaceholder="Search third-party website, domain..."
                  onContextFilterChange={(key, values) =>
                    setContextFilters((prev) => ({
                      ...prev,
                      [key]: values,
                    }))
                  }
                  onClearContextFilters={() => setContextFilters({})}
                  onQuickFilterNavigate={handleQuickFilterNavigate}
                  hasFilters={
                    filteredRows.length !== filterSourceRows.length ||
                    hasContextFiltersApplied ||
                    searchQuery.trim().length > 0
                  }
                >
                  <div className={cn(ASSET_PANEL_CLASS, "flex flex-wrap items-center justify-between gap-3 px-4 py-3")}>
                    <div className="text-xs text-muted-foreground">
                      Showing {filteredRows.length > 0 ? startIndex + 1 : 0} to {endIndex} of {listTotal.toLocaleString()} results
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                        disabled={paginationLocked || currentPage === 1 || totalPages === 0}
                        className={cn("h-8", paginationLocked && "pointer-events-none opacity-50")}
                      >
                        <ChevronLeft className="mr-1 h-4 w-4" />
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((prev) => Math.min(Math.max(1, totalPages), prev + 1))}
                        disabled={paginationLocked || currentPage === totalPages || totalPages === 0}
                        className={cn("h-8", paginationLocked && "pointer-events-none opacity-50")}
                      >
                        Next
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </ThirdPartyView>
              </div>
            )}

            {activeType === "social" && (
              <div className={cn(ASSET_PANEL_CLASS, "w-full p-3 lg:hidden")}>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {sidebarItems.map((item) => {
                    const Icon = item.icon
                    const isActive = activeType === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectAssetType(item.id as AssetTypeId)}
                        className={cn(
                          "flex min-w-[108px] shrink-0 flex-col gap-1 rounded-xl border px-3 py-2 text-left transition",
                          "border-border/60 bg-card/80 hover:border-border hover:bg-muted/20",
                          isActive && "border-primary/60 bg-primary/10 ring-1 ring-primary/30",
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-medium text-foreground/90">{item.label}</span>
                          <div
                            className={cn(
                              "flex h-6 w-6 items-center justify-center rounded-md border",
                              item.accentBgClass ?? "border-primary/25 bg-primary/15",
                            )}
                          >
                            <Icon className={cn("h-3.5 w-3.5", item.accentClass ?? "text-primary")} />
                          </div>
                        </div>
                        <span className="text-base font-bold tabular-nums text-foreground">
                          {item.isLoading ? "…" : item.count.toLocaleString()}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {activeType === "social" && (allSocialLoading || isSwitching || apiLoading) && (
              <div className="min-w-0 flex-1 basis-0">
                <SocialViewSkeleton cardCount={5} />
              </div>
            )}

            {activeType === "social" && !pageLoading && !isSwitching && !apiLoading && apiError && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-chart-5/30 bg-chart-5/5 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-chart-5/10">
                    <AlertCircle className="h-5 w-5 text-chart-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">Error loading social profiles</p>
                    <p className="text-xs text-muted-foreground">
                      {apiError || "Failed to fetch data. Please try again."}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "social" &&
              !allSocialLoading &&
              !isSwitching &&
              !apiLoading &&
              !apiError &&
              filteredRows.length === 0 &&
              filterSourceRows.length === 0 && (
              <div className="min-w-0 flex-1 basis-0 rounded-2xl border border-border/70 bg-card/50 py-16 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/40">
                    <Users className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">No social profiles found</p>
                    <p className="text-xs text-muted-foreground">No social media assets available yet.</p>
                  </div>
                </div>
              </div>
            )}

            {activeType === "social" &&
              !allSocialLoading &&
              !isSwitching &&
              !apiLoading &&
              !apiError &&
              (filterSourceRows.length > 0 || filteredRows.length > 0) && (
              <div className="min-w-0 flex-1 basis-0">
                <SocialView
                  rows={paginatedRows}
                  switchRows={filteredRows}
                  allRows={filterSourceRows}
                  switchFilters={contextFiltersForType}
                  contextFilters={contextFilters}
                  searchQuery={searchQuery}
                  onSearchQueryChange={setSearchQuery}
                  searchPlaceholder="Search account, platform, verification..."
                  onContextFilterChange={(key, values) =>
                    setContextFilters((prev) => ({
                      ...prev,
                      [key]: values,
                    }))
                  }
                  onClearContextFilters={() => setContextFilters({})}
                  onQuickFilterNavigate={handleQuickFilterNavigate}
                  hasFilters={
                    filteredRows.length !== filterSourceRows.length ||
                    hasContextFiltersApplied ||
                    searchQuery.trim().length > 0
                  }
                >
                  <div className={cn(ASSET_PANEL_CLASS, "flex flex-wrap items-center justify-between gap-3 px-4 py-3")}>
                    <div className="text-xs text-muted-foreground">
                      Showing {filteredRows.length > 0 ? startIndex + 1 : 0} to {endIndex} of {listTotal.toLocaleString()} results
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                        disabled={paginationLocked || currentPage === 1 || totalPages === 0}
                        className={cn("h-8", paginationLocked && "pointer-events-none opacity-50")}
                      >
                        <ChevronLeft className="mr-1 h-4 w-4" />
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((prev) => Math.min(Math.max(1, totalPages), prev + 1))}
                        disabled={paginationLocked || currentPage === totalPages || totalPages === 0}
                        className={cn("h-8", paginationLocked && "pointer-events-none opacity-50")}
                      >
                        Next
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </SocialView>
              </div>
            )}

            {activeType !== "domains" &&
              activeType !== "hosts" &&
              activeType !== "ips" &&
              activeType !== "portsServices" &&
              activeType !== "certificates" &&
              activeType !== "webAssets" &&
              activeType !== "technologies" &&
              activeType !== "dns" &&
              activeType !== "bins" &&
              activeType !== "executives" &&
              activeType !== "thirdPartyWebsites" &&
              activeType !== "social" && (
            <div className="assets-domains-shell min-w-0 w-full flex-1 space-y-5">
              <div className={cn(ASSET_PANEL_CLASS, "p-3 lg:hidden")}>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {sidebarItems.map((item) => {
                    const Icon = item.icon
                    const isActive = activeType === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectAssetType(item.id as AssetTypeId)}
                        className={cn(
                          "flex min-w-[108px] shrink-0 flex-col gap-1 rounded-xl border px-3 py-2 text-left transition",
                          "border-border/60 bg-card/80 hover:border-border hover:bg-muted/20",
                          isActive && "border-primary/60 bg-primary/10 ring-1 ring-primary/30",
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-medium text-foreground/90">{item.label}</span>
                          <div
                            className={cn(
                              "flex h-6 w-6 items-center justify-center rounded-md border",
                              item.accentBgClass ?? "border-primary/25 bg-primary/15",
                            )}
                          >
                            <Icon className={cn("h-3.5 w-3.5", item.accentClass ?? "text-primary")} />
                          </div>
                        </div>
                        <span className="text-base font-bold tabular-nums text-foreground">
                          {item.isLoading ? "…" : item.count.toLocaleString()}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <Card className={cn("overflow-hidden", ASSET_PANEL_CLASS)}>
              <CardHeader className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 py-4">
                <div>
                  <CardTitle className="text-lg">{activeTypeLabel}</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Showing {filteredRows.length.toLocaleString()} of {totalFromApi.toLocaleString()} assets
                    <span className="ml-2">
                      (Page {currentPage} of {Math.max(1, totalPages)})
                    </span>
                  </p>
                </div>
                <div className="text-xs text-muted-foreground">
                  {pageLoading || isSwitching || apiLoading ? "Updating inventory..." : apiError ? "Error loading data" : "Live data snapshot"}
                </div>
              </CardHeader>
              <CardContent className="p-2">
                <div className="max-h-[620px] overflow-auto">
                  <TooltipProvider>
                    <Table className={cn(
                      "border-separate border-spacing-y-2 w-full",
                      "table-fixed"
                    )}>
                      <TableHeader className="sticky top-0 z-10 bg-card/95 backdrop-blur">
                        <TableRow>
                          {canManageAssetTags && (
                            <TableHead className="w-[48px] min-w-[48px]">
                              <Checkbox
                                checked={allPageSelected ? true : somePageSelected ? "indeterminate" : false}
                                onCheckedChange={toggleSelectAllFiltered}
                                onClick={(event) => event.stopPropagation()}
                              />
                            </TableHead>
                          )}
                          {activeColumns.map((column) => (
                            <TableHead
                              key={column.key}
                              className={cn(
                                "text-xs font-semibold uppercase tracking-wide text-muted-foreground",
                                column.key === "attributes"
                                  ? "w-auto"
                                  : column.className,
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
                        {(pageLoading || isSwitching || apiLoading) &&
                          Array.from({ length: 6 }).map((_, rowIndex) => (
                            <TableRow key={`skeleton-${rowIndex}`} className="group">
                              {canManageAssetTags && (
                                <TableCell className="bg-muted/20 px-2 py-4 rounded-l-2xl group-hover:bg-muted/40">
                                  <Skeleton className="h-4 w-4 rounded" />
                                </TableCell>
                              )}
                              {activeColumns.map((column, colIndex) => (
                                <TableCell
                                  key={column.key}
                                  className={cn(
                                    "bg-muted/20 px-4 py-4",
                                    colIndex === 0 && !canManageAssetTags && "rounded-l-2xl",
                                    column.className,
                                    "group-hover:bg-muted/30",
                                  )}
                                >
                                  <Skeleton className="h-4 w-full" />
                                </TableCell>
                              ))}
                              <TableCell className="bg-muted/20 px-4 py-4 text-right rounded-r-2xl group-hover:bg-muted/40">
                                <Skeleton className="ml-auto h-8 w-8 rounded-full" />
                              </TableCell>
                            </TableRow>
                          ))}
                        {!pageLoading && !isSwitching && !apiLoading && apiError && (
                          <TableRow>
                            <TableCell colSpan={activeColumns.length + (canManageAssetTags ? 2 : 1)} className="py-16 text-center">
                              <div className="flex flex-col items-center gap-3 text-muted-foreground">
                                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-chart-5/10">
                                  <AlertCircle className="h-5 w-5 text-chart-5" />
                                </div>
                                <div>
                                  <p className="text-sm font-medium text-foreground">Error loading assets</p>
                                  <p className="text-xs text-muted-foreground">
                                    {apiError || "Failed to fetch assets. Please try again."}
                                  </p>
                                </div>
                              </div>
                            </TableCell>
                          </TableRow>
                        )}
                        {!isSwitching && !apiLoading && !apiError && filteredRows.length === 0 && activeRows.length === 0 && (
                          <TableRow>
                            <TableCell colSpan={activeColumns.length + (canManageAssetTags ? 2 : 1)} className="py-16 text-center">
                              <div className="flex flex-col items-center gap-3 text-muted-foreground">
                                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/40">
                                  <FileSearch className="h-5 w-5" />
                                </div>
                                <div>
                                  <p className="text-sm font-medium text-foreground">No assets found</p>
                                  <p className="text-xs text-muted-foreground">
                                    No {assetTypeMeta[activeType].label.toLowerCase()} assets available.{" "}
                                    <Link href="/cubesight/assets/new" className="text-primary hover:underline">
                                      Add your first asset
                                    </Link>
                                    {" "}to get started.
                                  </p>
                                </div>
                              </div>
                            </TableCell>
                          </TableRow>
                        )}
                        {!pageLoading && !isSwitching && !apiLoading && !apiError && filteredRows.length === 0 && activeRows.length > 0 && (
                          <TableRow>
                            <TableCell colSpan={activeColumns.length + (canManageAssetTags ? 2 : 1)} className="py-16 text-center">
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
                        {!pageLoading && !isSwitching && !apiLoading && !apiError &&
                          paginatedRows.map((row) => (
                            <AssetTableRow
                              key={row.id}
                              row={row}
                              activeColumns={activeColumns}
                              activeType={activeType}
                              onRowClick={handleRowClick}
                              onDeleteClick={handleDeleteClick}
                              onRequestRemovalClick={handleRequestRemovalClick}
                              onQuickFilterNavigate={handleQuickFilterNavigate}
                              canEdit={canEditAsset}
                              canDelete={canRemoveAsset}
                              canRequestRemoval={canRequestAssetAddition}
                              canSelect={canManageAssetTags}
                              isSelected={selectedAssetIds.includes(row.id)}
                              onToggleSelection={toggleAssetSelection}
                              router={router}
                            />
                          ))}
                      </TableBody>
                    </Table>
                  </TooltipProvider>
                </div>
                <div className="flex items-center justify-between border-t border-border/70 px-4 py-3">
                  <div className="text-xs text-muted-foreground">
                    Showing {hasFilteredRows && totalFromApi > 0 ? startIndex + 1 : 0} to {hasFilteredRows ? endIndex : 0} of {totalFromApi.toLocaleString()} results
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                      disabled={paginationLocked || currentPage === 1 || totalPages === 0}
                      className={cn("h-8", paginationLocked && "opacity-50 pointer-events-none")}
                    >
                      <ChevronLeft className="mr-1 h-4 w-4" />
                      Previous
                    </Button>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: Math.min(5, Math.max(1, totalPages)) }, (_, i) => {
                        const pagesToShow = Math.max(1, totalPages)
                        let pageNum: number
                        if (pagesToShow <= 5) {
                          pageNum = i + 1
                        } else if (currentPage <= 3) {
                          pageNum = i + 1
                        } else if (currentPage >= pagesToShow - 2) {
                          pageNum = pagesToShow - 4 + i
                        } else {
                          pageNum = currentPage - 2 + i
                        }
                        return (
                          <Button
                            key={pageNum}
                            variant={currentPage === pageNum ? "default" : "outline"}
                            size="sm"
                            onClick={() => setCurrentPage(pageNum)}
                            disabled={paginationLocked || totalPages === 0}
                            className={cn("h-8 w-8 p-0", paginationLocked && "opacity-50 pointer-events-none")}
                          >
                            {pageNum}
                          </Button>
                        )
                      })}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(prev => Math.min(Math.max(1, totalPages), prev + 1))}
                      disabled={paginationLocked || currentPage === totalPages || totalPages === 0}
                      className={cn("h-8", paginationLocked && "opacity-50 pointer-events-none")}
                    >
                      Next
                      <ChevronRight className="ml-1 h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
            </div>
            )}
          </div>
        </main>
      </div>

      {selectedAsset &&
        activeType !== "domains" &&
        activeType !== "ips" &&
        activeType !== "portsServices" &&
        activeType !== "certificates" &&
        activeType !== "webAssets" &&
        activeType !== "technologies" &&
        activeType !== "dns" &&
        activeType !== "bins" &&
        activeType !== "executives" &&
        activeType !== "thirdPartyWebsites" &&
        activeType !== "social" && (
        <AssetDetailDrawer
          asset={selectedAsset}
          assetType={activeType}
          onClose={handleCloseDrawer}
          getTagColor={(tag) => tagColorByName.get(tag) || FALLBACK_TAG_COLORS[0]}
          ipsList={Array.isArray(ipsRes?.data) ? ipsRes.data : undefined}
          portsList={Array.isArray(portsServicesRes?.data) ? portsServicesRes.data : undefined}
          assetListsByType={{
            domains: Array.isArray(domainsRes?.data) ? domainsRes.data : [],
            hosts: Array.isArray(hostsRes?.data) ? hostsRes.data : [],
            ips: Array.isArray(ipsRes?.data) ? ipsRes.data : [],
            portsServices: Array.isArray(portsServicesRes?.data) ? portsServicesRes.data : [],
            certificates: Array.isArray(certificatesRes?.data) ? certificatesRes.data : [],
            webAssets: Array.isArray(webAssetsRes?.data) ? webAssetsRes.data : [],
            technologies: Array.isArray(technologiesRes?.data) ? technologiesRes.data : [],
            dns: Array.isArray(dnsRes?.data) ? dnsRes.data : [],
            bins: Array.isArray(binsRes?.data) ? binsRes.data : [],
            executives: Array.isArray(executivesRes?.data) ? executivesRes.data : [],
            thirdPartyWebsites: Array.isArray(thirdPartyWebsitesRes?.data) ? thirdPartyWebsitesRes.data : [],
            social: Array.isArray(socialRes?.data) ? socialRes.data : [],
          }}
        />
      )}
      
      <DeleteConfirmationModal
        isOpen={deleteModalOpen}
        onClose={handleDeleteCancel}
        onConfirm={handleDeleteConfirm}
        title="Delete Asset"
        description={`Are you sure you want to delete this asset? This action cannot be undone.`}
        itemName={assetToDelete?.name}
        isLoading={isDeleting}
        error={deleteError}
      />

      <Dialog open={requestAdditionOpen} onOpenChange={setRequestAdditionOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Request asset addition</DialogTitle>
            <DialogDescription>
              Submit a request to add an asset. It will be reviewed and added by your administrator.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="request-domain">Domain name</Label>
              <Input
                id="request-domain"
                value={requestAdditionDomain}
                onChange={(e) => setRequestAdditionDomain(e.target.value)}
                placeholder="example.com"
              />
            </div>
            {showRequestAdditionOrgDropdown && organizationsForRequestAddition.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="request-org">Organization</Label>
                <Select value={requestAdditionOrgId} onValueChange={setRequestAdditionOrgId}>
                  <SelectTrigger id="request-org">
                    <SelectValue placeholder="Select organization" />
                  </SelectTrigger>
                  <SelectContent>
                    {organizationsForRequestAddition.map((org) => (
                      <SelectItem key={org.id} value={String(org.id)}>
                        {org.name || org.id}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {requestAdditionError && (
              <p className="text-sm text-destructive">{requestAdditionError}</p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRequestAdditionOpen(false)}>Cancel</Button>
            <Button onClick={handleRequestAdditionSubmit} disabled={requestAdditionSubmitting}>
              {requestAdditionSubmitting ? "Submitting…" : "Submit request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={requestRemovalOpen} onOpenChange={(open) => { if (!open) { setRequestRemovalOpen(false); setAssetToRequestRemoval(null); setRequestRemovalError(null); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Request asset removal</DialogTitle>
            <DialogDescription>
              Submit a request to remove this asset. The request will require approval before the asset is removed.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            {assetToRequestRemoval && (
              <p className="text-sm text-muted-foreground">
                Asset: <span className="font-medium text-foreground">{assetToRequestRemoval.name}</span>
              </p>
            )}
            {requestRemovalError && (
              <p className="mt-2 text-sm text-destructive">{requestRemovalError}</p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setRequestRemovalOpen(false); setAssetToRequestRemoval(null); }}>Cancel</Button>
            <Button onClick={handleRequestRemovalConfirm} disabled={requestRemovalSubmitting}>
              {requestRemovalSubmitting ? "Submitting…" : "Submit request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function FilterMultiSelect({
  label,
  options,
  selectedValues,
  onChange,
  buttonClassName,
}: {
  label: string
  options: string[]
  selectedValues: string[]
  onChange: (values: string[]) => void
  buttonClassName?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")

  const filteredOptions = useMemo(() => {
    if (!query.trim()) return options
    const token = query.trim().toLowerCase()
    return options.filter((option) => option.toLowerCase().includes(token))
  }, [options, query])

  const selectedSet = useMemo(() => new Set(selectedValues), [selectedValues])

  const toggleValue = useCallback(
    (value: string) => {
      if (selectedSet.has(value)) {
        onChange(selectedValues.filter((item) => item !== value))
        return
      }
      onChange([...selectedValues, value])
    },
    [onChange, selectedSet, selectedValues],
  )

  const clearSelection = useCallback(
    (event: React.MouseEvent | React.KeyboardEvent) => {
      event.stopPropagation()
      onChange([])
    },
    [onChange],
  )

  const summary =
    selectedValues.length === 0
      ? label
      : selectedValues.length === 1
        ? selectedValues[0]
        : `${selectedValues[0]} +${selectedValues.length - 1}`

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className={cn("h-9 min-w-[200px] justify-between gap-2", buttonClassName)}>
          <span className={cn("truncate text-left", selectedValues.length === 0 && "text-muted-foreground")}>
            {summary}
          </span>
          <div className="flex items-center gap-1">
            {selectedValues.length > 0 && (
              <span
                role="button"
                tabIndex={0}
                className="rounded-sm p-0.5 text-muted-foreground transition hover:text-foreground"
                onClick={clearSelection}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault()
                    clearSelection(event)
                  }
                }}
              >
                <X className="h-3.5 w-3.5" />
              </span>
            )}
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          </div>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[280px] p-0">
        <Command>
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder={`Search ${label.toLowerCase()}...`}
          />
          <CommandList>
            <CommandEmpty>No values found.</CommandEmpty>
            <CommandGroup>
              {filteredOptions.map((option) => (
                <CommandItem
                  key={option}
                  value={option}
                  onSelect={() => toggleValue(option)}
                  className="justify-between"
                >
                  <span className="truncate">{option}</span>
                  {selectedSet.has(option) && <Check className="h-4 w-4 text-primary" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

// Memoized table row component for performance
const AssetTableRow = React.memo(({
  row,
  activeColumns,
  activeType,
  onRowClick,
  onDeleteClick,
  onRequestRemovalClick,
  onQuickFilterNavigate,
  canEdit,
  canDelete,
  canRequestRemoval,
  canSelect,
  isSelected,
  onToggleSelection,
  router,
}: {
  row: AssetRow
  activeColumns: ColumnDef[]
  activeType: AssetTypeId
  onRowClick: (row: AssetRow) => void
  onDeleteClick: (assetId: string, assetName: string) => void
  onRequestRemovalClick: (assetId: string, assetName: string, rowOrganizationId?: number) => void
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
  canEdit: boolean
  canDelete: boolean
  canRequestRemoval: boolean
  canSelect: boolean
  isSelected: boolean
  onToggleSelection: (assetId: string) => void
  router: ReturnType<typeof useRouter>
}) => {

  const handleViewClick = useCallback((event: React.MouseEvent) => {
    event.stopPropagation()
    onRowClick(row)
  }, [onRowClick, row])

  const handleEditClick = useCallback((event: React.MouseEvent) => {
    event.stopPropagation()
    router.push(`/cubesight/assets/${row.id}/edit?type=${activeType}`)
  }, [router, row.id, activeType])

  const handleDeleteClick = useCallback((event: React.MouseEvent) => {
    event.stopPropagation()
    onDeleteClick(row.id, row.name)
  }, [onDeleteClick, row.id, row.name])

  const handleRequestRemovalClick = useCallback((event: React.MouseEvent) => {
    event.stopPropagation()
    const rowOrganizationId = (row as any).organizationId ?? ((row as any).orgId != null ? Number((row as any).orgId) : undefined)
    onRequestRemovalClick(row.id, row.name, rowOrganizationId)
  }, [onRequestRemovalClick, row.id, row.name, row])

  return (
    <TableRow
      className="group cursor-pointer transition"
      onClick={() => onRowClick(row)}
    >
      {canSelect && (
        <TableCell
          className="bg-muted/20 px-2 py-4 align-top rounded-l-2xl transition group-hover:bg-muted/40"
          onClick={(event) => event.stopPropagation()}
        >
          <Checkbox
            checked={isSelected}
            onCheckedChange={() => onToggleSelection(row.id)}
          />
        </TableCell>
      )}
      {activeColumns.map((column, index) => (
        <TableCell
          key={column.key}
          className={cn(
            "bg-muted/20 px-3 sm:px-4 py-4 align-top text-sm transition group-hover:bg-muted/40",
            index === 0 && !canSelect && "rounded-l-2xl",
            column.key === "attributes" 
              ? "w-auto min-w-0 max-w-none overflow-hidden" 
              : column.className,
            "overflow-hidden"
          )}
          style={column.key === "attributes" ? { maxWidth: "100%", overflow: "hidden" } : { maxWidth: column.className?.match(/w-\[(\d+)px\]/)?.[1] ? `${column.className.match(/w-\[(\d+)px\]/)?.[1]}px` : undefined }}
        >
          <div className={cn(
            column.key === "attributes" ? "min-w-0 w-full overflow-hidden" : "",
            "min-w-0 overflow-hidden"
          )}>
            {renderCell(row, column.key, activeType, onQuickFilterNavigate)}
          </div>
        </TableCell>
      ))}
      <TableCell className="bg-muted/20 px-4 py-4 text-right rounded-r-2xl transition group-hover:bg-muted/40">
        <div className="flex justify-end gap-1 opacity-0 transition group-hover:opacity-100">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={handleViewClick}
              >
                <Eye className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>View Details</TooltipContent>
          </Tooltip>
          <DropdownMenu>
            <Tooltip>
              <TooltipTrigger asChild>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
              </TooltipTrigger>
              <TooltipContent>Actions</TooltipContent>
            </Tooltip>
            <DropdownMenuContent align="end">
              {canEdit && (
                <DropdownMenuItem onClick={handleEditClick}>
                  <Edit className="mr-2 h-4 w-4" />
                  Edit
                </DropdownMenuItem>
              )}
              {canRequestRemoval && (
                <DropdownMenuItem onClick={handleRequestRemovalClick}>
                  Request removal
                </DropdownMenuItem>
              )}
              {canDelete && (
                <DropdownMenuItem
                  onClick={handleDeleteClick}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </TableCell>
    </TableRow>
  )
}, (prevProps, nextProps) => {
  // Custom comparison function for better memoization
  return (
    prevProps.row.id === nextProps.row.id &&
    prevProps.activeType === nextProps.activeType &&
    prevProps.activeColumns.length === nextProps.activeColumns.length &&
    prevProps.canEdit === nextProps.canEdit &&
    prevProps.canDelete === nextProps.canDelete &&
    prevProps.canRequestRemoval === nextProps.canRequestRemoval &&
    prevProps.canSelect === nextProps.canSelect &&
    prevProps.isSelected === nextProps.isSelected
  )
})

function renderCell(
  row: AssetRow,
  key: string,
  activeType: AssetTypeId,
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void,
) {
  const identityTarget =
    activeType === "domains"
      ? ({ targetType: "hosts", filterKey: "domain", value: row.name } as const)
      : activeType === "hosts"
        ? ({ targetType: "hosts", filterKey: "hostname", value: row.name } as const)
        : activeType === "ips"
          ? ({ targetType: "portsServices", filterKey: "ip", value: row.name } as const)
          : null

  if (key === "identity") {
    const meta = assetTypeMeta[activeType]
    const secondary = getSecondaryIdentifier(activeType, row)
    const badges = getInlineBadges(row)
    const Icon = meta.icon
    return (
      <div className="flex items-start gap-2 sm:gap-3">
        <div className="mt-0.5 flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-muted/30 text-muted-foreground">
          <Icon className="h-4 w-4" />
        </div>
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {identityTarget ? (
              <button
                type="button"
                className="text-left text-sm font-semibold text-foreground break-words hover:text-primary hover:underline"
                onClick={(event) => {
                  event.stopPropagation()
                  onQuickFilterNavigate(identityTarget.targetType, identityTarget.filterKey, identityTarget.value)
                }}
              >
                {row.name}
              </button>
            ) : (
              <span className="text-sm font-semibold text-foreground break-words">{row.name}</span>
            )}
            <Badge variant="outline" className="border-primary/40 bg-primary/10 text-[10px] uppercase text-primary shrink-0">
              {meta.label}
            </Badge>
          </div>
          {secondary && <p className="text-xs leading-4 text-muted-foreground break-words">{secondary}</p>}
          {badges.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              {badges.map((badge) => (
                <Badge
                  key={badge.label}
                  variant="outline"
                  className={cn(
                    "border px-2 py-0 text-[10px] uppercase shrink-0",
                    badge.tone === "danger" && "border-chart-5/40 text-chart-5",
                    badge.tone === "warning" && "border-chart-4/40 text-chart-4",
                    badge.tone === "info" && "border-chart-2/40 text-chart-2",
                    badge.tone === "success" && "border-primary/40 text-primary",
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
    const isCertificates = activeType === "certificates"
    return (
      <div className={cn(
        "flex flex-wrap w-full overflow-hidden",
        isCertificates ? "gap-2 sm:gap-3" : "gap-6"
      )}>
        {groups.map((group, index) => (
          <div
            key={`${group.title}-${index}-${row.id}`}
            className={cn(
              "space-y-1 min-w-0 overflow-hidden",
              isCertificates 
                ? "w-full sm:w-[calc(50%-0.375rem)] sm:max-w-[calc(50%-0.375rem)] shrink-0" 
                : "min-w-[140px] flex-1",
              index > 0 && "border-l border-border/50 pl-2 sm:pl-3"
            )}
            style={isCertificates ? { 
              flexBasis: "calc(50% - 0.375rem)",
              maxWidth: "calc(50% - 0.375rem)",
              minWidth: 0,
              overflow: "hidden"
            } : undefined}
          >
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground whitespace-nowrap truncate">{group.title}</p>
            <div className="space-y-1 min-w-0 w-full overflow-hidden">
              {group.items.map((item) => (
                <div 
                  key={`${item.label}-${item.value}`} 
                  className="text-sm text-foreground/90 min-w-0 w-full overflow-hidden"
                >
                  <span className="text-xs text-muted-foreground whitespace-nowrap inline-block">{item.label}:</span>{" "}
                  <span className="break-all break-words overflow-wrap-anywhere word-break-break-all inline-block max-w-full">{item.value}</span>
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
            ? "border-muted-foreground/40 bg-muted/40 text-muted-foreground"
            : "border-rose-500/40 bg-rose-500/10 text-rose-300"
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
          ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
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
    return <span className="text-sm text-muted-foreground">{formatDate(row.lastSeen)}</span>
  }
  if (key === "organization") {
    const org = typeof row.organization === "string" ? row.organization : ""
    if (!org || org.trim() === "") return <span className="text-sm text-muted-foreground">-</span>
    return (
      <span className="text-sm font-semibold text-foreground truncate block max-w-full" title={org}>
        {org}
      </span>
    )
  }
  if (key === "organizationId") {
    const orgId = (row as any).organizationId ?? (row as any).orgId
    const display = orgId != null && orgId !== "" ? String(orgId) : "-"
    return <span className="text-sm text-foreground font-mono">{display}</span>
  }
  if (key === "creationDate") {
    const creationDate = typeof row.creationDate === "string" ? row.creationDate : ""
    return <span className="text-sm text-foreground">{creationDate ? formatDate(creationDate) : "-"}</span>
  }
  if (key === "asset") {
    const asset = typeof (row as any).asset === "string" ? (row as any).asset : ""
    const host = typeof (row as any).host === "string" ? (row as any).host : ""
    const display = asset || host || "-"
    if (display === "-") return <span className="text-sm text-muted-foreground">-</span>
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className="text-left text-xs text-foreground truncate block max-w-full font-mono hover:text-primary hover:underline"
            onClick={(event) => {
              event.stopPropagation()
              onQuickFilterNavigate("portsServices", "hostname", display)
            }}
          >
            {display}
          </button>
        </TooltipTrigger>
        <TooltipContent>
          <p className="max-w-xs break-words font-mono">{display}</p>
        </TooltipContent>
      </Tooltip>
    )
  }
  if (key === "resolvedHostnames") {
    const hostnames = Array.isArray((row as any).hostnames) ? (row as any).hostnames : []
    const single = typeof (row as any).hostname === "string" ? (row as any).hostname : ""
    const list = hostnames.length > 0 ? hostnames : (single ? [single] : [])
    const display = list.map((h: any) => (typeof h === "string" ? h : h?.hostname || String(h))).filter(Boolean).join(", ") || "-"
    if (display === "-") return <span className="text-sm text-muted-foreground">-</span>
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="text-xs text-foreground truncate block max-w-full">{display}</span>
        </TooltipTrigger>
        <TooltipContent>
          <p className="max-w-xs break-words">{display}</p>
        </TooltipContent>
      </Tooltip>
    )
  }
  if (key === "registrar") {
    const registrar = typeof row.registrar === "string" ? row.registrar : ""
    if (!registrar) return <span className="text-sm text-muted-foreground">-</span>
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="text-sm text-foreground truncate block max-w-full">{registrar}</span>
        </TooltipTrigger>
        {registrar.length > 20 && (
          <TooltipContent>
            <p className="max-w-xs break-words">{registrar}</p>
          </TooltipContent>
        )}
      </Tooltip>
    )
  }
  if (key === "dnsProvider") {
    const dnsProvider = typeof row.dnsProvider === "string" ? row.dnsProvider : ""
    if (!dnsProvider) return <span className="text-sm text-muted-foreground">-</span>
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="text-xs text-foreground truncate block max-w-full font-mono">{dnsProvider}</span>
        </TooltipTrigger>
        {dnsProvider.length > 20 && (
          <TooltipContent>
            <p className="max-w-xs break-words font-mono">{dnsProvider}</p>
          </TooltipContent>
        )}
      </Tooltip>
    )
  }
  if (key === "tld") {
    const tld = typeof row.tld === "string" ? row.tld : ""
    return <span className="text-sm text-foreground uppercase">{tld || "-"}</span>
  }
  if (key === "expiryStatus") {
    const expiryStatus = typeof row.expiryStatus === "string" ? row.expiryStatus : ""
    const isExpired = expiryStatus === "Expired"
    const badgeVariant = isExpired 
      ? "border-chart-5/40 bg-chart-5/10 text-chart-5"
      : expiryStatus === "Active"
        ? "border-primary/40 bg-primary/10 text-primary"
        : "border-muted-foreground/40 bg-muted/40 text-muted-foreground"
    return (
      <Badge variant="outline" className={badgeVariant}>
        {expiryStatus || "-"}
      </Badge>
    )
  }
  if (key === "domainStatus") {
    const domainStatus = typeof row.domainStatus === "string" ? row.domainStatus : row.status || ""
    if (!domainStatus) return <span className="text-sm text-muted-foreground">-</span>
    
    // Handle comma-separated statuses - take the first one and normalize
    const firstStatus = domainStatus.split(",")[0].trim()
    const normalized = firstStatus.toLowerCase()
    
    // Map common domain statuses to display values
    let displayStatus = firstStatus
    if (normalized.includes("active") || normalized.includes("ok")) {
      displayStatus = "Active"
    } else if (normalized.includes("expired") || normalized.includes("expire")) {
      displayStatus = "Expired"
    } else if (normalized.includes("pending") || normalized.includes("transfer")) {
      displayStatus = "Pending"
    } else if (normalized.includes("client") || normalized.includes("server")) {
      // For statuses like "clientdeleteprohibited", show a shortened version
      displayStatus = normalized.includes("delete") ? "Locked" : "Protected"
    }
    
    const badgeVariant = normalized.includes("active") || normalized.includes("ok") || normalized.includes("managed")
      ? "border-primary/40 bg-primary/10 text-primary"
      : normalized.includes("expired") || normalized.includes("expire")
        ? "border-chart-5/40 bg-chart-5/10 text-chart-5"
        : normalized.includes("pending") || normalized.includes("monitoring")
          ? "border-chart-4/40 bg-chart-4/10 text-chart-4"
          : "border-muted-foreground/40 bg-muted/40 text-muted-foreground"
    
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant="outline" className={cn(badgeVariant, "max-w-full truncate")}>
            {displayStatus}
          </Badge>
        </TooltipTrigger>
        {domainStatus !== displayStatus && (
          <TooltipContent>
            <p className="max-w-xs break-words">{domainStatus}</p>
          </TooltipContent>
        )}
      </Tooltip>
    )
  }
  if (key === "expirationDate") {
    const expirationDate = typeof row.expirationDate === "string" ? row.expirationDate : ""
    return <span className="text-sm text-foreground">{expirationDate ? formatDate(expirationDate) : "-"}</span>
  }
  if (key === "domain") {
    const domain = typeof row.domain === "string" ? row.domain : ""
    if (!domain || domain.trim() === "") return <span className="text-sm text-muted-foreground">-</span>
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className="text-left text-sm text-foreground truncate block max-w-full hover:text-primary hover:underline"
            onClick={(event) => {
              event.stopPropagation()
              onQuickFilterNavigate("hosts", "domain", domain)
            }}
          >
            {domain}
          </button>
        </TooltipTrigger>
        {domain.length > 20 && (
          <TooltipContent>
            <p className="max-w-xs break-words">{domain}</p>
          </TooltipContent>
        )}
      </Tooltip>
    )
  }
  if (key === "resolvedIp") {
    const resolvedIp = typeof row.resolvedIp === "string" ? row.resolvedIp : typeof row.ip === "string" ? row.ip : ""
    if (!resolvedIp || resolvedIp.trim() === "") return <span className="text-sm text-muted-foreground">-</span>
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className="text-left text-xs text-foreground truncate block max-w-full font-mono hover:text-primary hover:underline"
            onClick={(event) => {
              event.stopPropagation()
              onQuickFilterNavigate("hosts", "ip", resolvedIp)
            }}
          >
            {resolvedIp}
          </button>
        </TooltipTrigger>
        <TooltipContent>
          <p className="max-w-xs break-words font-mono">{resolvedIp}</p>
        </TooltipContent>
      </Tooltip>
    )
  }
  if (key === "isResolvable") {
    const isResolvable = typeof row.isResolvable === "string" ? row.isResolvable : ""
    if (!isResolvable || isResolvable.trim() === "") return <span className="text-sm text-muted-foreground">-</span>
    const badgeVariant = isResolvable === "Yes"
      ? "border-primary/40 bg-primary/10 text-primary"
      : isResolvable === "No"
        ? "border-chart-5/40 bg-chart-5/10 text-chart-5"
        : "border-muted-foreground/40 bg-muted/40 text-muted-foreground"
    return (
      <Badge variant="outline" className={badgeVariant}>
        {isResolvable}
      </Badge>
    )
  }
  if (key === "httpStatus") {
    const httpStatus = typeof row.httpStatus === "string" ? row.httpStatus : ""
    if (!httpStatus || httpStatus.trim() === "") return <span className="text-sm text-muted-foreground">-</span>
    const statusCode = parseInt(httpStatus)
    const badgeVariant = statusCode >= 200 && statusCode < 300
      ? "border-primary/40 bg-primary/10 text-primary"
      : statusCode >= 300 && statusCode < 400
        ? "border-chart-4/40 bg-chart-4/10 text-chart-4"
        : statusCode >= 400
          ? "border-chart-5/40 bg-chart-5/10 text-chart-5"
          : "border-muted-foreground/40 bg-muted/40 text-muted-foreground"
    return (
      <Badge variant="outline" className={badgeVariant}>
        {httpStatus}
      </Badge>
    )
  }
  if (key === "discoverySource") {
    // Check both discoverySource (string) and discoverySources (array)
    let discoverySource = typeof row.discoverySource === "string" ? row.discoverySource : ""
    if (!discoverySource || discoverySource.trim() === "") {
      // Try to get from array if string is empty
      const discoverySources = Array.isArray(row.discoverySources) ? row.discoverySources : []
      if (discoverySources.length > 0) {
        discoverySource = discoverySources.map((s: any) => typeof s === 'string' ? s : JSON.stringify(s)).join(", ")
      }
    }
    if (!discoverySource || discoverySource.trim() === "") return <span className="text-sm text-muted-foreground">-</span>
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="text-sm text-foreground truncate block max-w-full">{discoverySource}</span>
        </TooltipTrigger>
        {discoverySource.length > 20 && (
          <TooltipContent>
            <p className="max-w-xs break-words">{discoverySource}</p>
          </TooltipContent>
        )}
      </Tooltip>
    )
  }
  if (key === "hostname") {
    const hostname = typeof row.hostname === "string" ? row.hostname : ""
    if (!hostname || hostname.trim() === "") return <span className="text-sm text-muted-foreground">-</span>
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="text-xs text-foreground truncate block max-w-full font-mono">{hostname}</span>
        </TooltipTrigger>
        {hostname.length > 20 && (
          <TooltipContent>
            <p className="max-w-xs break-words font-mono">{hostname}</p>
          </TooltipContent>
        )}
      </Tooltip>
    )
  }
  if (key === "asn") {
    const asn = typeof row.asn === "string" ? row.asn : ""
    if (!asn || asn.trim() === "") return <span className="text-sm text-muted-foreground">-</span>
    return <span className="text-sm text-foreground font-mono">{asn}</span>
  }
  if (key === "asnOrg") {
    const asnOrg = typeof row.asnOrg === "string" ? row.asnOrg : ""
    if (!asnOrg || asnOrg.trim() === "") return <span className="text-sm text-muted-foreground">-</span>
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="text-sm text-foreground truncate block max-w-full">{asnOrg}</span>
        </TooltipTrigger>
        {asnOrg.length > 20 && (
          <TooltipContent>
            <p className="max-w-xs break-words">{asnOrg}</p>
          </TooltipContent>
        )}
      </Tooltip>
    )
  }
  if (key === "region") {
    const region = typeof row.region === "string" ? row.region : ""
    if (!region || region.trim() === "") return <span className="text-sm text-muted-foreground">-</span>
    return <span className="text-sm text-foreground">{region}</span>
  }
  if (key === "cloudProvider") {
    const cloudProvider = typeof row.cloudProvider === "string" ? row.cloudProvider : typeof row.provider === "string" ? row.provider : ""
    if (!cloudProvider || cloudProvider.trim() === "") return <span className="text-sm text-muted-foreground">-</span>
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="text-sm text-foreground truncate block max-w-full">{cloudProvider}</span>
        </TooltipTrigger>
        {cloudProvider.length > 20 && (
          <TooltipContent>
            <p className="max-w-xs break-words">{cloudProvider}</p>
          </TooltipContent>
        )}
      </Tooltip>
    )
  }
  if (key === "ispName") {
    const ispName = typeof row.ispName === "string" ? row.ispName : ""
    if (!ispName || ispName.trim() === "") return <span className="text-sm text-muted-foreground">-</span>
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="text-sm text-foreground truncate block max-w-full">{ispName}</span>
        </TooltipTrigger>
        {ispName.length > 20 && (
          <TooltipContent>
            <p className="max-w-xs break-words">{ispName}</p>
          </TooltipContent>
        )}
      </Tooltip>
    )
  }
  if (key === "issuer") {
    const issuer = typeof row.issuer === "string" ? row.issuer : ""
    if (!issuer || issuer.trim() === "") return <span className="text-sm text-muted-foreground">-</span>
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="text-sm text-foreground truncate block max-w-full">{issuer}</span>
        </TooltipTrigger>
        {issuer.length > 30 && (
          <TooltipContent>
            <p className="max-w-xs break-words">{issuer}</p>
          </TooltipContent>
        )}
      </Tooltip>
    )
  }
  if (key === "validTo") {
    const validTo = typeof row.validTo === "string" ? row.validTo : typeof row.expiry === "string" ? row.expiry : ""
    if (!validTo || validTo.trim() === "") return <span className="text-sm text-muted-foreground">-</span>
    return <span className="text-sm text-foreground">{formatDate(validTo)}</span>
  }
  if (key === "status") {
    const status = typeof row.status === "string" ? row.status : ""
    if (!status || status.trim() === "") return <span className="text-sm text-muted-foreground">-</span>
    const normalized = status.toLowerCase()
    const badgeVariant = normalized === "valid" || normalized === "active" || normalized === "online"
      ? "border-primary/40 bg-primary/10 text-primary"
      : normalized === "expired" || normalized === "invalid" || normalized === "offline"
        ? "border-chart-5/40 bg-chart-5/10 text-chart-5"
        : "border-chart-4/40 bg-chart-4/10 text-chart-4"
    return (
      <Badge variant="outline" className={badgeVariant}>
        {status}
      </Badge>
    )
  }
  if (key === "ipAddress") {
    const ipAddress = typeof row.ipAddress === "string" ? row.ipAddress : ""
    if (!ipAddress || ipAddress.trim() === "") return <span className="text-sm text-muted-foreground">-</span>
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className="text-left text-xs text-foreground truncate block max-w-full font-mono hover:text-primary hover:underline"
            onClick={(event) => {
              event.stopPropagation()
              onQuickFilterNavigate("portsServices", "ip", ipAddress)
            }}
          >
            {ipAddress}
          </button>
        </TooltipTrigger>
        <TooltipContent>
          <p className="max-w-xs break-words font-mono">{ipAddress}</p>
        </TooltipContent>
      </Tooltip>
    )
  }
  if (key === "hasHttps") {
    const hasHttps = typeof row.hasHttps === "string" ? row.hasHttps : ""
    if (!hasHttps || hasHttps.trim() === "") return <span className="text-sm text-muted-foreground">-</span>
    const badgeVariant = hasHttps === "Yes"
      ? "border-primary/40 bg-primary/10 text-primary"
      : hasHttps === "No"
        ? "border-chart-5/40 bg-chart-5/10 text-chart-5"
        : "border-muted-foreground/40 bg-muted/40 text-muted-foreground"
    return (
      <Badge variant="outline" className={badgeVariant}>
        {hasHttps}
      </Badge>
    )
  }
  if (key === "vendor") {
    // Try multiple ways to access the vendor field
    const vendor = (row as any).vendor || 
                   (row.detail?.metadata?.find((m: any) => m.label === "Vendor")?.value)
    if (vendor === undefined || vendor === null || vendor === "-" || (typeof vendor === "string" && vendor.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const vendorStr = typeof vendor === "string" ? vendor : String(vendor)
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="text-sm text-foreground truncate block max-w-full">{vendorStr}</span>
        </TooltipTrigger>
        {vendorStr.length > 20 && (
          <TooltipContent>
            <p className="max-w-xs break-words">{vendorStr}</p>
          </TooltipContent>
        )}
      </Tooltip>
    )
  }
  if (key === "version") {
    // Try multiple ways to access the version field
    const version = (row as any).version || 
                    (row as any).productVersion ||
                    (row.detail?.metadata?.find((m: any) => m.label === "Product Version")?.value) ||
                    (row.detail?.metadata?.find((m: any) => m.label === "Version")?.value)
    if (version === undefined || version === null || version === "-" || (typeof version === "string" && version.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const versionStr = typeof version === "string" ? version : String(version)
    return <span className="text-sm text-foreground font-mono">{versionStr}</span>
  }
  if (key === "category") {
    // Try multiple ways to access the category field
    const category = (row as any).category ||
                    (row.detail?.metadata?.find((m: any) => m.label === "Category")?.value)
    if (category === undefined || category === null || category === "-" || (typeof category === "string" && category.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const categoryStr = typeof category === "string" ? category : String(category)
    return <span className="text-sm text-foreground">{categoryStr}</span>
  }
  if (key === "assetsIp") {
    const assetsIp = (row as any).assetsIp
    if (assetsIp === undefined || assetsIp === null || (typeof assetsIp === "string" && assetsIp.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const str = typeof assetsIp === "string" ? assetsIp : String(assetsIp)
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="text-sm text-foreground truncate block max-w-full font-mono">{str}</span>
        </TooltipTrigger>
        {str.length > 30 && (
          <TooltipContent>
            <p className="max-w-xs break-words font-mono text-xs">{str}</p>
          </TooltipContent>
        )}
      </Tooltip>
    )
  }
  if (key === "recordType") {
    const recordType = (row as any).recordType || (row as any).type ||
                      (row.detail?.metadata?.find((m: any) => m.label === "Record Type" || m.label === "Type")?.value)
    if (recordType === undefined || recordType === null || recordType === "-" || (typeof recordType === "string" && recordType.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const recordTypeStr = typeof recordType === "string" ? recordType : String(recordType)
    return <span className="text-sm text-foreground font-mono uppercase">{recordTypeStr}</span>
  }
  if (key === "ttl") {
    const ttl = (row as any).ttl ||
                (row.detail?.metadata?.find((m: any) => m.label === "TTL")?.value)
    if (ttl === undefined || ttl === null || ttl === "-" || (typeof ttl === "string" && ttl.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const ttlStr = typeof ttl === "string" ? ttl : String(ttl)
    return <span className="text-sm text-foreground font-mono">{ttlStr}</span>
  }
  if (key === "priority") {
    const priority = (row as any).priority ||
                     (row.detail?.metadata?.find((m: any) => m.label === "Priority")?.value)
    if (priority === undefined || priority === null || priority === "-" || (typeof priority === "string" && priority.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const priorityStr = typeof priority === "string" ? priority : String(priority)
    return <span className="text-sm text-foreground font-mono">{priorityStr}</span>
  }
  if (key === "value") {
    const value = (row as any).value ||
                  (row.detail?.metadata?.find((m: any) => m.label === "Value")?.value)
    if (value === undefined || value === null || value === "-" || (typeof value === "string" && value.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const valueStr = typeof value === "string" ? value : String(value)
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="text-sm text-foreground truncate block max-w-full font-mono text-xs">{valueStr}</span>
        </TooltipTrigger>
        {valueStr.length > 20 && (
          <TooltipContent>
            <p className="max-w-xs break-words font-mono">{valueStr}</p>
          </TooltipContent>
        )}
      </Tooltip>
    )
  }
  if (key === "brand") {
    const brand = (row as any).brand ||
                  (row.detail?.metadata?.find((m: any) => m.label === "Brand")?.value)
    if (brand === undefined || brand === null || brand === "-" || (typeof brand === "string" && brand.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const brandStr = typeof brand === "string" ? brand : String(brand)
    return (
      <Badge variant="outline" className="border-chart-1/40 bg-chart-1/10 text-chart-1">
        {brandStr}
      </Badge>
    )
  }
  if (key === "cardType") {
    const cardType = (row as any).cardType ||
                     (row.detail?.metadata?.find((m: any) => m.label === "Card Type")?.value)
    if (cardType === undefined || cardType === null || cardType === "-" || (typeof cardType === "string" && cardType.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const cardTypeStr = typeof cardType === "string" ? cardType : String(cardType)
    return <span className="text-sm text-foreground capitalize">{cardTypeStr}</span>
  }
  if (key === "level") {
    const level = (row as any).level ||
                 (row.detail?.metadata?.find((m: any) => m.label === "Level")?.value)
    if (level === undefined || level === null || level === "-" || (typeof level === "string" && level.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const levelStr = typeof level === "string" ? level : String(level)
    return <span className="text-sm text-foreground capitalize">{levelStr}</span>
  }
  if (key === "country") {
    const country = (row as any).country ||
                    (row.detail?.metadata?.find((m: any) => m.label === "Country")?.value)
    if (country === undefined || country === null || country === "-" || (typeof country === "string" && country.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const countryStr = typeof country === "string" ? country : String(country)
    return <span className="text-sm text-foreground">{countryStr}</span>
  }
  if (key === "issuerBank") {
    const issuerBank = (row as any).issuerBank ||
                       (row.detail?.metadata?.find((m: any) => m.label === "Issuer Bank")?.value)
    if (issuerBank === undefined || issuerBank === null || issuerBank === "-" || (typeof issuerBank === "string" && issuerBank.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const issuerBankStr = typeof issuerBank === "string" ? issuerBank : String(issuerBank)
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="text-sm text-foreground truncate block max-w-full">{issuerBankStr}</span>
        </TooltipTrigger>
        {issuerBankStr.length > 20 && (
          <TooltipContent>
            <p className="max-w-xs break-words">{issuerBankStr}</p>
          </TooltipContent>
        )}
      </Tooltip>
    )
  }
  if (key === "position") {
    const position = (row as any).position ||
                     (row.detail?.metadata?.find((m: any) => m.label === "Position")?.value)
    if (position === undefined || position === null || position === "-" || (typeof position === "string" && position.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const positionStr = typeof position === "string" ? position : String(position)
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="text-sm text-foreground truncate block max-w-full">{positionStr}</span>
        </TooltipTrigger>
        {positionStr.length > 20 && (
          <TooltipContent>
            <p className="max-w-xs break-words">{positionStr}</p>
          </TooltipContent>
        )}
      </Tooltip>
    )
  }
  if (key === "currentlyWorking") {
    const currentlyWorking = (row as any).currentlyWorking ||
                             (row.detail?.metadata?.find((m: any) => m.label === "Currently Working")?.value)
    if (currentlyWorking === undefined || currentlyWorking === null || currentlyWorking === "-" || (typeof currentlyWorking === "string" && currentlyWorking.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const currentlyWorkingStr = typeof currentlyWorking === "string" ? currentlyWorking : String(currentlyWorking)
    const isWorking = currentlyWorkingStr.toLowerCase() === "yes" || currentlyWorkingStr.toLowerCase() === "true"
    return (
      <Badge variant={isWorking ? "default" : "secondary"} className={isWorking ? "bg-primary/20 text-primary border-primary/40" : ""}>
        {currentlyWorkingStr}
      </Badge>
    )
  }
  if (key === "socialMediaProfiles") {
    const socialMediaProfiles = (row as any).socialMediaProfiles ||
                                (row.detail?.metadata?.find((m: any) => m.label === "Social Media Profiles")?.value)
    if (socialMediaProfiles === undefined || socialMediaProfiles === null || socialMediaProfiles === "-" || (typeof socialMediaProfiles === "string" && socialMediaProfiles.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const socialMediaProfilesStr = typeof socialMediaProfiles === "string" ? socialMediaProfiles : String(socialMediaProfiles)
    return <span className="text-sm text-foreground">{socialMediaProfilesStr}</span>
  }
  if (key === "domain") {
    const domain = (row as any).domain ||
                   (row.detail?.metadata?.find((m: any) => m.label === "Domain")?.value)
    if (domain === undefined || domain === null || domain === "-" || (typeof domain === "string" && domain.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const domainStr = typeof domain === "string" ? domain : String(domain)
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="text-sm text-foreground truncate block max-w-full">{domainStr}</span>
        </TooltipTrigger>
        {domainStr.length > 20 && (
          <TooltipContent>
            <p className="max-w-xs break-words">{domainStr}</p>
          </TooltipContent>
        )}
      </Tooltip>
    )
  }
  if (key === "orgId") {
    const orgId = (row as any).orgId ||
                  (row.detail?.metadata?.find((m: any) => m.label === "Organization ID")?.value)
    if (orgId === undefined || orgId === null || orgId === "-" || (typeof orgId === "string" && orgId.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const orgIdStr = typeof orgId === "string" ? orgId : String(orgId)
    return <span className="text-sm text-foreground font-mono text-xs">{orgIdStr}</span>
  }
  if (key === "firstSeen") {
    const firstSeen = (row as any).firstSeen ||
                      (row.detail?.metadata?.find((m: any) => m.label === "First Seen")?.value)
    if (firstSeen === undefined || firstSeen === null || firstSeen === "-" || (typeof firstSeen === "string" && firstSeen.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const firstSeenStr = typeof firstSeen === "string" ? firstSeen : String(firstSeen)
    const dateStr = firstSeenStr.includes("T") ? firstSeenStr.split("T")[0] : firstSeenStr
    return <span className="text-sm text-foreground">{dateStr}</span>
  }
  if (key === "lastSeen") {
    const lastSeen = (row as any).lastSeen ||
                     (row.detail?.metadata?.find((m: any) => m.label === "Last Seen")?.value)
    if (lastSeen === undefined || lastSeen === null || lastSeen === "-" || (typeof lastSeen === "string" && lastSeen.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const lastSeenStr = typeof lastSeen === "string" ? lastSeen : String(lastSeen)
    const dateStr = lastSeenStr.includes("T") ? lastSeenStr.split("T")[0] : lastSeenStr
    return <span className="text-sm text-foreground">{dateStr}</span>
  }
  if (key === "platform") {
    const platform = (row as any).platform ||
                     (row.detail?.metadata?.find((m: any) => m.label === "Platform")?.value)
    if (platform === undefined || platform === null || platform === "-" || (typeof platform === "string" && platform.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const platformStr = typeof platform === "string" ? platform : String(platform)
    return (
      <Badge variant="outline" className="border-primary/40 bg-primary/10 text-primary capitalize">
        {platformStr}
      </Badge>
    )
  }
  if (key === "firstName") {
    const firstName = (row as any).firstName ||
                      (row.detail?.metadata?.find((m: any) => m.label === "First Name")?.value)
    if (firstName === undefined || firstName === null || firstName === "-" || (typeof firstName === "string" && firstName.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const firstNameStr = typeof firstName === "string" ? firstName : String(firstName)
    return <span className="text-sm text-foreground">{firstNameStr}</span>
  }
  if (key === "port") {
    const port = (row as any).port ||
                 (row.detail?.metadata?.find((m: any) => m.label === "Port")?.value)
    if (port === undefined || port === null || port === "-" || (typeof port === "string" && port.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const portStr = typeof port === "string" ? port : String(port)
    return <span className="text-sm text-foreground font-mono">{portStr}</span>
  }
  if (key === "protocol") {
    const protocol = (row as any).protocol ||
                     (row.detail?.metadata?.find((m: any) => m.label === "Protocol")?.value)
    if (protocol === undefined || protocol === null || protocol === "-" || (typeof protocol === "string" && protocol.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const protocolStr = typeof protocol === "string" ? protocol : String(protocol)
    return <span className="text-sm text-foreground font-mono uppercase">{protocolStr}</span>
  }
  if (key === "state") {
    const state = (row as any).state ||
                  (row.detail?.metadata?.find((m: any) => m.label === "State")?.value)
    if (state === undefined || state === null || state === "-" || (typeof state === "string" && state.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const stateStr = typeof state === "string" ? state : String(state)
    const isOpen = stateStr.toLowerCase() === "open"
    return (
      <Badge variant={isOpen ? "default" : "secondary"} className={isOpen ? "bg-primary/20 text-primary border-primary/40" : ""}>
        {stateStr}
      </Badge>
    )
  }
  if (key === "ipId") {
    const ipId = (row as any).ipId ||
                 (row.detail?.metadata?.find((m: any) => m.label === "IP ID")?.value)
    if (ipId === undefined || ipId === null || ipId === "-" || (typeof ipId === "string" && ipId.trim() === "")) {
      return <span className="text-sm text-muted-foreground">-</span>
    }
    const ipIdStr = typeof ipId === "string" ? ipId : String(ipId)
    return <span className="text-sm text-foreground font-mono text-xs">{ipIdStr}</span>
  }
  const value = (row as any)[key]
  if (value === undefined || value === null) return <span className="text-sm text-muted-foreground">-</span>
  if (typeof value === "string" && value.trim() === "") return <span className="text-sm text-muted-foreground">-</span>
  return <span>{typeof value === "string" ? value : String(value)}</span>
}

function HostnamePortTabs({ tcpPorts, udpPorts }: { tcpPorts: string[]; udpPorts: string[] }) {
  const [activeTab, setActiveTab] = useState<"tcp" | "udp">("tcp")
  const ports = activeTab === "tcp" ? tcpPorts : udpPorts
  const badgeVariants = [
    "border-border bg-muted/50 text-foreground font-normal",
    "border-chart-1/40 bg-chart-1/10 text-chart-1 font-normal",
    "border-chart-4/40 bg-chart-4/10 text-chart-4 font-normal",
    "border-primary/40 bg-primary/10 text-primary font-normal",
    "border-chart-2/40 bg-chart-2/10 text-chart-2 font-normal",
  ]
  return (
    <section className="rounded-lg bg-muted/30 p-4">
      <h3 className="text-sm font-medium text-foreground mb-3">TCP / UDP ports</h3>
      <div className="flex gap-0 border-b border-border/50">
        <button
          type="button"
          onClick={() => setActiveTab("tcp")}
          className={cn(
            "px-3 py-2.5 text-sm font-medium transition-colors -mb-px",
            activeTab === "tcp"
              ? "text-foreground border-b-2 border-primary"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          TCP [{tcpPorts.length}]
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("udp")}
          className={cn(
            "px-3 py-2.5 text-sm font-medium transition-colors -mb-px",
            activeTab === "udp"
              ? "text-foreground border-b-2 border-primary"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          UDP [{udpPorts.length}]
        </button>
      </div>
      <div className="flex flex-wrap gap-2 mt-3">
        {ports.length > 0 ? (
          ports.map((port, idx) => (
            <Badge
              key={`${activeTab}-${port}-${idx}`}
              variant="outline"
              className={cn("font-mono text-sm", badgeVariants[idx % badgeVariants.length])}
            >
              {port}
            </Badge>
          ))
        ) : (
          <p className="text-sm text-muted-foreground py-2">—</p>
        )}
      </div>
    </section>
  )
}

const ASSET_TYPE_TO_TAB: Record<string, AssetTypeId> = {
  website: "webAssets",
  domain: "domains",
  hostname: "hosts",
  host: "hosts",
  ip: "ips",
  "ports-services": "portsServices",
  certificate: "certificates",
  technologies: "technologies",
  dns: "dns",
  bin: "bins",
  executive: "executives",
  "third-party-website": "thirdPartyWebsites",
  social: "social",
}

const AssetDetailDrawer = React.memo(({ asset, assetType, onClose, getTagColor, ipsList, portsList, assetListsByType }: { asset: AssetRow; assetType?: AssetTypeId; onClose: () => void; getTagColor?: (tag: string) => string | undefined; ipsList?: any[]; portsList?: any[]; assetListsByType?: Partial<Record<AssetTypeId, any[]>> }) => {
  const inferredDomain = asset.detail?.metadata?.some((m: any) => m.label === "Domain") ||
    (asset as any).domainStatus !== undefined
  const inferredHostname = asset.detail?.metadata?.some((m: any) => m.label === "Hostname") ||
    (asset as any).resolvedIp !== undefined ||
    (asset as any).discoverySource !== undefined
  const inferredIp = asset.detail?.metadata?.some((m: any) => m.label === "IP Address") ||
    (asset as any).asn !== undefined ||
    (asset as any).cloudProvider !== undefined ||
    (asset as any).hostname !== undefined
  const inferredWebsite = asset.detail?.metadata?.some((m: any) => m.label === "Website URL") ||
    (asset as any).url !== undefined ||
    (asset as any).ipAddress !== undefined ||
    (asset as any).hasHttps !== undefined
  const inferredTechnology = asset.detail?.metadata?.some((m: any) => m.label === "Technology") ||
    (asset as any).vendor !== undefined ||
    (asset as any).productName !== undefined ||
    (asset as any).category !== undefined
  const inferredDns = asset.detail?.metadata?.some((m: any) => m.label === "DNS Record") ||
    (asset as any).recordType !== undefined ||
    (asset as any).type !== undefined ||
    (asset as any).ttl !== undefined
  const inferredBin = asset.detail?.metadata?.some((m: any) => m.label === "BIN Number") ||
    (asset as any).binNumber !== undefined ||
    (asset as any).brand !== undefined ||
    (asset as any).cardType !== undefined
  const inferredExecutive = asset.detail?.metadata?.some((m: any) => m.label === "Executive Name" || m.label === "Executive") ||
    (asset as any).position !== undefined ||
    (asset as any).currentlyWorking !== undefined ||
    (asset as any).socialMediaProfiles !== undefined
  const inferredThirdPartyWebsite = asset.detail?.metadata?.some((m: any) => m.label === "Website URL") ||
    (asset as any).orgId !== undefined ||
    (asset as any).website_url !== undefined ||
    (asset as any).url !== undefined
  const inferredSocialMedia = asset.detail?.metadata?.some((m: any) => m.label === "Profile URL" || m.label === "Account") ||
    (asset as any).platform !== undefined ||
    (asset as any).profileUrl !== undefined ||
    (asset as any).profile_url !== undefined
  const inferredOpenPort = asset.detail?.metadata?.some((m: any) => m.label === "Service Name" || m.label === "Service") ||
    (asset as any).port !== undefined ||
    (asset as any).protocol !== undefined ||
    (asset as any).state !== undefined

  // Use active tab (assetType) to decide which drawer content to show so each tab shows its own details
  const isDomain = assetType !== undefined ? assetType === "domains" : inferredDomain
  const isHostname = assetType !== undefined ? assetType === "hosts" : inferredHostname
  const isIp = assetType !== undefined ? assetType === "ips" : inferredIp
  const isWebsite = assetType !== undefined ? assetType === "webAssets" : inferredWebsite
  const isTechnology = assetType !== undefined ? assetType === "technologies" : inferredTechnology
  const isDns = assetType !== undefined ? assetType === "dns" : inferredDns
  const isBin = assetType !== undefined ? assetType === "bins" : inferredBin
  const isExecutive = assetType !== undefined ? assetType === "executives" : inferredExecutive
  const isThirdPartyWebsite = assetType !== undefined ? assetType === "thirdPartyWebsites" : inferredThirdPartyWebsite
  const isSocialMedia = assetType !== undefined ? assetType === "social" : inferredSocialMedia
  const isOpenPort = assetType !== undefined ? assetType === "portsServices" : inferredOpenPort
  
  // Type-safe getters for domain-specific fields
  const getStringField = (field: any): string => {
    return typeof field === 'string' ? field : ''
  }
  
  const getArrayField = (field: any): any[] => {
    return Array.isArray(field) ? field : []
  }
  
  // Fetch domain data for hostname if cs_domain_id is present
  const [domainData, setDomainData] = useState<any>(null)
  const [domainLoading, setDomainLoading] = useState(false)
  const csDomainId = isHostname ? getStringField((asset as any).csDomainId) : null
  
  useEffect(() => {
    let cancelled = false

    if (isHostname && csDomainId) {
      const domainIdNum = parseInt(csDomainId, 10)
      if (!isNaN(domainIdNum)) {
        setDomainLoading(true)
        apiClient.getDomain(domainIdNum)
          .then((response) => {
            if (cancelled) return
            if (response.data && !response.error) {
              setDomainData(response.data)
            }
            setDomainLoading(false)
          })
          .catch((error) => {
            if (cancelled) return
            console.error('Error fetching domain data:', error)
            setDomainLoading(false)
          })
      } else {
        if (!cancelled) {
          setDomainData(null)
          setDomainLoading(false)
        }
      }
    } else {
      if (!cancelled) {
        setDomainData(null)
        setDomainLoading(false)
      }
    }

    return () => {
      cancelled = true
    }
  }, [isHostname, csDomainId, asset.id])
  
  // Get domain status display value
  const getDomainStatusDisplay = (): string => {
    if (!isDomain) return getAssetStatus(asset)
    
    const domainStatus = getStringField((asset as any).domainStatus)
    if (!domainStatus) {
      const expiryStatus = getStringField((asset as any).expiryStatus)
      if (expiryStatus) return expiryStatus
      return getAssetStatus(asset)
    }
    
    // Handle comma-separated statuses - take the first one and normalize
    const firstStatus = domainStatus.split(",")[0].trim()
    const normalized = firstStatus.toLowerCase()
    
    // Map common domain statuses to display values
    if (normalized.includes("active") || normalized.includes("ok")) {
      return "Active"
    } else if (normalized.includes("expired") || normalized.includes("expire")) {
      return "Expired"
    } else if (normalized.includes("pending") || normalized.includes("transfer")) {
      return "Pending"
    } else if (normalized.includes("client") || normalized.includes("server")) {
      return normalized.includes("delete") ? "Locked" : "Protected"
    }
    
    return firstStatus
  }
  
  // Get hostname status display value
  const getHostnameStatusDisplay = (): string => {
    if (isHostname) {
      const status = getStringField((asset as any).status)
      if (status) return status
      const isResolvable = getStringField((asset as any).isResolvable)
      if (isResolvable === "Yes") return "Resolvable"
      if (isResolvable === "No") return "Not Resolvable"
    }
    return getAssetStatus(asset)
  }
  
  // Get IP status display value
  const getIpStatusDisplay = (): string => {
    if (isIp) {
      const exposure = getStringField((asset as any).exposure)
      if (exposure) return exposure
      const cloudProvider = getStringField((asset as any).cloudProvider)
      if (cloudProvider) return cloudProvider
    }
    return getAssetStatus(asset)
  }
  
  // Get website status display value
  const getWebsiteStatusDisplay = (): string => {
    if (isWebsite) {
      const status = getStringField((asset as any).status)
      if (status) return status
      const hasHttps = getStringField((asset as any).hasHttps)
      if (hasHttps === "Yes") return "HTTPS Enabled"
      if (hasHttps === "No") return "HTTP Only"
    }
    return getAssetStatus(asset)
  }
  
  // Get technology status display value
  const getTechnologyStatusDisplay = (): string => {
    if (isTechnology) {
      const category = getStringField((asset as any).category)
      if (category) return category
      const vendor = getStringField((asset as any).vendor)
      if (vendor) return vendor
    }
    return getAssetStatus(asset)
  }
  
  // Get DNS status display value
  const getDnsStatusDisplay = (): string => {
    if (isDns) {
      const recordType = getStringField((asset as any).recordType) || getStringField((asset as any).type)
      if (recordType) return recordType
    }
    return getAssetStatus(asset)
  }
  
  // Get Card Bin status display value
  const getBinStatusDisplay = (): string => {
    if (isBin) {
      const brand = getStringField((asset as any).brand)
      if (brand) return brand
      const cardType = getStringField((asset as any).cardType)
      if (cardType) return cardType
    }
    return getAssetStatus(asset)
  }
  
  // Get Executive status display value
  const getExecutiveStatusDisplay = (): string => {
    if (isExecutive) {
      const position = getStringField((asset as any).position)
      if (position) return position
      const currentlyWorking = getStringField((asset as any).currentlyWorking)
      if (currentlyWorking) return currentlyWorking
    }
    return getAssetStatus(asset)
  }
  
  // Get Third-Party Website status display value
  const getThirdPartyWebsiteStatusDisplay = (): string => {
    if (isThirdPartyWebsite) {
      const domain = getStringField((asset as any).domain)
      if (domain) return domain
      const orgId = getStringField((asset as any).orgId)
      if (orgId) return orgId
    }
    return getAssetStatus(asset)
  }
  
  // Get Social Media status display value
  const getSocialMediaStatusDisplay = (): string => {
    if (isSocialMedia) {
      const platform = getStringField((asset as any).platform)
      if (platform) return platform
      const verification = getStringField((asset as any).verification)
      if (verification) return verification
    }
    return getAssetStatus(asset)
  }
  
  // Get Open Port status display value
  const getOpenPortStatusDisplay = (): string => {
    if (isOpenPort) {
      const state = getStringField((asset as any).state)
      if (state) return state
      const protocol = getStringField((asset as any).protocol)
      if (protocol) return protocol
    }
    return getAssetStatus(asset)
  }
  
  const getStatusDisplay = (): string => {
    if (isDomain) return getDomainStatusDisplay()
    if (isHostname) return getHostnameStatusDisplay()
    if (isIp) return getIpStatusDisplay()
    if (isWebsite) return getWebsiteStatusDisplay()
    if (isTechnology) return getTechnologyStatusDisplay()
    if (isDns) return getDnsStatusDisplay()
    if (isBin) return getBinStatusDisplay()
    if (isExecutive) return getExecutiveStatusDisplay()
    if (isThirdPartyWebsite) return getThirdPartyWebsiteStatusDisplay()
    if (isSocialMedia) return getSocialMediaStatusDisplay()
    if (isOpenPort) return getOpenPortStatusDisplay()
    return getAssetStatus(asset)
  }

  const riskBadgeClass =
    asset.risk === "High"
      ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
      : asset.risk === "Medium"
        ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
        : "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/35"
        aria-hidden="true"
        onClick={onClose}
      />
      <div
        className="fixed right-0 top-0 z-50 h-full w-[min(100%,520px)] flex flex-col border-l border-border bg-card shadow-xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="asset-drawer-title"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky header */}
        <div className="sticky top-0 z-10 flex shrink-0 items-start justify-between gap-4 border-b border-border bg-card px-5 py-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className={cn("shrink-0 text-xs", riskBadgeClass)}>
                {asset.risk}
              </Badge>
              <span className="text-xs text-muted-foreground truncate">{asset.organization}</span>
            </div>
            <h2 id="asset-drawer-title" className="mt-1.5 text-lg font-semibold text-foreground truncate">
              {asset.name}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">Status: {getStatusDisplay()}</p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} className="shrink-0 h-9 w-9 rounded-full" aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="space-y-6 pb-8">
          {isHostname ? (
            <>
              <section className="rounded-lg bg-muted/30 p-4">
                <h3 className="text-sm font-medium text-foreground mb-3">Hostname details</h3>
                <p className="text-xs text-muted-foreground mb-3">
                  {asset.name || "—"}
                  {getStringField(asset.domain) && (
                    <span className="block mt-0.5">Parent: {getStringField(asset.domain)}</span>
                  )}
                </p>
                <div className="space-y-0">
                  <div className="flex items-center justify-between gap-4 py-2.5 border-b border-border/50">
                    <span className="text-sm text-muted-foreground shrink-0">Resolved IP</span>
                    <span className="text-sm font-medium font-mono text-right min-w-0 truncate">{getStringField((asset as any).resolvedIp) || "—"}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5 border-b border-border/50 last:border-0">
                    <span className="text-sm text-muted-foreground shrink-0">Is resolvable</span>
                    {getStringField((asset as any).isResolvable) ? (
                      <Badge variant="outline" className={
                        getStringField((asset as any).isResolvable) === "Yes"
                          ? "border-primary/40 bg-primary/10 text-primary text-sm font-normal"
                          : "border-chart-5/40 bg-chart-5/10 text-chart-5 text-sm font-normal"
                      }>
                        {getStringField((asset as any).isResolvable)}
                      </Badge>
                    ) : (
                      <span className="text-sm font-medium text-muted-foreground">—</span>
                    )}
                  </div>
                </div>
              </section>

              <section className="rounded-lg bg-muted/30 p-4">
                <h3 className="text-sm font-medium text-foreground mb-3">Network & hosting</h3>
                <div className="space-y-0">
                  <div className="flex items-center justify-between gap-4 py-2.5 border-b border-border/50">
                    <span className="text-sm text-muted-foreground shrink-0">ISP</span>
                    <span className="text-sm font-medium text-right min-w-0 break-words">{getStringField((asset as any).isp) || getStringField((asset as any).ispName) || "—"}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5 border-b border-border/50">
                    <span className="text-sm text-muted-foreground shrink-0">ASN</span>
                    <span className="text-sm font-medium font-mono">{getStringField((asset as any).asn) || getStringField((asset as any).asnNumber) || "—"}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5 border-b border-border/50">
                    <span className="text-sm text-muted-foreground shrink-0">ASN name</span>
                    <span className="text-sm font-medium text-right min-w-0 break-words">{getStringField((asset as any).asnName) || "—"}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5 border-b border-border/50">
                    <span className="text-sm text-muted-foreground shrink-0">Cloud provider</span>
                    <span className="text-sm font-medium text-right min-w-0 break-words">{getStringField((asset as any).cloudProvider) || "—"}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5 border-b border-border/50">
                    <span className="text-sm text-muted-foreground shrink-0">Region</span>
                    <span className="text-sm font-medium text-right min-w-0 break-words">{getStringField((asset as any).region) || "—"}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5 border-b border-border/50 last:border-0">
                    <span className="text-sm text-muted-foreground shrink-0">Hosting info</span>
                    <span className="text-sm font-medium text-right min-w-0 break-words">{getStringField((asset as any).hostingInfo) || getStringField((asset as any).hosting_info) || getStringField((asset as any).hosting_provider) || "—"}</span>
                  </div>
                </div>
              </section>

              {/* TCP / UDP ports associated with this hostname */}
              {(() => {
                const hostname = asset.name || ""
                const ips = Array.isArray(ipsList) ? ipsList : []
                const ports = Array.isArray(portsList) ? portsList : []
                const ipIdsForHostname = new Set(ips.filter((ip: any) => ip.hostname_id === hostname).map((ip: any) => ip.id))
                const portsForHostname = ports.filter((p: any) => ipIdsForHostname.has(p.ip_id))
                const tcpPorts = portsForHostname.filter((p: any) => (String(p.protocol || "tcp").toLowerCase()) === "tcp")
                const udpPorts = portsForHostname.filter((p: any) => String(p.protocol || "").toLowerCase() === "udp")
                const getPortNumber = (p: any) => p.port != null ? String(p.port) : p.service_name || ""
                const tcpPortNumbers = [...new Set(tcpPorts.map(getPortNumber).filter(Boolean))]
                const udpPortNumbers = [...new Set(udpPorts.map(getPortNumber).filter(Boolean))]
                return (
                  <HostnamePortTabs tcpPorts={tcpPortNumbers} udpPorts={udpPortNumbers} />
                )
              })()}
            </>
          ) : isDomain ? (
            <>
              {(() => {
                const nameservers = getArrayField((asset as any).nameservers)
                const dnsMxRecords = getArrayField((asset as any).dnsMxRecords)
                const dnsTxtRecords = getArrayField((asset as any).dnsTxtRecords)
                const dnsCnameRecords = getArrayField((asset as any).dnsCnameRecords)
                const hasAnyDns = nameservers.length > 0 || dnsMxRecords.length > 0 || dnsTxtRecords.length > 0 || dnsCnameRecords.length > 0
                
                return (
                  <section className="rounded-lg bg-muted/30 p-4">
                    <h3 className="text-sm font-medium text-foreground mb-1">DNS Records</h3>
                    <p className="text-xs text-muted-foreground mb-3">Grouped by DNS type</p>
                    <div className="space-y-4 text-sm">
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1.5 tracking-wide">NS (Nameservers)</p>
                        {nameservers.length > 0 ? (
                          <div className="space-y-1.5">
                            {nameservers.map((ns: any, idx: number) => (
                              <div key={idx} className="font-mono text-sm bg-muted/40 px-3 py-1.5 rounded-md border border-border/50">
                                {typeof ns === "string" ? ns : ns.name || ns.hostname || JSON.stringify(ns)}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground">—</span>
                        )}
                      </div>
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1.5 tracking-wide">MX</p>
                        {dnsMxRecords.length > 0 ? (
                          <div className="space-y-1.5">
                            {dnsMxRecords.map((mx: any, idx: number) => (
                              <div key={idx} className="font-mono text-sm bg-muted/40 px-3 py-1.5 rounded-md border border-border/50">
                                {typeof mx === "string" ? mx : mx.exchange || mx.value || JSON.stringify(mx)}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground">—</span>
                        )}
                      </div>
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1.5 tracking-wide">TXT</p>
                        {dnsTxtRecords.length > 0 ? (
                          <div className="space-y-1.5">
                            {dnsTxtRecords.map((txt: any, idx: number) => (
                              <div key={idx} className="font-mono text-sm bg-muted/40 px-3 py-1.5 rounded-md border border-border/50 break-words">
                                {typeof txt === "string" ? txt : txt.value || JSON.stringify(txt)}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground">—</span>
                        )}
                      </div>
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1.5 tracking-wide">CNAME</p>
                        {dnsCnameRecords.length > 0 ? (
                          <div className="space-y-1.5">
                            {dnsCnameRecords.map((cname: any, idx: number) => (
                              <div key={idx} className="font-mono text-sm bg-muted/40 px-3 py-1.5 rounded-md border border-border/50">
                                {typeof cname === "string" ? cname : cname.target || cname.value || JSON.stringify(cname)}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground">—</span>
                        )}
                      </div>
                      {!hasAnyDns && <p className="text-sm text-muted-foreground">No DNS records available</p>}
                    </div>
                  </section>
                )
              })()}

              {(() => {
                const registrantName = getStringField((asset as any).registrantName)
                const registrantEmail = getStringField((asset as any).registrantEmail)
                const registrantOrg = getStringField((asset as any).registrantOrg)
                const creationDate = getStringField((asset as any).creationDate)
                const expirationDate = getStringField((asset as any).expirationDate)
                const registrar = getStringField(asset.registrar)
                const domainStatus = getStringField((asset as any).domainStatus)
                const expiryStatus = getStringField((asset as any).expiryStatus)
                const dnsProvider = getStringField((asset as any).dnsProvider)
                
                return (
                  <section className="rounded-lg bg-muted/30 p-4">
                    <h3 className="text-sm font-medium text-foreground mb-3">Registrar metadata</h3>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50 last:border-0">
                        <span className="text-sm text-muted-foreground shrink-0">Domain Status</span>
                        {domainStatus ? (
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className={
                              domainStatus.toLowerCase().includes("active") || domainStatus.toLowerCase().includes("ok")
                                ? "border-primary/40 bg-primary/10 text-primary"
                                : domainStatus.toLowerCase().includes("expired") || domainStatus.toLowerCase().includes("expire")
                                ? "border-chart-5/40 bg-chart-5/10 text-chart-5"
                                : "border-muted-foreground/40 bg-muted/40 text-muted-foreground"
                            }>
                              {domainStatus.split(",")[0].trim()}
                            </Badge>
                            {domainStatus.includes(",") && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span className="text-xs text-muted-foreground cursor-help">...</span>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p className="max-w-xs break-words">{domainStatus}</p>
                                </TooltipContent>
                              </Tooltip>
                            )}
                          </div>
                        ) : (
                          <span className="text-sm font-medium text-muted-foreground">—</span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50 last:border-0">
                        <span className="text-sm text-muted-foreground shrink-0">Expiry Status</span>
                        {expiryStatus ? (
                          <Badge variant="outline" className={
                            expiryStatus === "Expired"
                              ? "border-chart-5/40 bg-chart-5/10 text-chart-5"
                              : expiryStatus === "Active"
                              ? "border-primary/40 bg-primary/10 text-primary"
                              : "border-muted-foreground/40 bg-muted/40 text-muted-foreground"
                          }>
                            {expiryStatus}
                          </Badge>
                        ) : (
                          <span className="text-sm font-medium text-muted-foreground">—</span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50 last:border-0">
                        <span className="text-sm text-muted-foreground shrink-0">Registrant Name</span>
                        <span className="text-sm font-medium text-right break-words min-w-0">{registrantName || "—"}</span>
                      </div>
                      <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50 last:border-0">
                        <span className="text-sm text-muted-foreground shrink-0">Registrant Email</span>
                        <span className="text-sm font-medium text-right break-all min-w-0">{registrantEmail || "—"}</span>
                      </div>
                      <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50 last:border-0">
                        <span className="text-sm text-muted-foreground shrink-0">Registrant Organization</span>
                        <span className="text-sm font-medium text-right break-words min-w-0">{registrantOrg || "—"}</span>
                      </div>
                      <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50 last:border-0">
                        <span className="text-sm text-muted-foreground shrink-0">Registrar</span>
                        <span className="text-sm font-medium text-right break-words min-w-0">{registrar || "—"}</span>
                      </div>
                      <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50 last:border-0">
                        <span className="text-sm text-muted-foreground shrink-0">DNS Provider</span>
                        <span className="text-sm font-medium font-mono text-right break-all min-w-0">{dnsProvider || "—"}</span>
                      </div>
                      <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50 last:border-0">
                        <span className="text-sm text-muted-foreground shrink-0">Creation Date</span>
                        <span className="text-sm font-medium">{creationDate ? formatDate(creationDate) : "—"}</span>
                      </div>
                      <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50 last:border-0">
                        <span className="text-sm text-muted-foreground shrink-0">Expiration Date</span>
                        <span className="text-sm font-medium">{expirationDate ? formatDate(expirationDate) : "—"}</span>
                      </div>
                    </div>
                  </section>
                )
              })()}

              {/* WHOIS */}
              {(() => {
                const registrantName = getStringField((asset as any).registrantName)
                const registrantEmail = getStringField((asset as any).registrantEmail)
                const registrantOrg = getStringField((asset as any).registrantOrg)
                const registrar = getStringField(asset.registrar)
                const creationDate = getStringField((asset as any).creationDate)
                const expirationDate = getStringField((asset as any).expirationDate)
                const domainStatus = getStringField((asset as any).domainStatus)
                const nameservers = getArrayField((asset as any).nameservers)
                const nsLine = nameservers.length > 0
                  ? nameservers.map((ns: any) => (typeof ns === "string" ? ns : ns.name || ns.hostname || "")).filter(Boolean).join(", ")
                  : ""
                return (
                  <Card className="border-border/70 shadow-sm">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-semibold tracking-tight">WHOIS</CardTitle>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <pre className="font-mono text-sm leading-relaxed bg-muted/40 rounded-lg p-4 overflow-x-auto whitespace-pre-wrap break-words border border-border/50">
                        {[
                          `Domain Name: ${asset.name || "-"}`,
                          `Registrar: ${registrar || "-"}`,
                          `Registrant Name: ${registrantName || "-"}`,
                          `Registrant Organization: ${registrantOrg || "-"}`,
                          `Registrant Email: ${registrantEmail || "-"}`,
                          `Creation Date: ${creationDate ? formatDate(creationDate) : "-"}`,
                          `Expiration Date: ${expirationDate ? formatDate(expirationDate) : "-"}`,
                          `Updated Date: ${getStringField((asset as any).lastSeen) ? formatDate(getStringField((asset as any).lastSeen)) : "-"}`,
                          nsLine ? `Name Server: ${nsLine}` : "",
                          `Domain Status: ${domainStatus || "-"}`,
                        ].filter(Boolean).join("\n")}
                      </pre>
                    </CardContent>
                  </Card>
                )
              })()}

              {/* History */}
              {(() => {
                const firstSeen = getStringField((asset as any).firstSeen) ||
                  asset.detail?.timeline?.find((t: any) => t.label === "Discovered")?.value
                const lastSeen = getStringField((asset as any).lastSeen) ||
                  asset.detail?.timeline?.find((t: any) => t.label === "Last Seen")?.value
                const creationDate = getStringField((asset as any).creationDate)
                const expirationDate = getStringField((asset as any).expirationDate)
                const lastScanAt = getStringField((asset as any).lastScanAt)
                const events = [
                  firstSeen && { label: "First seen", value: formatDate(firstSeen) },
                  lastSeen && { label: "Last seen", value: formatDate(lastSeen) },
                  creationDate && { label: "Created", value: formatDate(creationDate) },
                  expirationDate && { label: "Expiration", value: formatDate(expirationDate) },
                  lastScanAt && { label: "Last scan", value: formatDate(lastScanAt) },
                ].filter(Boolean) as { label: string; value: string }[]
                return (
                  <Card className="border-border/70 shadow-sm">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-semibold tracking-tight">History</CardTitle>
                    </CardHeader>
                    <CardContent className="pt-0">
                      {events.length > 0 ? (
                        <div className="space-y-0">
                          {events.map((ev, idx) => (
                            <div key={idx} className="flex items-center justify-between gap-4 py-2 border-b border-border/50 last:border-0">
                              <span className="text-sm text-muted-foreground shrink-0">{ev.label}</span>
                              <span className="text-sm font-medium">{ev.value}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground py-2">No history available</p>
                      )}
                    </CardContent>
                  </Card>
                )
              })()}
            </>
          ) : isIp ? (
            <>
              {/* IP details: basic info, then ASN, ISP, hosting, PTR, security, geo */}
              <Card className="border-border/70 shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold tracking-tight">IP details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-0 pt-0">
                  <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
                    <span className="text-sm text-muted-foreground shrink-0">IP Address</span>
                    <span className="text-sm font-medium font-mono">{asset.name || getStringField((asset as any).ip_address) || "—"}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50 last:border-0">
                    <span className="text-sm text-muted-foreground shrink-0">Hostname</span>
                    <span className="text-sm font-medium font-mono text-right break-words min-w-0">{getStringField((asset as any).hostname) || getStringField((asset as any).hostname_id) || "—"}</span>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-border/70 shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold tracking-tight">ASN details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-0 pt-0">
                  <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
                    <span className="text-sm text-muted-foreground shrink-0">ASN</span>
                    <span className="text-sm font-medium font-mono">{getStringField((asset as any).asn) || getStringField((asset as any).asnNumber) || "—"}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
                    <span className="text-sm text-muted-foreground shrink-0">ASN name</span>
                    <span className="text-sm font-medium text-right break-words min-w-0">{getStringField((asset as any).asnName) || "—"}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50 last:border-0">
                    <span className="text-sm text-muted-foreground shrink-0">ASN owner</span>
                    <span className="text-sm font-medium text-right break-words min-w-0">{getStringField((asset as any).asnOrg) || getStringField((asset as any).asn_owner) || getStringField((asset as any).asnOwner) || "—"}</span>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-border/70 shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold tracking-tight">ISP</CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <p className="text-sm font-medium">{getStringField((asset as any).ispName) || getStringField((asset as any).isp) || "—"}</p>
                </CardContent>
              </Card>

              <Card className="border-border/70 shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold tracking-tight">Hosting info</CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <p className="text-sm font-medium">{getStringField((asset as any).cloudProvider) || getStringField((asset as any).provider) || getStringField((asset as any).hostingInfo) || getStringField((asset as any).hosting_info) || getStringField((asset as any).hosting_provider) || "—"}</p>
                </CardContent>
              </Card>

              <Card className="border-border/70 shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold tracking-tight">PTR record</CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <p className="text-sm font-mono break-words">{getStringField((asset as any).ptrRecord) || getStringField((asset as any).ptr_record) || "—"}</p>
                </CardContent>
              </Card>

              {/* Security checks */}
              {(() => {
                const indicators = Array.isArray(asset.detail?.riskIndicators) ? asset.detail.riskIndicators : []
                const exposure = getStringField((asset as any).exposure)
                const list = indicators.length > 0 ? indicators : (exposure === "Public" ? ["Public exposure"] : [])
                return (
                  <Card className="border-border/70 shadow-sm">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-semibold tracking-tight">Security checks</CardTitle>
                    </CardHeader>
                    <CardContent className="pt-0">
                      {list.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {list.map((item: any, idx: number) => {
                            const label = typeof item === "string" ? item : item?.label || item?.name || JSON.stringify(item)
                            return (
                              <Badge key={idx} variant="outline" className="text-sm font-normal border-chart-4/40 bg-chart-4/10 text-chart-4">
                                {label}
                              </Badge>
                            )
                          })}
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground py-2">—</p>
                      )}
                    </CardContent>
                  </Card>
                )
              })()}

              {/* Geo details */}
              <Card className="border-border/70 shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold tracking-tight">Geo details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-0 pt-0">
                  <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
                    <span className="text-sm text-muted-foreground shrink-0">Country</span>
                    <span className="text-sm font-medium">{getStringField((asset as any).country) || "—"}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
                    <span className="text-sm text-muted-foreground shrink-0">Region</span>
                    <span className="text-sm font-medium text-right break-words min-w-0">{getStringField((asset as any).region) || "—"}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50 last:border-0">
                    <span className="text-sm text-muted-foreground shrink-0">City</span>
                    <span className="text-sm font-medium text-right break-words min-w-0">{getStringField((asset as any).city) || "—"}</span>
                  </div>
                </CardContent>
              </Card>
            </>
          ) : isWebsite ? (
            <>
              {/* Website details: URL, Domain, IP, HTTPS, Status, Exposure */}
              <Card className="border-border/70 shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold tracking-tight">Website details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-0 pt-0">
                  <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
                    <span className="text-sm text-muted-foreground shrink-0">URL</span>
                    <span className="text-sm font-medium text-right break-words min-w-0">{getStringField((asset as any).url) || asset.name || "—"}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
                    <span className="text-sm text-muted-foreground shrink-0">Domain</span>
                    <span className="text-sm font-medium">{getStringField((asset as any).domain) || "—"}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
                    <span className="text-sm text-muted-foreground shrink-0">IP Address</span>
                    <span className="text-sm font-medium font-mono">{getStringField((asset as any).ipAddress) || "—"}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
                    <span className="text-sm text-muted-foreground shrink-0">HTTPS</span>
                    {getStringField((asset as any).hasHttps) ? (
                      <Badge variant="outline" className={
                        getStringField((asset as any).hasHttps) === "Yes"
                          ? "border-primary/40 bg-primary/10 text-primary text-sm font-normal"
                          : "border-chart-5/40 bg-chart-5/10 text-chart-5 text-sm font-normal"
                      }>
                        {getStringField((asset as any).hasHttps)}
                      </Badge>
                    ) : (
                      <span className="text-sm font-medium text-muted-foreground">—</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
                    <span className="text-sm text-muted-foreground shrink-0">Status</span>
                    {getStringField((asset as any).status) ? (
                      <Badge variant="outline" className={
                        getStringField((asset as any).status).toLowerCase() === "online" || getStringField((asset as any).status).toLowerCase() === "active"
                          ? "border-primary/40 bg-primary/10 text-primary text-sm font-normal"
                          : getStringField((asset as any).status).toLowerCase() === "offline" || getStringField((asset as any).status).toLowerCase() === "inactive"
                          ? "border-chart-5/40 bg-chart-5/10 text-chart-5 text-sm font-normal"
                          : "border-chart-4/40 bg-chart-4/10 text-chart-4 text-sm font-normal"
                      }>
                        {getStringField((asset as any).status)}
                      </Badge>
                    ) : (
                      <span className="text-sm font-medium text-muted-foreground">—</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50 last:border-0">
                    <span className="text-sm text-muted-foreground shrink-0">Exposure</span>
                    {getStringField((asset as any).exposure) ? (
                      <Badge variant="outline" className={
                        getStringField((asset as any).exposure) === "Public"
                          ? "border-chart-5/40 bg-chart-5/10 text-chart-5 text-sm font-normal"
                          : "border-primary/40 bg-primary/10 text-primary text-sm font-normal"
                      }>
                        {getStringField((asset as any).exposure)}
                      </Badge>
                    ) : (
                      <span className="text-sm font-medium text-muted-foreground">—</span>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Technology stack */}
              {(() => {
                const list = getArrayField((asset as any).technologyStack).length > 0
                  ? getArrayField((asset as any).technologyStack)
                  : getArrayField((asset as any).techStack)
                return (
                  <Card className="border-border/70 shadow-sm">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-semibold tracking-tight">Technology stack</CardTitle>
                    </CardHeader>
                    <CardContent className="pt-0">
                      {list.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {list.map((tech: any, idx: number) => (
                            <Badge key={idx} variant="outline" className="text-sm font-normal">
                              {typeof tech === "string" ? tech : tech.name || tech.technology || tech.version || JSON.stringify(tech)}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground py-2">—</p>
                      )}
                    </CardContent>
                  </Card>
                )
              })()}

              {/* Hosting provider */}
              <Card className="border-border/70 shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold tracking-tight">Hosting provider</CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <p className="text-sm font-medium">{getStringField((asset as any).hostingProvider) || getStringField((asset as any).hosting) || getStringField((asset as any).hosting_provider) || "—"}</p>
                </CardContent>
              </Card>

              {/* CMS/framework */}
              {(() => {
                const list = getArrayField((asset as any).cmsFramework)
                return (
                  <Card className="border-border/70 shadow-sm">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-semibold tracking-tight">CMS / framework</CardTitle>
                    </CardHeader>
                    <CardContent className="pt-0">
                      {list.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {list.map((item: any, idx: number) => (
                            <Badge key={idx} variant="outline" className="text-sm font-normal">
                              {typeof item === "string" ? item : item.name || item.framework || item.cms || JSON.stringify(item)}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground py-2">—</p>
                      )}
                    </CardContent>
                  </Card>
                )
              })()}

              {/* Security headers */}
              {(() => {
                const raw = (asset as any).securityHeaders
                const isArray = Array.isArray(raw)
                const isObject = raw != null && typeof raw === "object" && !Array.isArray(raw)
                const entries: { name: string; value: string }[] = isObject
                  ? Object.entries(raw).map(([k, v]) => ({ name: k, value: typeof v === "string" ? v : String(v ?? "") }))
                  : isArray
                    ? raw.map((h: any) => ({ name: typeof h === "string" ? h : h.name || h.header || "", value: typeof h === "string" ? "" : (h.value ?? h.present ?? "") }))
                    : []
                const hasAny = entries.length > 0 && entries.some((e) => e.name || e.value)
                return (
                  <Card className="border-border/70 shadow-sm">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-semibold tracking-tight">Security headers</CardTitle>
                    </CardHeader>
                    <CardContent className="pt-0">
                      {hasAny ? (
                        <div className="space-y-0">
                          {entries.map((e, idx) => (
                            <div key={idx} className="flex items-center justify-between gap-4 py-2 border-b border-border/50 last:border-0">
                              <span className="text-sm text-muted-foreground shrink-0 font-mono">{e.name || "—"}</span>
                              <span className="text-sm font-medium text-right break-words min-w-0">{e.value || "—"}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground py-2">—</p>
                      )}
                    </CardContent>
                  </Card>
                )
              })()}
            </>
          ) : isTechnology ? (
            <>
              {/* Vendor, version & category */}
              <section className="rounded-lg bg-muted/30 p-4">
                <h3 className="text-sm font-medium text-foreground mb-3">Vendor, version & category</h3>
                <div className="space-y-0">
                  <div className="flex items-center justify-between gap-4 py-2.5 border-b border-border/50">
                    <span className="text-sm text-muted-foreground shrink-0">Vendor</span>
                    <span className="text-sm font-medium text-right min-w-0 break-words">{getStringField((asset as any).vendor) || "—"}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5 border-b border-border/50">
                    <span className="text-sm text-muted-foreground shrink-0">Version</span>
                    <span className="text-sm font-medium font-mono text-right">{getStringField((asset as any).version) || getStringField((asset as any).productVersion) || "—"}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5 border-b border-border/50 last:border-0">
                    <span className="text-sm text-muted-foreground shrink-0">Category</span>
                    <span className="text-sm font-medium text-right min-w-0 break-words">{getStringField((asset as any).category) || "—"}</span>
                  </div>
                </div>
              </section>

              {/* Technology Information */}
              {(() => {
                const productName = getStringField((asset as any).productName) || asset.name
                const productVersion = getStringField((asset as any).productVersion)
                const cpe = getStringField((asset as any).cpe)
                const coverage = getStringField((asset as any).coverage)
                const stack = getStringField((asset as any).stack)
                
                return (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Technology Information</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Product Name</span>
                        <span className="font-medium">{productName || "-"}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Product Version</span>
                        <span className="font-medium font-mono">{productVersion || "-"}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">CPE</span>
                        <span className="font-medium font-mono text-xs">{cpe || "-"}</span>
                      </div>
                      {coverage && (
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Coverage</span>
                          <span className="font-medium">{coverage}</span>
                        </div>
                      )}
                      {stack && (
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Stack</span>
                          <span className="font-medium">{stack}</span>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )
              })()}

              {/* Associated asset (matches asset_id + asset_type) */}
              {(() => {
                const techAssetId = (asset as any).assetId != null ? String((asset as any).assetId) : (asset as any).asset_id != null ? String((asset as any).asset_id) : ""
                const techAssetType = getStringField((asset as any).assetType) || getStringField((asset as any).asset_type) || ""
                const tabId = techAssetType ? (ASSET_TYPE_TO_TAB[techAssetType.toLowerCase()] ?? (techAssetType as AssetTypeId)) : null
                const list: any[] = tabId && assetListsByType?.[tabId] ? (assetListsByType[tabId] ?? []) : []
                const associatedAsset = techAssetId && list.length > 0
                  ? list.find((a: any) => String(a?.id) === techAssetId || Number(a?.id) === Number(techAssetId))
                  : null
                const associatedName = associatedAsset
                  ? (associatedAsset.website_url ?? associatedAsset.url ?? associatedAsset.hostname ?? associatedAsset.domain_name ?? associatedAsset.name ?? associatedAsset.ip_address ?? `ID ${associatedAsset.id}`)
                  : null
                if (!associatedName) return null
                return (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Associated asset</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-1">
                      <p className="text-sm font-medium truncate" title={associatedName}>{associatedName}</p>
                      {techAssetType && (
                        <p className="text-xs text-muted-foreground">Type: {techAssetType}</p>
                      )}
                    </CardContent>
                  </Card>
                )
              })()}
            </>
          ) : isDns ? (
            <>
              {/* DNS Record Information */}
              {(() => {
                const recordName = asset.name
                const recordType = getStringField((asset as any).recordType) || getStringField((asset as any).type)
                const value = getStringField((asset as any).value)
                const ttl = getStringField((asset as any).ttl)
                const priority = getStringField((asset as any).priority)
                const assetId = getStringField((asset as any).assetId)
                
                return (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">DNS Record Information</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Record Name</span>
                        <span className="font-medium font-mono">{recordName || "-"}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Record Type</span>
                        <Badge variant="outline" className="border-chart-2/40 bg-chart-2/10 text-chart-2 font-mono uppercase">
                          {recordType || "-"}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Value</span>
                        <span className="font-medium font-mono text-xs break-all text-right max-w-[60%]">{value || "-"}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">TTL</span>
                        <span className="font-medium font-mono">{ttl || "-"}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Priority</span>
                        <span className="font-medium font-mono">{priority || "-"}</span>
                      </div>
                      {assetId && (
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Asset ID</span>
                          <span className="font-medium font-mono text-xs">{assetId}</span>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )
              })()}
            </>
          ) : isBin ? (
            <>
              {/* Card Bin Information */}
              {(() => {
                const binNumber = asset.name || getStringField((asset as any).binNumber)
                const brand = getStringField((asset as any).brand)
                const cardType = getStringField((asset as any).cardType)
                const level = getStringField((asset as any).level)
                const country = getStringField((asset as any).country)
                const issuerBank = getStringField((asset as any).issuerBank)
                
                return (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Card Bin Information</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">BIN Number</span>
                        <span className="font-medium font-mono">{binNumber || "-"}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Brand</span>
                        {brand ? (
                          <Badge variant="outline" className="border-chart-1/40 bg-chart-1/10 text-chart-1">
                            {brand}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Card Type</span>
                        <span className="font-medium capitalize">{cardType || "-"}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Level</span>
                        <span className="font-medium capitalize">{level || "-"}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Country</span>
                        <span className="font-medium">{country || "-"}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Issuer Bank</span>
                        <span className="font-medium">{issuerBank || "-"}</span>
                      </div>
                    </CardContent>
                  </Card>
                )
              })()}
            </>
          ) : isExecutive ? (
            <>
              {/* Executive Information */}
              {(() => {
                const executiveName = asset.name
                const position = getStringField((asset as any).position)
                const currentlyWorking = getStringField((asset as any).currentlyWorking)
                const socialMediaProfiles = getStringField((asset as any).socialMediaProfiles)
                const socialProfilesList = getArrayField(asset.detail?.relationships?.find((r: any) => r.label === "Social Media")?.items)
                
                return (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Executive Information</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Executive Name</span>
                        <span className="font-medium">{executiveName || "-"}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Position</span>
                        <span className="font-medium">{position || "-"}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Currently Working</span>
                        {currentlyWorking ? (
                          <Badge variant={currentlyWorking.toLowerCase() === "yes" ? "default" : "secondary"} className={currentlyWorking.toLowerCase() === "yes" ? "bg-primary/20 text-primary border-primary/40" : ""}>
                            {currentlyWorking}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Social Media Profiles</span>
                        {socialMediaProfiles ? (
                          <span className="font-medium">{socialMediaProfiles}</span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </div>
                      {socialProfilesList.length > 0 && (
                        <div className="flex flex-col gap-2 pt-2 border-t">
                          <span className="text-muted-foreground text-xs">Social Media Platforms:</span>
                          <div className="flex flex-wrap gap-2">
                            {socialProfilesList.map((profile: string, idx: number) => (
                              <Badge key={idx} variant="outline" className="text-xs">
                                {profile}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )
              })()}
            </>
          ) : isThirdPartyWebsite ? (
            <>
              {/* Third-Party Website Information */}
              {(() => {
                const websiteUrl = asset.name || getStringField((asset as any).url) || getStringField((asset as any).website_url)
                const domain = getStringField((asset as any).domain)
                const orgId = getStringField((asset as any).orgId)
                const firstSeen = getStringField((asset as any).firstSeen)
                const lastSeen = getStringField((asset as any).lastSeen)
                
                // Format dates
                const formatDate = (dateStr: string) => {
                  if (!dateStr || dateStr === "-") return "-"
                  return dateStr.includes("T") ? dateStr.split("T")[0] : dateStr
                }
                
                return (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Third-Party Website Information</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Website URL</span>
                        <span className="font-medium font-mono text-xs break-all text-right max-w-[60%]">{websiteUrl || "-"}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Domain</span>
                        <span className="font-medium">{domain || "-"}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Organization ID</span>
                        <span className="font-medium font-mono text-xs">{orgId || "-"}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">First Seen</span>
                        <span className="font-medium">{formatDate(firstSeen || "")}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Last Seen</span>
                        <span className="font-medium">{formatDate(lastSeen || "")}</span>
                      </div>
                    </CardContent>
                  </Card>
                )
              })()}
            </>
          ) : isSocialMedia ? (
            <>
              {/* Social Media Information */}
              {(() => {
                const profileUrl = getStringField((asset as any).profileUrl) || asset.name
                const profileName = getStringField((asset.detail?.metadata?.find((m: any) => m.label === "Profile Name")?.value))
                const platform = getStringField((asset as any).platform)
                const firstName = getStringField((asset as any).firstName)
                const verification = getStringField((asset as any).verification)
                const lastSeen = getStringField((asset as any).lastSeen)
                const impersonationRisk = getStringField((asset as any).impersonationRisk)
                
                // Format date
                const formatDate = (dateStr: string) => {
                  if (!dateStr || dateStr === "-") return "-"
                  return dateStr.includes("T") ? dateStr.split("T")[0] : dateStr
                }
                
                return (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Social Media Information</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Profile URL</span>
                        <span className="font-medium font-mono text-xs break-all text-right max-w-[60%]">{profileUrl || "-"}</span>
                      </div>
                      {profileName && (
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Profile Name</span>
                          <span className="font-medium">{profileName}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Platform</span>
                        {platform ? (
                          <Badge variant="outline" className="border-primary/40 bg-primary/10 text-primary capitalize">
                            {platform}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">First Name</span>
                        <span className="font-medium">{firstName || "-"}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Verification</span>
                        {verification ? (
                          <Badge variant={verification.toLowerCase() === "verified" ? "default" : "secondary"} className={verification.toLowerCase() === "verified" ? "bg-primary/20 text-primary border-primary/40" : ""}>
                            {verification}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Last Seen</span>
                        <span className="font-medium">{formatDate(lastSeen || "")}</span>
                      </div>
                      {impersonationRisk && (
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Impersonation Risk</span>
                          <Badge
                            variant="outline"
                            className={cn(
                              impersonationRisk.toLowerCase() === "high" &&
                                "border-rose-500/40 bg-rose-500/15 text-rose-300",
                              impersonationRisk.toLowerCase() === "medium" &&
                                "border-amber-500/40 bg-amber-500/15 text-amber-300",
                              impersonationRisk.toLowerCase() !== "high" &&
                                impersonationRisk.toLowerCase() !== "medium" &&
                                "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
                            )}
                          >
                            {impersonationRisk}
                          </Badge>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )
              })()}
            </>
          ) : isOpenPort ? (
            <>
              {/* Open Port Information */}
              {(() => {
                const serviceName = asset.name || getStringField((asset as any).serviceName)
                const port = getStringField((asset as any).port)
                const protocol = getStringField((asset as any).protocol)
                const state = getStringField((asset as any).state)
                const ipId = getStringField((asset as any).ipId)
                const banner = getStringField((asset as any).banner)
                const productName = getStringField((asset as any).productName)
                const firstSeen = getStringField((asset as any).firstSeen)
                const lastSeen = getStringField((asset as any).lastSeen)
                
                // Format date
                const formatDate = (dateStr: string) => {
                  if (!dateStr || dateStr === "-") return "-"
                  return dateStr.includes("T") ? dateStr.split("T")[0] : dateStr
                }
                
                return (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Open Port Information</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Service Name</span>
                        <span className="font-medium">{serviceName || "-"}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Port</span>
                        <span className="font-medium font-mono">{port || "-"}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Protocol</span>
                        <span className="font-medium font-mono uppercase">{protocol || "-"}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">State</span>
                        {state ? (
                          <Badge variant={state.toLowerCase() === "open" ? "default" : "secondary"} className={state.toLowerCase() === "open" ? "bg-primary/20 text-primary border-primary/40" : ""}>
                            {state}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">IP ID</span>
                        <span className="font-medium font-mono text-xs">{ipId || "-"}</span>
                      </div>
                      {banner && (
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Banner</span>
                          <span className="font-medium font-mono text-xs break-all text-right max-w-[60%]">{banner}</span>
                        </div>
                      )}
                      {productName && (
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Product Name</span>
                          <span className="font-medium">{productName}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">First Seen</span>
                        <span className="font-medium">{formatDate(firstSeen || "")}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Last Seen</span>
                        <span className="font-medium">{formatDate(lastSeen || "")}</span>
                      </div>
                    </CardContent>
                  </Card>
                )
              })()}

              {/* IP and hostname */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">IP and hostname</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">IP</span>
                    <span className="font-medium font-mono text-xs break-all text-right max-w-[60%]">{getStringField((asset as any).assetIp) || "-"}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Hostname</span>
                    <span className="font-medium break-all text-right max-w-[60%]">{getStringField((asset as any).host) || getStringField((asset as any).asset) || "-"}</span>
                  </div>
                </CardContent>
              </Card>
            </>
          ) : (
            <>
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
            </>
          )}

          {/* Risk Indicators */}
          {!isHostname && asset.detail.riskIndicators.length > 0 && (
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
          )}

          {/* Tags */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Tags</CardTitle>
            </CardHeader>
            <CardContent>
              {(() => {
                const rawTags = Array.isArray((asset as any)?.tags)
                  ? (asset as any).tags
                  : Array.isArray(asset.detail?.tags)
                    ? asset.detail.tags
                    : []
                const tags = rawTags
                  .map((tag: unknown) => String(tag || "").trim())
                  .filter((tag: string) => tag.length > 0)
                if (tags.length === 0) {
                  return <p className="text-sm text-muted-foreground">No tags assigned.</p>
                }
                return (
                  <div className="flex flex-wrap gap-2">
                    {tags.map((tag: string) => (
                      <Badge key={tag} variant="outline" className="gap-1">
                        <span
                          className="inline-block h-2 w-2 rounded-full"
                          style={{ backgroundColor: getTagColor?.(tag) || "currentColor" }}
                        />
                        {tag}
                      </Badge>
                    ))}
                  </div>
                )
              })()}
            </CardContent>
          </Card>
            </div>
          </div>
        </div>
    </>
  )
}, (prevProps, nextProps) => {
  return prevProps.asset.id === nextProps.asset.id
})
