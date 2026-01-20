"use client"

import React, { useMemo, useState, useEffect, useCallback } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useOrganizations } from "@/hooks/use-organizations"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useAssets } from "@/hooks/use-assets"
import { toast } from "@/hooks/use-toast"
import { transformAssets } from "@/lib/asset-transform"
import { DeleteConfirmationModal } from "@/components/shared/delete-confirmation-modal"
import { cn } from "@/lib/utils"
import type { AssetListRow } from "@/types/assets"
import {
  AlertCircle,
  AlertTriangle,
  Activity,
  Ban,
  CalendarClock,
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
  Sparkles,
  ShieldAlert,
  ShieldCheck,
  Cpu,
  SlidersHorizontal,
  Trash2,
  X,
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
  { id: "hosts", label: "Hostnames" },
  { id: "ips", label: "IPs" },
  { id: "portsServices", label: "Open Ports" },
  { id: "certificates", label: "Certificates" },
  { id: "webAssets", label: "Websites" },
  { id: "technologies", label: "Technologies" },
  { id: "dns", label: "DNS" },
  { id: "bins", label: "Card BINs" },
  { id: "executives", label: "Executives" },
  { id: "thirdPartyWebsites", label: "ThirdParty Websites" },
  { id: "social", label: "Social Media" },
]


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
  portsServices: [
    { key: "identity", label: "Asset", className: "w-[320px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "w-[200px] text-right" },
  ],
  certificates: [
    { key: "identity", label: "Asset", className: "min-w-[200px] max-w-[280px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "min-w-[150px] max-w-[180px] text-right" },
  ],
  webAssets: [
    { key: "identity", label: "Asset", className: "w-[320px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "w-[200px] text-right" },
  ],
  technologies: [
    { key: "identity", label: "Asset", className: "w-[320px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "w-[200px] text-right" },
  ],
  dns: [
    { key: "identity", label: "Asset", className: "w-[320px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "w-[200px] text-right" },
  ],
  bins: [
    { key: "identity", label: "Asset", className: "w-[320px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "w-[200px] text-right" },
  ],
  executives: [
    { key: "identity", label: "Asset", className: "w-[320px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "w-[200px] text-right" },
  ],
  thirdPartyWebsites: [
    { key: "identity", label: "Asset", className: "w-[320px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "w-[200px] text-right" },
  ],
  social: [
    { key: "identity", label: "Asset", className: "w-[320px]" },
    { key: "attributes", label: "Core Attributes" },
    { key: "riskStatus", label: "Risk & Status", className: "w-[200px] text-right" },
  ],
}

// Dynamic filter definitions - will be populated from actual data
const getFilterDefinitions = (): Record<AssetTypeId, FilterDef[]> => {
  return {
    domains: [
      { key: "tld", label: "TLD", options: [] }, // Will be populated dynamically
      { key: "registrar", label: "Registrar", options: [] },
      { key: "expiryStatus", label: "Expiry Status", options: [] },
      { key: "dnsProvider", label: "DNS Provider", options: [] },
    ],
    hosts: [
      { key: "environment", label: "Environment", options: [] },
      { key: "ownerTeam", label: "Owner Team", options: [] },
    ],
    ips: [
      { key: "asn", label: "ASN", options: [] },
      { key: "country", label: "Country", options: [] },
      { key: "provider", label: "Cloud Provider", options: [] },
      { key: "exposure", label: "Exposure Type", options: [] },
    ],
    portsServices: [
      { key: "protocol", label: "Protocol", options: [] },
      { key: "serviceTier", label: "Service Tier", options: [] },
    ],
    certificates: [
      { key: "issuer", label: "Issuer", options: [] },
      { key: "status", label: "Status", options: [] },
    ],
    webAssets: [
      { key: "hosting", label: "Hosting", options: [] },
      { key: "exposure", label: "Exposure", options: [] },
    ],
    technologies: [
      { key: "stack", label: "Stack", options: [] },
      { key: "coverage", label: "Coverage", options: [] },
    ],
    dns: [
      { key: "type", label: "Type", options: [] },
      { key: "ttl", label: "TTL", options: [] },
    ],
    bins: [
      { key: "region", label: "Region", options: [] },
      { key: "exposure", label: "Exposure", options: [] },
    ],
    executives: [
      { key: "platform", label: "Platform", options: [] },
      { key: "role", label: "Role", options: [] },
    ],
    thirdPartyWebsites: [
      { key: "provider", label: "Provider", options: [] },
      { key: "exposure", label: "Exposure", options: [] },
    ],
    social: [
      { key: "platform", label: "Platform", options: [] },
      { key: "verification", label: "Verified", options: [] },
      { key: "impersonationRisk", label: "Impersonation Risk", options: [] },
    ],
  }
}

const searchFieldsByType: Record<AssetTypeId, string[]> = {
  domains: ["name", "registrar", "dnsProvider"],
  hosts: ["name", "domain", "ip"],
  ips: ["name", "asn", "provider", "country"],
  portsServices: ["name", "host", "port"],
  certificates: ["name", "issuer", "expiry"],
  webAssets: ["name", "hosting", "exposure"],
  technologies: ["name", "version", "coverage"],
  dns: ["name", "type", "value"],
  bins: ["name", "issuer", "region"],
  executives: ["name", "role", "platform"],
  thirdPartyWebsites: ["name", "provider", "exposure"],
  social: ["name", "platform", "verification"],
}

const searchPlaceholdersByType: Record<AssetTypeId, string> = {
  domains: "Search domain, registrar, keyword...",
  hosts: "Search hostname, parent domain, IP...",
  ips: "Search IP, ASN, country, keyword...",
  portsServices: "Search service, port, protocol...",
  certificates: "Search certificate, issuer, expiry...",
  webAssets: "Search website, hosting, exposure...",
  technologies: "Search technology, version, stack...",
  dns: "Search DNS record, type, value...",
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
      return row.registrar ? `Registrar: ${row.registrar}` : row.dnsProvider ? `DNS: ${row.dnsProvider}` : undefined
    case "hosts":
      return [row.domain, row.ip].filter(Boolean).join(" • ")
    case "ips":
      return [row.asn, row.country].filter(Boolean).join(" • ")
    case "portsServices": {
      const portProtocol = row.port ? `${row.port}${row.protocol ? `/${row.protocol}` : ""}` : ""
      return [row.host, portProtocol].filter(Boolean).join(" • ")
    }
    case "certificates":
      return [row.issuer, row.expiry].filter(Boolean).join(" • ")
    case "webAssets":
      return [row.hosting, row.exposure].filter(Boolean).join(" • ")
    case "technologies":
      return [row.version, row.coverage].filter(Boolean).join(" • ")
    case "dns":
      return [row.type, row.value].filter(Boolean).join(" • ")
    case "bins":
      return [row.issuer, row.region].filter(Boolean).join(" • ")
    case "executives":
      return [row.role, row.platform].filter(Boolean).join(" • ")
    case "thirdPartyWebsites":
      return [row.provider, row.exposure].filter(Boolean).join(" • ")
    case "social":
      return [row.platform, row.verification].filter(Boolean).join(" • ")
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

export default function AssetsPage() {
  const router = useRouter()
  const { organizations, selectedOrganization } = useOrganizations()
  const { selectedOrganizations: selectedOrgIds } = useCubeSightUI()
  const [activeType, setActiveType] = useState<AssetTypeId>("domains")
  const [isSwitching, setIsSwitching] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [assetToDelete, setAssetToDelete] = useState<{ id: string; name: string } | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  // Determine which organization IDs to use for filtering
  // If selectedOrgIds is empty array, it means "All organizations" is selected - show all
  // If selectedOrgIds has values, filter by those organizations
  const orgIdsForFiltering = selectedOrgIds && selectedOrgIds.length > 0 ? selectedOrgIds : undefined

  // Fetch assets from API for the active type
  // Filtering by selected organizations is handled in useAssets hook
  const { data: apiAssets, loading: apiLoading, error: apiError, refetch: refetchAssets, remove } = useAssets({
    assetType: activeType,
    enabled: true,
    orgIds: orgIdsForFiltering,
  })
  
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
        toast({
          title: "Success",
          description: "Asset deleted successfully",
        })
        setDeleteModalOpen(false)
        setAssetToDelete(null)
        refetchAssets()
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

  const handleRowClick = useCallback((row: AssetRow) => {
    setSelectedAsset(row)
  }, [])

  const handleCloseDrawer = useCallback(() => {
    setSelectedAsset(null)
  }, [])
  
  // Transform API assets to UI format
  const transformedApiAssets = useMemo(() => {
    if (!apiAssets || apiAssets.length === 0) {
      return []
    }
    
    // Ensure apiAssets is an array
    const assetsArray = Array.isArray(apiAssets) ? apiAssets : []
    if (assetsArray.length === 0) {
      return []
    }
    
    const orgName = selectedOrganization?.name || organizations[0]?.name || "Unknown"
    try {
      const transformed = transformAssets(assetsArray, activeType, orgName) as AssetRow[]
      return transformed || []
    } catch (error) {
      return []
    }
  }, [apiAssets, activeType, selectedOrganization, organizations])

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
  const [contextFilters, setContextFilters] = useState<Record<string, string>>({})
  const [selectedAsset, setSelectedAsset] = useState<AssetRow | null>(null)
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 50

  useEffect(() => {
    setContextFilters({})
    setSelectedAsset(null)
    setStatusFilter("All")
    setRiskFilter("All")
    setShowAdvancedFilters(false)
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
  
  // Generate dynamic filter options from actual data (no hardcoded mock values)
  const contextFiltersForType = useMemo(() => {
    const baseFilters = getFilterDefinitions()[activeType]
    return baseFilters.map(filter => {
      // Extract unique values from activeRows for this filter key
      const uniqueValues = Array.from(
        new Set(
          activeRows
            .map(row => {
              const value = row[filter.key]
              return value ? String(value) : null
            })
            .filter(Boolean) as string[]
        )
      ).sort()
      
      return {
        ...filter,
        options: uniqueValues, // Use actual data values only
      }
    })
  }, [activeRows, activeType])
  
  const searchFields = searchFieldsByType[activeType]
  const searchPlaceholder = searchPlaceholdersByType[activeType]
  const primaryFiltersForType = useMemo(() => contextFiltersForType.slice(0, 2), [contextFiltersForType])
  const advancedFiltersForType = useMemo(() => contextFiltersForType.slice(2), [contextFiltersForType])
  const hasAdvancedFilters = advancedFiltersForType.length > 0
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
      return matchesStatus && matchesRisk && matchesContext && matchesSearch
    })
  }, [activeRows, contextFilters, contextFiltersForType, riskFilter, searchFields, searchQuery, statusFilter])

  // Pagination calculations
  const totalPages = Math.ceil(filteredRows.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const paginatedRows = useMemo(() => {
    return filteredRows.slice(startIndex, endIndex)
  }, [filteredRows, startIndex, endIndex])

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery, statusFilter, riskFilter, contextFilters])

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
                    <div
                      key={stat.label}
                      className="rounded-xl border border-border/70 bg-muted/20 px-4 py-3 text-left"
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-xs uppercase text-muted-foreground">{stat.label}</p>
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-muted/40">
                          <Icon className="h-4 w-4 text-muted-foreground" />
                        </span>
                      </div>
                      <p className={cn("mt-2 text-2xl font-semibold", toneClass)}>{stat.value.toLocaleString()}</p>
                      {stat.hint ? <p className="text-xs text-muted-foreground">{stat.hint}</p> : null}
                    </div>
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
                    {filteredRows.length > itemsPerPage && (
                      <span className="ml-2">
                        (Page {currentPage} of {totalPages})
                      </span>
                    )}
                  </p>
                </div>
                <div className="text-xs text-muted-foreground">
                  {isSwitching || apiLoading ? "Updating inventory..." : apiError ? "Error loading data" : "Live data snapshot"}
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="max-h-[620px] overflow-auto overflow-x-hidden">
                  <TooltipProvider>
                    <Table className={cn(
                      "border-separate border-spacing-y-2 w-full",
                      activeType === "certificates" ? "table-auto" : "table-fixed"
                    )}>
                      <TableHeader className="sticky top-0 z-10 bg-card/95 backdrop-blur">
                        <TableRow>
                          {activeColumns.map((column) => (
                            <TableHead
                              key={column.key}
                              className={cn(
                                "text-xs font-semibold uppercase tracking-wide text-muted-foreground",
                                column.key === "attributes" 
                                  ? activeType === "certificates" 
                                    ? "w-[40%] min-w-[300px]" 
                                    : "w-auto"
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
                        {(isSwitching || apiLoading) &&
                          Array.from({ length: 6 }).map((_, rowIndex) => (
                            <TableRow key={`skeleton-${rowIndex}`} className="group">
                              {activeColumns.map((column, colIndex) => (
                                <TableCell
                                  key={column.key}
                                  className={cn(
                                    "bg-muted/20 px-4 py-4",
                                    colIndex === 0 && "rounded-l-2xl",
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
                        {!isSwitching && !apiLoading && apiError && (
                          <TableRow>
                            <TableCell colSpan={activeColumns.length + 1} className="py-16 text-center">
                              <div className="flex flex-col items-center gap-3 text-muted-foreground">
                                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
                                  <AlertCircle className="h-5 w-5 text-destructive" />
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
                            <TableCell colSpan={activeColumns.length + 1} className="py-16 text-center">
                              <div className="flex flex-col items-center gap-3 text-muted-foreground">
                                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/40">
                                  <FileSearch className="h-5 w-5" />
                                </div>
                                <div>
                                  <p className="text-sm font-medium text-foreground">No assets found</p>
                                  <p className="text-xs text-muted-foreground">
                                    No {assetTypeMeta[activeType].label.toLowerCase()} assets available.{" "}
                                    <Link href="/assets/new" className="text-primary hover:underline">
                                      Add your first asset
                                    </Link>
                                    {" "}to get started.
                                  </p>
                                </div>
                              </div>
                            </TableCell>
                          </TableRow>
                        )}
                        {!isSwitching && !apiLoading && !apiError && filteredRows.length === 0 && activeRows.length > 0 && (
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
                        {!isSwitching && !apiLoading && !apiError &&
                          paginatedRows.map((row) => (
                            <AssetTableRow
                              key={row.id}
                              row={row}
                              activeColumns={activeColumns}
                              activeType={activeType}
                              onRowClick={handleRowClick}
                              onDeleteClick={handleDeleteClick}
                              router={router}
                            />
                          ))}
                      </TableBody>
                    </Table>
                  </TooltipProvider>
                </div>
                {filteredRows.length > itemsPerPage && (
                  <div className="flex items-center justify-between border-t border-border/70 px-4 py-3">
                    <div className="text-xs text-muted-foreground">
                      Showing {startIndex + 1} to {Math.min(endIndex, filteredRows.length)} of {filteredRows.length.toLocaleString()} results
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                        disabled={currentPage === 1}
                        className="h-8"
                      >
                        <ChevronLeft className="mr-1 h-4 w-4" />
                        Previous
                      </Button>
                      <div className="flex items-center gap-1">
                        {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                          let pageNum: number
                          if (totalPages <= 5) {
                            pageNum = i + 1
                          } else if (currentPage <= 3) {
                            pageNum = i + 1
                          } else if (currentPage >= totalPages - 2) {
                            pageNum = totalPages - 4 + i
                          } else {
                            pageNum = currentPage - 2 + i
                          }
                          return (
                            <Button
                              key={pageNum}
                              variant={currentPage === pageNum ? "default" : "outline"}
                              size="sm"
                              onClick={() => setCurrentPage(pageNum)}
                              className="h-8 w-8 p-0"
                            >
                              {pageNum}
                            </Button>
                          )
                        })}
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                        disabled={currentPage === totalPages}
                        className="h-8"
                      >
                        Next
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </main>
      </div>

      {selectedAsset && <AssetDetailDrawer asset={selectedAsset} onClose={handleCloseDrawer} />}
      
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
    </div>
  )
}

// Memoized table row component for performance
const AssetTableRow = React.memo(({
  row,
  activeColumns,
  activeType,
  onRowClick,
  onDeleteClick,
  router,
}: {
  row: AssetRow
  activeColumns: ColumnDef[]
  activeType: AssetTypeId
  onRowClick: (row: AssetRow) => void
  onDeleteClick: (assetId: string, assetName: string) => void
  router: ReturnType<typeof useRouter>
}) => {
  const handleViewClick = useCallback((event: React.MouseEvent) => {
    event.stopPropagation()
    onRowClick(row)
  }, [onRowClick, row])

  const handleEditClick = useCallback((event: React.MouseEvent) => {
    event.stopPropagation()
    router.push(`/assets/${row.id}/edit?type=${activeType}`)
  }, [router, row.id, activeType])

  const handleDeleteClick = useCallback((event: React.MouseEvent) => {
    event.stopPropagation()
    onDeleteClick(row.id, row.name)
  }, [onDeleteClick, row.id, row.name])

  return (
    <TableRow
      className="group cursor-pointer transition"
      onClick={() => onRowClick(row)}
    >
      {activeColumns.map((column, index) => (
        <TableCell
          key={column.key}
          className={cn(
            "bg-muted/20 px-3 sm:px-4 py-4 align-top text-sm transition group-hover:bg-muted/40",
            index === 0 && "rounded-l-2xl",
            column.key === "attributes" 
              ? "w-auto min-w-0 max-w-none overflow-hidden" 
              : column.className,
          )}
          style={column.key === "attributes" ? { maxWidth: "100%", overflow: "hidden" } : undefined}
        >
          <div className={column.key === "attributes" ? "min-w-0 w-full overflow-hidden" : ""}>
            {renderCell(row, column.key, activeType)}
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
              <DropdownMenuItem onClick={handleEditClick}>
                <Edit className="mr-2 h-4 w-4" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={handleDeleteClick}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </DropdownMenuItem>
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
    prevProps.activeColumns.length === nextProps.activeColumns.length
  )
})

function renderCell(row: AssetRow, key: string, activeType: AssetTypeId) {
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
            <span className="text-sm font-semibold text-foreground break-words">{row.name}</span>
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
    return <span className="text-sm text-muted-foreground">{formatDate(row.lastSeen)}</span>
  }
  const value = row[key]
  return <span>{typeof value === "string" ? value : "-"}</span>
}

const AssetDetailDrawer = React.memo(({ asset, onClose }: { asset: AssetRow; onClose: () => void }) => {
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
}, (prevProps, nextProps) => {
  return prevProps.asset.id === nextProps.asset.id
})
