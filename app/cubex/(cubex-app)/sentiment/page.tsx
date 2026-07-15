"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "@/components/charts/dynamic-charts"
import { ChartContainer } from "@/components/ui/chart"
import { Sector } from "recharts"
import { useToast } from "@/components/ui/use-toast"
import { useOrganizations } from "@/hooks/use-organizations"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { useCubeXRbac } from "@/hooks/use-cubex-rbac"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { matchesSelectedOrganization } from "@/lib/cubex-org-ids"
import { cn } from "@/lib/utils"
import { ExternalLink, Eye, Loader2, Pencil, Plus, Trash2, X } from "lucide-react"

type PlatformValue = "X" | "FACEBOOK" | "INSTAGRAM" | "REDDIT" | "TIKTOK" | "OTHER"
type SentimentValue = "NEGATIVE" | "NEUTRAL" | "POSITIVE"
type RiskLevelValue = "HIGH" | "MEDIUM" | "LOW" | "INFORMATIONAL"

type SentimentPost = {
  id: string
  postId: string
  platform: PlatformValue
  orgId: string
  organization: string
  keyword: string
  sentiment: SentimentValue
  riskLevel: RiskLevelValue
  contentSnippet: string
  fullPostContent: string
  sourceUrl: string
  dateOfCreation: string
  provider: string
  providerPostId: string
  authorName: string
  authorUsername: string
  authorProfileUrl: string
}

type ApiListResponse<T> = {
  data?: T[]
  total?: number
  page?: number
  limit?: number
}

type MentionsTrendPoint = {
  date: string
  label: string
  mentions: number
}

const PLATFORM_OPTIONS: { label: string; value: PlatformValue }[] = [
  { label: "X", value: "X" },
  { label: "Facebook", value: "FACEBOOK" },
  { label: "Instagram", value: "INSTAGRAM" },
  { label: "Reddit", value: "REDDIT" },
  { label: "TikTok", value: "TIKTOK" },
  { label: "Other", value: "OTHER" },
]

const SENTIMENT_OPTIONS: { label: string; value: SentimentValue }[] = [
  { label: "Negative", value: "NEGATIVE" },
  { label: "Neutral", value: "NEUTRAL" },
  { label: "Positive", value: "POSITIVE" },
]

const RISK_LEVEL_OPTIONS: { label: string; value: RiskLevelValue }[] = [
  { label: "High", value: "HIGH" },
  { label: "Medium", value: "MEDIUM" },
  { label: "Low", value: "LOW" },
  { label: "Informational", value: "INFORMATIONAL" },
]

const DEFAULT_PAGE_SIZE = 10
const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const
const ANALYTICS_PAGE_SIZE = 100
const MAX_ANALYTICS_RECORDS = 5000
const MENTIONS_CHART_COLOR = "#A78BFA"
const MENTIONS_CHART_FILL = "#7C3AED"
const SENTIMENT_COLORS: Record<SentimentValue, string> = {
  NEGATIVE: "#9257c9",
  NEUTRAL: "#7C5BC8",
  POSITIVE: "#B794F6",
}

const RISK_COLORS: Record<RiskLevelValue, string> = {
  HIGH: "#B794F6",
  MEDIUM: "#9257c9",
  LOW: "#673199",
  INFORMATIONAL: "#4C1D95",
}

const DARK_TOOLTIP_STYLE = {
  backgroundColor: "rgba(15, 23, 42, 0.92)",
  border: "1px solid rgba(148, 163, 184, 0.25)",
  borderRadius: "10px",
  color: "#e2e8f0",
}

function formatEnumLabel(value: string | undefined): string {
  if (!value) return "-"
  if (value === "X") return "X"
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ")
}

function formatDateOnly(value: string | undefined): string {
  if (!value) return "-"
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    return value.slice(0, 10)
  }
  return parsed.toISOString().slice(0, 10)
}

function formatTrendDateLabel(value: string): string {
  const parsed = new Date(`${value}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return value
  return new Intl.DateTimeFormat("en", { day: "numeric", month: "short" }).format(parsed)
}

function buildDateRange(startDate: string, endDate: string): string[] {
  if (!startDate || !endDate) return []
  const start = new Date(`${startDate}T00:00:00`)
  const end = new Date(`${endDate}T00:00:00`)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) return []

  const dates: string[] = []
  const cursor = new Date(start)
  while (cursor <= end) {
    if (dates.length >= 120) return []
    dates.push(cursor.toISOString().slice(0, 10))
    cursor.setDate(cursor.getDate() + 1)
  }
  return dates
}

function getAuthorDisplayName(post: Pick<SentimentPost, "authorName" | "authorUsername">): string {
  return post.authorName || post.authorUsername || "-"
}

function normalizeSentimentPost(item: any, organizationLookup: Record<string, string>): SentimentPost {
  const orgId = String(item?.org_id ?? item?.organization?.org_id ?? "")
  const organizationName =
    item?.organizationName ??
    item?.organization_name ??
    item?.organization?.name ??
    item?.organization?.brandName ??
    organizationLookup[orgId] ??
    "-"

  return {
    id: String(item?.id ?? item?.postId ?? Math.random().toString(36).slice(2)),
    postId: String(item?.postId ?? item?.post_id ?? "-"),
    platform: String(item?.platform ?? "OTHER").toUpperCase() as PlatformValue,
    orgId,
    organization: organizationName,
    keyword: String(item?.keyword ?? ""),
    sentiment: String(item?.sentiment ?? "NEUTRAL").toUpperCase() as SentimentValue,
    riskLevel: String(item?.riskLevel ?? item?.risk_level ?? "LOW").toUpperCase() as RiskLevelValue,
    contentSnippet: String(item?.contentSnippet ?? item?.content_snippet ?? ""),
    fullPostContent: String(item?.fullPostContent ?? item?.full_post_content ?? ""),
    sourceUrl: String(item?.sourceUrl ?? item?.source_url ?? ""),
    dateOfCreation: String(item?.dateOfCreation ?? item?.date_of_creation ?? item?.createdAt ?? ""),
    provider: String(item?.provider ?? ""),
    providerPostId: String(item?.providerPostId ?? item?.provider_post_id ?? ""),
    authorName: String(item?.authorName ?? item?.author_name ?? ""),
    authorUsername: String(item?.authorUsername ?? item?.author_username ?? ""),
    authorProfileUrl: String(item?.authorProfileUrl ?? item?.author_profile_url ?? ""),
  }
}

export default function SentimentAnalysisPage() {
  const { toast } = useToast()
  const { organizations, selectedOrganizationId } = useOrganizations()
  const { selectedOrganizations } = useThreatHubUI()
  const { isInternalUser } = useCurrentUserProfile()
  const { canManageSentiment } = useCubeXRbac()
  const postsFetchIdRef = useRef(0)
  const analyticsFetchIdRef = useRef(0)
  const [posts, setPosts] = useState<SentimentPost[]>([])
  const [analyticsPosts, setAnalyticsPosts] = useState<SentimentPost[]>([])
  const [totalRecords, setTotalRecords] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [isAnalyticsLoading, setIsAnalyticsLoading] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null)
  const [postPendingDelete, setPostPendingDelete] = useState<SentimentPost | null>(null)
  const [refreshToken, setRefreshToken] = useState(0)

  const [searchQuery, setSearchQuery] = useState("")
  const [platformFilter, setPlatformFilter] = useState<string>("all")
  const [organizationFilter, setOrganizationFilter] = useState<string>("all")
  const [keywordFilter, setKeywordFilter] = useState<string>("all")
  const [sentimentFilter, setSentimentFilter] = useState<string>("all")
  const [riskFilter, setRiskFilter] = useState<string>("all")
  const [startDateFilter, setStartDateFilter] = useState("")
  const [endDateFilter, setEndDateFilter] = useState("")

  const [page, setPage] = useState(1)
  const [pageDraft, setPageDraft] = useState("1")
  const [limit, setLimit] = useState(DEFAULT_PAGE_SIZE)

  const [keywords, setKeywords] = useState<string[]>([])
  const [isKeywordsLoading, setIsKeywordsLoading] = useState(false)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isSubmittingCreate, setIsSubmittingCreate] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false)
  const [editingPost, setEditingPost] = useState<SentimentPost | null>(null)

  const [selectedPost, setSelectedPost] = useState<SentimentPost | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [isDetailsLoading, setIsDetailsLoading] = useState(false)
  const [activeSentimentSlice, setActiveSentimentSlice] = useState<SentimentValue | null>(null)
  const [activeRiskSlice, setActiveRiskSlice] = useState<RiskLevelValue | null>(null)
  const [selectedSentimentSlice, setSelectedSentimentSlice] = useState<SentimentValue | null>(null)
  const [selectedRiskSlice, setSelectedRiskSlice] = useState<RiskLevelValue | null>(null)

  const [createForm, setCreateForm] = useState({
    platform: "X" as PlatformValue,
    keyword: "",
    sentiment: "NEUTRAL" as SentimentValue,
    riskLevel: "LOW" as RiskLevelValue,
    contentSnippet: "",
    fullPostContent: "",
    sourceUrl: "",
    dateOfCreation: new Date().toISOString().slice(0, 10),
  })

  const [editForm, setEditForm] = useState({
    platform: "X" as PlatformValue,
    keyword: "",
    sentiment: "NEUTRAL" as SentimentValue,
    riskLevel: "LOW" as RiskLevelValue,
    contentSnippet: "",
    fullPostContent: "",
    sourceUrl: "",
    dateOfCreation: new Date().toISOString().slice(0, 10),
  })

  const organizationLookup = useMemo(() => {
    const lookup: Record<string, string> = {}
    organizations.forEach((org) => {
      lookup[org.id] = org.name
    })
    return lookup
  }, [organizations])

  const scopedOrganizations = useMemo(() => {
    if (selectedOrganizations.length > 0) {
      return organizations.filter((org) => matchesSelectedOrganization(org, selectedOrganizations))
    }
    return organizations
  }, [organizations, selectedOrganizations])

  const scopedOrgIds = useMemo(() => scopedOrganizations.map((org) => org.id), [scopedOrganizations])
  const selectedOrganizationScopeKey = useMemo(
    () => selectedOrganizations.slice().sort((a, b) => a - b).join(","),
    [selectedOrganizations],
  )

  const specificallySelectedOrgs = useMemo(
    () => organizations.filter((org) => matchesSelectedOrganization(org, selectedOrganizations)),
    [organizations, selectedOrganizations],
  )

  const createOrgId = useMemo(() => {
    if (specificallySelectedOrgs.length !== 1) return null
    return specificallySelectedOrgs[0].id
  }, [specificallySelectedOrgs])

  const activeKeywordOrgId = useMemo(() => {
    if (organizationFilter !== "all") return organizationFilter
    if (selectedOrganizationId) return selectedOrganizationId
    return scopedOrgIds[0] ?? null
  }, [organizationFilter, scopedOrgIds, selectedOrganizationId])

  const totalPages = useMemo(() => Math.max(1, Math.ceil(totalRecords / limit)), [limit, totalRecords])
  const startRecord = totalRecords === 0 ? 0 : (page - 1) * limit + 1
  const endRecord = Math.min(page * limit, totalRecords)
  const isSummaryLoading = isLoading || isAnalyticsLoading

  const sentimentCounts = useMemo(() => {
    const base = { NEGATIVE: 0, NEUTRAL: 0, POSITIVE: 0 }
    analyticsPosts.forEach((post) => {
      if (post.sentiment in base) {
        base[post.sentiment as keyof typeof base] += 1
      }
    })
    return base
  }, [analyticsPosts])

  const sentimentRatioData = useMemo(() => {
    const total = analyticsPosts.length
    if (total === 0) return []
    return (Object.keys(sentimentCounts) as SentimentValue[]).map((key) => ({
      name: formatEnumLabel(key),
      key,
      value: sentimentCounts[key] ?? 0,
      percentage: Math.round(((sentimentCounts[key] ?? 0) / total) * 100),
      fill: SENTIMENT_COLORS[key],
    }))
  }, [analyticsPosts.length, sentimentCounts])

  const riskRatioData = useMemo(() => {
    if (analyticsPosts.length === 0) return []
    const counts: Record<RiskLevelValue, number> = {
      HIGH: 0,
      MEDIUM: 0,
      LOW: 0,
      INFORMATIONAL: 0,
    }
    analyticsPosts.forEach((post) => {
      counts[post.riskLevel] += 1
    })
    return (Object.keys(counts) as RiskLevelValue[]).map((key) => ({
      name: formatEnumLabel(key),
      key,
      value: counts[key],
      percentage: Math.round((counts[key] / analyticsPosts.length) * 100),
      fill: RISK_COLORS[key],
    }))
  }, [analyticsPosts])

  const sentimentByPlatformData = useMemo(() => {
    const grouped: Record<string, { NEGATIVE: number; NEUTRAL: number; POSITIVE: number }> = {}
    analyticsPosts.forEach((post) => {
      const platform = formatEnumLabel(post.platform)
      if (!grouped[platform]) {
        grouped[platform] = { NEGATIVE: 0, NEUTRAL: 0, POSITIVE: 0 }
      }
      grouped[platform][post.sentiment] += 1
    })
    const ranked = Object.entries(grouped)
      .map(([platform, counts]) => ({
        platform,
        ...counts,
        total: counts.NEGATIVE + counts.NEUTRAL + counts.POSITIVE,
      }))
      .sort((a, b) => b.total - a.total)
    if (ranked.length <= 6) return ranked

    const top = ranked.slice(0, 5)
    const rest = ranked.slice(5)
    const aggregated = rest.reduce(
      (acc, row) => {
        acc.NEGATIVE += row.NEGATIVE
        acc.NEUTRAL += row.NEUTRAL
        acc.POSITIVE += row.POSITIVE
        acc.total += row.total
        return acc
      },
      { platform: "Other", NEGATIVE: 0, NEUTRAL: 0, POSITIVE: 0, total: 0 },
    )
    return [...top, aggregated]
  }, [analyticsPosts])

  const mentionsTrendData = useMemo<MentionsTrendPoint[]>(() => {
    const grouped = new Map<string, number>()
    analyticsPosts.forEach((post) => {
      const date = formatDateOnly(post.dateOfCreation)
      if (date === "-") return
      grouped.set(date, (grouped.get(date) ?? 0) + 1)
    })

    const selectedRange = buildDateRange(startDateFilter, endDateFilter)
    const dates = selectedRange.length > 0 ? selectedRange : Array.from(grouped.keys()).sort()

    return dates.map((date) => ({
      date,
      label: formatTrendDateLabel(date),
      mentions: grouped.get(date) ?? 0,
    }))
  }, [analyticsPosts, endDateFilter, startDateFilter])

  const editKeywordOptions = useMemo(() => {
    const values = [...keywords]
    if (editForm.keyword && !values.includes(editForm.keyword)) {
      values.unshift(editForm.keyword)
    }
    return values
  }, [editForm.keyword, keywords])

  const sentimentChartTotal = useMemo(
    () => sentimentRatioData.reduce((sum, item) => sum + item.value, 0),
    [sentimentRatioData],
  )
  const riskChartTotal = useMemo(
    () => riskRatioData.reduce((sum, item) => sum + item.value, 0),
    [riskRatioData],
  )

  const currentSentimentSlice = activeSentimentSlice ?? selectedSentimentSlice
  const currentRiskSlice = activeRiskSlice ?? selectedRiskSlice

  const renderSentimentSector = useCallback(
    (props: any) => {
      const key = props?.payload?.key as SentimentValue | undefined
      const isActive = Boolean(currentSentimentSlice && key === currentSentimentSlice)
      const hasSelection = Boolean(currentSentimentSlice)
      return (
        <Sector
          {...props}
          outerRadius={(typeof props?.outerRadius === "number" ? props.outerRadius : 86) + (isActive ? 8 : 0)}
          stroke={isActive ? "rgba(255,255,255,0.55)" : "none"}
          strokeWidth={isActive ? 1.5 : 0}
          fillOpacity={hasSelection && !isActive ? 0.35 : 1}
        />
      )
    },
    [currentSentimentSlice],
  )

  const renderRiskSector = useCallback(
    (props: any) => {
      const key = props?.payload?.key as RiskLevelValue | undefined
      const isActive = Boolean(currentRiskSlice && key === currentRiskSlice)
      const hasSelection = Boolean(currentRiskSlice)
      return (
        <Sector
          {...props}
          outerRadius={(typeof props?.outerRadius === "number" ? props.outerRadius : 86) + (isActive ? 8 : 0)}
          stroke={isActive ? "rgba(255,255,255,0.55)" : "none"}
          strokeWidth={isActive ? 1.5 : 0}
          fillOpacity={hasSelection && !isActive ? 0.35 : 1}
        />
      )
    },
    [currentRiskSlice],
  )

  const buildSentimentPostParams = useCallback(
    (options: { page?: number; limit?: number; forceRefresh?: boolean; orgId?: string } = {}) => {
      const params = new URLSearchParams()
      if (options.page) params.set("page", String(options.page))
      if (options.limit) params.set("limit", String(options.limit))
      if (options.forceRefresh) params.set("_t", String(Date.now()))

      if (platformFilter !== "all") params.set("platform", platformFilter)
      if (options.orgId) params.set("org_id", options.orgId)
      else if (organizationFilter !== "all") params.set("org_id", organizationFilter)
      if (keywordFilter !== "all") params.set("keyword", keywordFilter)
      if (sentimentFilter !== "all") params.set("sentiment", sentimentFilter)
      if (riskFilter !== "all") params.set("riskLevel", riskFilter)
      if (startDateFilter) params.set("startDate", startDateFilter)
      if (endDateFilter) params.set("endDate", endDateFilter)
      if (searchQuery.trim()) params.set("search", searchQuery.trim())

      if (organizationFilter === "all" && scopedOrgIds.length === 1) {
        params.set("org_id", scopedOrgIds[0])
      }

      return params
    },
    [
      platformFilter,
      organizationFilter,
      keywordFilter,
      sentimentFilter,
      riskFilter,
      startDateFilter,
      endDateFilter,
      searchQuery,
      scopedOrgIds,
    ],
  )

  const selectedOrgIdsForScopedFetch = useMemo(() => {
    if (organizationFilter !== "all") return []
    if (selectedOrganizations.length === 0) return []
    return scopedOrgIds
  }, [organizationFilter, scopedOrgIds, selectedOrganizations.length])

  const extractSentimentRows = useCallback((payload: unknown) => {
    return Array.isArray(payload)
      ? payload
      : Array.isArray((payload as ApiListResponse<any>)?.data)
        ? (payload as ApiListResponse<any>).data ?? []
        : extractArrayData({ data: payload } as any)
  }, [])

  const getSentimentTotal = useCallback((payload: unknown, response: unknown, fallback: number) => {
    if (Array.isArray(payload)) return fallback
    return (
      Number((payload as ApiListResponse<any>)?.total) ||
      Number((response as { total?: number })?.total) ||
      fallback
    )
  }, [])

  const fetchAllSentimentRows = useCallback(
    async (forceRefresh: boolean = false, orgIds: string[] = []) => {
      const scopes = orgIds.length > 0 ? orgIds : [undefined]
      const scopedRows = await Promise.all(
        scopes.map(async (orgId) => {
          const firstParams = buildSentimentPostParams({
            page: 1,
            limit: ANALYTICS_PAGE_SIZE,
            forceRefresh,
            orgId,
          })
          const firstResponse = await apiClient.get<ApiListResponse<any>>(
            `/social-media/sentiment-posts?${firstParams.toString()}`,
            undefined,
            true,
          )

          if (firstResponse.error) {
            throw new Error(firstResponse.error)
          }

          const firstPayload = firstResponse.data
          const firstRows = extractSentimentRows(firstPayload)
          const total = getSentimentTotal(firstPayload, firstResponse, firstRows.length)
          const maxRecords = Math.min(total, MAX_ANALYTICS_RECORDS)
          const totalPages = Math.max(1, Math.ceil(maxRecords / ANALYTICS_PAGE_SIZE))

          const remainingRows =
            totalPages > 1
              ? await Promise.all(
                  Array.from({ length: totalPages - 1 }, async (_, index) => {
                    const params = buildSentimentPostParams({
                      page: index + 2,
                      limit: ANALYTICS_PAGE_SIZE,
                      forceRefresh,
                      orgId,
                    })
                    const response = await apiClient.get<ApiListResponse<any>>(
                      `/social-media/sentiment-posts?${params.toString()}`,
                      undefined,
                      true,
                    )
                    if (response.error) {
                      throw new Error(response.error)
                    }
                    return extractSentimentRows(response.data)
                  }),
                )
              : []

          return [firstRows, ...remainingRows].flat()
        }),
      )

      return scopedRows
        .flat()
        .sort((a: any, b: any) => {
          const dateA = new Date(a?.dateOfCreation ?? a?.date_of_creation ?? a?.createdAt ?? 0).getTime()
          const dateB = new Date(b?.dateOfCreation ?? b?.date_of_creation ?? b?.createdAt ?? 0).getTime()
          return dateB - dateA
        })
        .slice(0, MAX_ANALYTICS_RECORDS)
    },
    [buildSentimentPostParams, extractSentimentRows, getSentimentTotal],
  )

  const fetchPosts = useCallback(async (targetPage: number = page, forceRefresh: boolean = false) => {
    const fetchId = ++postsFetchIdRef.current
    setIsLoading(true)
    try {
      if (selectedOrgIdsForScopedFetch.length > 1) {
        const rows = await fetchAllSentimentRows(forceRefresh, selectedOrgIdsForScopedFetch)
        const mapped = rows.map((item: any) => normalizeSentimentPost(item, organizationLookup))
        const start = (targetPage - 1) * limit

        if (fetchId !== postsFetchIdRef.current) return

        setPosts(mapped.slice(start, start + limit))
        setTotalRecords(mapped.length)
        return
      }

      const params = buildSentimentPostParams({ page: targetPage, limit, forceRefresh })

      const response = await apiClient.get<ApiListResponse<any>>(
        `/social-media/sentiment-posts?${params.toString()}`,
        undefined,
        true,
      )

      if (response.error) {
        throw new Error(response.error)
      }

      const payload = response.data
      const rows = extractSentimentRows(payload)
      const mapped = rows.map((item: any) => normalizeSentimentPost(item, organizationLookup))

      if (fetchId !== postsFetchIdRef.current) return

      setPosts(mapped)
      setTotalRecords(getSentimentTotal(payload, response, mapped.length))
    } catch (error) {
      console.error("Failed to fetch sentiment posts", error)
      if (fetchId !== postsFetchIdRef.current) return
      setPosts([])
      setTotalRecords(0)
      toast({
        title: "Failed to load posts",
        description: error instanceof Error ? error.message : "Could not fetch sentiment records.",
        variant: "destructive",
      })
    } finally {
      if (fetchId === postsFetchIdRef.current) {
        setIsLoading(false)
      }
    }
  }, [
    page,
    limit,
    buildSentimentPostParams,
    selectedOrgIdsForScopedFetch,
    fetchAllSentimentRows,
    extractSentimentRows,
    getSentimentTotal,
    organizationLookup,
    refreshToken,
    toast,
  ])

  const fetchAnalyticsPosts = useCallback(async (forceRefresh: boolean = false) => {
    const fetchId = ++analyticsFetchIdRef.current
    setIsAnalyticsLoading(true)
    try {
      const rows = await fetchAllSentimentRows(forceRefresh, selectedOrgIdsForScopedFetch)
      if (fetchId !== analyticsFetchIdRef.current) return
      setAnalyticsPosts(rows.map((item: any) => normalizeSentimentPost(item, organizationLookup)))
    } catch (error) {
      console.error("Failed to fetch sentiment analytics", error)
      if (fetchId !== analyticsFetchIdRef.current) return
      setAnalyticsPosts([])
      toast({
        title: "Failed to load mentions chart",
        description: error instanceof Error ? error.message : "Could not fetch sentiment analytics.",
        variant: "destructive",
      })
    } finally {
      if (fetchId === analyticsFetchIdRef.current) {
        setIsAnalyticsLoading(false)
      }
    }
  }, [fetchAllSentimentRows, selectedOrgIdsForScopedFetch, organizationLookup, refreshToken, toast])

  const fetchKeywords = useCallback(async (orgId: string | null) => {
    if (!orgId) {
      setKeywords([])
      return
    }
    setIsKeywordsLoading(true)
    try {
      const response = await apiClient.get<any>(
        `/social-media/sentiment-posts/keywords?org_id=${encodeURIComponent(orgId)}`,
        undefined,
        true,
      )
      if (response.error) {
        throw new Error(response.error)
      }
      const rawKeywords = response.data?.keywords ?? response.data
      const list = extractArrayData({ data: rawKeywords } as any)
        .map((item: any) => (typeof item === "string" ? item : item?.keyword))
        .filter((value: unknown): value is string => typeof value === "string" && value.trim().length > 0)
      setKeywords(Array.from(new Set(list)))
    } catch (error) {
      console.error("Failed to fetch keywords", error)
      setKeywords([])
      const errorMessage = error instanceof Error ? error.message : "Could not load keywords for selected organization."
      const isForbiddenScope = /forbidden organization scope/i.test(errorMessage)
      if (!isInternalUser && isForbiddenScope) {
        return
      }
      toast({
        title: "Keyword list unavailable",
        description: errorMessage,
        variant: "destructive",
      })
    } finally {
      setIsKeywordsLoading(false)
    }
  }, [isInternalUser, toast])

  useEffect(() => {
    fetchPosts()
  }, [fetchPosts])

  useEffect(() => {
    fetchAnalyticsPosts()
  }, [fetchAnalyticsPosts])

  useEffect(() => {
    fetchKeywords(activeKeywordOrgId)
  }, [activeKeywordOrgId, fetchKeywords])

  useEffect(() => {
    if (!isCreateOpen) return
    fetchKeywords(createOrgId)
  }, [isCreateOpen, createOrgId, fetchKeywords])

  useEffect(() => {
    if (!canManageSentiment && isCreateOpen) {
      setIsCreateOpen(false)
    }
  }, [canManageSentiment, isCreateOpen])

  useEffect(() => {
    setOrganizationFilter("all")
    setKeywordFilter("all")
    setPage(1)
    setPageDraft("1")
    setRefreshToken((prev) => prev + 1)
  }, [selectedOrganizationScopeKey])

  useEffect(() => {
    if (organizationFilter === "all" && scopedOrganizations.length === 1) {
      setOrganizationFilter(scopedOrganizations[0].id)
    }
  }, [organizationFilter, scopedOrganizations])

  useEffect(() => {
    setPage(1)
    setPageDraft("1")
  }, [platformFilter, organizationFilter, keywordFilter, sentimentFilter, riskFilter, startDateFilter, endDateFilter, searchQuery])

  const goToPage = (nextPage: number) => {
    const clamped = Math.min(Math.max(nextPage, 1), totalPages)
    setPage(clamped)
    setPageDraft(String(clamped))
  }

  const commitPageDraft = () => {
    const nextPage = Number(pageDraft)
    if (!Number.isInteger(nextPage)) {
      setPageDraft(String(page))
      return
    }
    goToPage(nextPage)
  }

  const handlePageSizeChange = (value: string) => {
    setLimit(Number(value))
    setPage(1)
    setPageDraft("1")
  }

  const openDetails = async (post: SentimentPost) => {
    setSelectedPost(post)
    setIsDrawerOpen(true)
    setIsDetailsLoading(true)
    try {
      const response = await apiClient.get<any>(`/social-media/sentiment-posts/${post.id}`, undefined, true)
      if (response.error) {
        throw new Error(response.error)
      }
      if (response.data) {
        setSelectedPost(normalizeSentimentPost(response.data, organizationLookup))
      }
    } catch (error) {
      toast({
        title: "Details partially loaded",
        description: error instanceof Error ? error.message : "Failed to refresh full post details.",
      })
    } finally {
      setIsDetailsLoading(false)
    }
  }

  const sentimentBadge = (sentiment: SentimentValue) => {
    if (sentiment === "NEGATIVE") return "bg-red-500/15 text-red-300"
    if (sentiment === "POSITIVE") return "bg-emerald-500/15 text-emerald-300"
    return "bg-slate-500/20 text-slate-200"
  }

  const resetCreateForm = () => {
    setCreateForm({
      platform: "X",
      keyword: "",
      sentiment: "NEUTRAL",
      riskLevel: "LOW",
      contentSnippet: "",
      fullPostContent: "",
      sourceUrl: "",
      dateOfCreation: new Date().toISOString().slice(0, 10),
    })
  }

  const openEditDialog = (post: SentimentPost) => {
    if (!canManageSentiment) {
      toast({
        title: "Access denied",
        description: "You do not have permission to edit sentiment posts.",
        variant: "destructive",
      })
      return
    }
    setEditingPost(post)
    setEditForm({
      platform: post.platform,
      keyword: post.keyword ?? "",
      sentiment: post.sentiment,
      riskLevel: post.riskLevel,
      contentSnippet: post.contentSnippet ?? "",
      fullPostContent: post.fullPostContent ?? "",
      sourceUrl: post.sourceUrl ?? "",
      dateOfCreation: formatDateOnly(post.dateOfCreation),
    })
    setIsEditOpen(true)
  }

  const handleCreatePost = async () => {
    if (!canManageSentiment) {
      toast({
        title: "Access denied",
        description: "You do not have permission to create sentiment posts.",
        variant: "destructive",
      })
      return
    }
    if (!createOrgId) {
      toast({
        title: "Organization is required",
        description: "Please select an organization context before creating a post.",
        variant: "destructive",
      })
      return
    }
    if (!createForm.keyword.trim()) {
      toast({
        title: "Keyword is required",
        description: "Select a keyword associated with the detected post.",
        variant: "destructive",
      })
      return
    }
    if (!createForm.fullPostContent.trim()) {
      toast({
        title: "Post content is required",
        description: "Please provide full post content before submitting.",
        variant: "destructive",
      })
      return
    }

    setIsSubmittingCreate(true)
    try {
      const payload = {
        platform: createForm.platform,
        org_id: createOrgId,
        keyword: createForm.keyword,
        sentiment: createForm.sentiment,
        riskLevel: createForm.riskLevel,
        contentSnippet: createForm.contentSnippet,
        fullPostContent: createForm.fullPostContent,
        sourceUrl: createForm.sourceUrl,
        dateOfCreation: createForm.dateOfCreation,
      }
      const response = await apiClient.post("/social-media/sentiment-posts", payload, undefined, true)
      if (response.error) {
        throw new Error(response.error)
      }

      toast({
        title: "Post created",
        description: "Sentiment post was added successfully.",
      })
      setIsCreateOpen(false)
      resetCreateForm()
      setPage(1)
      setPageDraft("1")
      setRefreshToken((prev) => prev + 1)
      await fetchPosts(1, true)
    } catch (error) {
      toast({
        title: "Failed to create post",
        description: error instanceof Error ? error.message : "Unexpected error occurred while creating post.",
        variant: "destructive",
      })
    } finally {
      setIsSubmittingCreate(false)
    }
  }

  const handleEditPost = async () => {
    if (!canManageSentiment) {
      toast({
        title: "Access denied",
        description: "You do not have permission to edit sentiment posts.",
        variant: "destructive",
      })
      return
    }
    if (!editingPost) return
    if (!editForm.keyword.trim()) {
      toast({
        title: "Keyword is required",
        description: "Please provide a keyword for this post.",
        variant: "destructive",
      })
      return
    }
    if (!editForm.fullPostContent.trim()) {
      toast({
        title: "Post content is required",
        description: "Please provide full post content before saving.",
        variant: "destructive",
      })
      return
    }

    setIsSubmittingEdit(true)
    try {
      const payload = {
        platform: editForm.platform,
        org_id: editingPost.orgId || createOrgId,
        keyword: editForm.keyword,
        sentiment: editForm.sentiment,
        riskLevel: editForm.riskLevel,
        contentSnippet: editForm.contentSnippet,
        fullPostContent: editForm.fullPostContent,
        sourceUrl: editForm.sourceUrl,
        dateOfCreation: editForm.dateOfCreation,
      }
      const response = await apiClient.patch(`/social-media/sentiment-posts/${editingPost.id}`, payload, undefined, true)
      if (response.error) {
        throw new Error(response.error)
      }

      if (selectedPost?.id === editingPost.id) {
        setSelectedPost((prev) =>
          prev
            ? {
                ...prev,
                platform: editForm.platform,
                keyword: editForm.keyword,
                sentiment: editForm.sentiment,
                riskLevel: editForm.riskLevel,
                contentSnippet: editForm.contentSnippet,
                fullPostContent: editForm.fullPostContent,
                sourceUrl: editForm.sourceUrl,
                dateOfCreation: editForm.dateOfCreation,
              }
            : prev,
        )
      }

      toast({
        title: "Post updated",
        description: `${editingPost.postId} has been updated successfully.`,
      })
      setIsEditOpen(false)
      setEditingPost(null)
      setRefreshToken((prev) => prev + 1)
      await fetchPosts(page, true)
    } catch (error) {
      toast({
        title: "Update failed",
        description: error instanceof Error ? error.message : "Could not update selected post.",
        variant: "destructive",
      })
    } finally {
      setIsSubmittingEdit(false)
    }
  }

  const handleExport = async () => {
    setIsExporting(true)
    try {
      const params = new URLSearchParams()
      if (platformFilter !== "all") params.set("platform", platformFilter)
      if (organizationFilter !== "all") params.set("org_id", organizationFilter)
      if (keywordFilter !== "all") params.set("keyword", keywordFilter)
      if (sentimentFilter !== "all") params.set("sentiment", sentimentFilter)
      if (riskFilter !== "all") params.set("riskLevel", riskFilter)
      if (startDateFilter) params.set("startDate", startDateFilter)
      if (endDateFilter) params.set("endDate", endDateFilter)
      if (searchQuery.trim()) params.set("search", searchQuery.trim())
      if (organizationFilter === "all" && scopedOrgIds.length === 1) {
        params.set("org_id", scopedOrgIds[0])
      }

      const endpoint = `/social-media/sentiment-posts/export${params.toString() ? `?${params.toString()}` : ""}`
      const response = await apiClient.get<any>(endpoint, undefined, true)
      if (response.error) {
        throw new Error(response.error)
      }
      const exportPayload = response.data ?? []
      const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: "application/json" })
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = `sentiment-posts-export-${new Date().toISOString().slice(0, 19).replace(/:/g, "-")}.json`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)

      toast({
        title: "Export completed",
        description: "Sentiment posts JSON has been downloaded.",
      })
    } catch (error) {
      toast({
        title: "Export failed",
        description: error instanceof Error ? error.message : "Could not export sentiment records.",
        variant: "destructive",
      })
    } finally {
      setIsExporting(false)
    }
  }

  const handleDeletePost = async () => {
    if (!canManageSentiment) {
      toast({
        title: "Access restricted",
        description: "You do not have permission to delete sentiment posts.",
        variant: "destructive",
      })
      return
    }
    if (!postPendingDelete) return
    setDeletingPostId(postPendingDelete.id)
    try {
      const response = await apiClient.delete(`/social-media/sentiment-posts/${postPendingDelete.id}`, undefined, true)
      if (response.error) {
        throw new Error(response.error)
      }

      if (selectedPost?.id === postPendingDelete.id) {
        setIsDrawerOpen(false)
        setSelectedPost(null)
      }

      const nextPage = page > 1 && posts.length === 1 ? page - 1 : page
      if (nextPage !== page) {
        setPage(nextPage)
        setPageDraft(String(nextPage))
      }
      setRefreshToken((prev) => prev + 1)
      await fetchPosts(nextPage, true)

      toast({
        title: "Post deleted",
        description: `${postPendingDelete.postId} has been removed successfully.`,
      })
      setPostPendingDelete(null)
    } catch (error) {
      toast({
        title: "Delete failed",
        description: error instanceof Error ? error.message : "Could not delete selected post.",
        variant: "destructive",
      })
    } finally {
      setDeletingPostId(null)
    }
  }

  return (
    <div className="max-w-full space-y-6 overflow-x-hidden">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-balance">Sentiment Analysis</h1>
          <p className="text-sm text-muted-foreground">
            Detect, review, and manage social posts linked to monitored client keywords.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canManageSentiment ? (
            <Button size="sm" className="gap-2" onClick={() => setIsCreateOpen(true)} disabled={!createOrgId}>
              <Plus className="h-4 w-4" />
              Create Post
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="outline"
            className="bg-transparent"
            onClick={handleExport}
            disabled={isExporting}
          >
            {isExporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Export
          </Button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[380px_minmax(0,1fr)]">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-2">
          {[
            { label: "Mentions", value: totalRecords, filter: "all", color: "bg-primary" },
            { label: "Negative", value: sentimentCounts.NEGATIVE, filter: "NEGATIVE", color: "bg-[#9257c9]" },
            { label: "Neutral", value: sentimentCounts.NEUTRAL, filter: "NEUTRAL", color: "bg-[#7C5BC8]" },
            { label: "Positive", value: sentimentCounts.POSITIVE, filter: "POSITIVE", color: "bg-[#B794F6]" },
          ].map((card) => (
            <button
              key={card.label}
              type="button"
              onClick={() => setSentimentFilter(card.filter)}
              className={cn(
                "group min-h-[126px] rounded-2xl border border-white/10 bg-card/80 p-4 text-left shadow-sm transition hover:border-primary/35 hover:bg-card",
                (card.filter === "all" && sentimentFilter === "all") || sentimentFilter === card.filter
                  ? "border-primary/60 bg-primary/5"
                  : "",
              )}
            >
              <div className="flex h-full flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{card.label}</p>
                    {isSummaryLoading ? (
                      <div className="flex h-9 items-center">
                        <Loader2 className="h-5 w-5 animate-spin text-primary" />
                      </div>
                    ) : (
                      <p className="text-3xl font-semibold tracking-tight text-foreground">{card.value}</p>
                    )}
                  </div>
                  <span className={cn("mt-1 h-2.5 w-2.5 rounded-full shadow-[0_0_18px_rgba(167,139,250,0.45)]", card.color)} />
                </div>
                <p className="mt-auto text-xs text-muted-foreground">
                  {isSummaryLoading
                    ? "Loading..."
                    : card.filter === "all"
                      ? "All detected mentions"
                      : `${card.label} sentiment mentions`}
                </p>
              </div>
            </button>
          ))}
        </div>

        <Card className="relative overflow-hidden border border-white/10 bg-card/80 shadow-sm">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent" />
          <CardHeader className="pb-2">
            <div className="space-y-1">
              <CardTitle className="text-base font-semibold">Mentions Over Time</CardTitle>
              <p className="text-xs text-muted-foreground">
                Daily detected mentions based on the selected organization and date filters.
              </p>
            </div>
          </CardHeader>
          <CardContent className="relative pt-0">
            {isAnalyticsLoading ? (
              <div className="flex h-[232px] items-center justify-center text-sm text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" />
                Loading mentions trend...
              </div>
            ) : mentionsTrendData.length === 0 ? (
              <p className="py-20 text-center text-sm text-muted-foreground">No data for chart.</p>
            ) : (
              <ChartContainer
                className="h-[232px] w-full"
                config={{
                  mentions: { label: "Mentions", color: MENTIONS_CHART_COLOR },
                }}
              >
                <AreaChart data={mentionsTrendData} margin={{ top: 12, right: 14, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="mentionsTrendGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={MENTIONS_CHART_FILL} stopOpacity={0.28} />
                      <stop offset="95%" stopColor={MENTIONS_CHART_FILL} stopOpacity={0.03} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.08)" strokeDasharray="4 4" />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={12}
                    minTickGap={24}
                    tick={{ fill: "rgba(255,255,255,0.65)", fontSize: 12 }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                    tickMargin={10}
                    tick={{ fill: "rgba(255,255,255,0.65)", fontSize: 12 }}
                  />
                  <RechartsTooltip
                    contentStyle={DARK_TOOLTIP_STYLE}
                    cursor={{ stroke: "rgba(167, 139, 250, 0.35)", strokeWidth: 1 }}
                    labelFormatter={(_, payload) => payload?.[0]?.payload?.date ?? ""}
                    formatter={(value) => [value, "Mentions"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="mentions"
                    stroke={MENTIONS_CHART_COLOR}
                    strokeWidth={3}
                    fill="url(#mentionsTrendGradient)"
                    dot={{ r: 3, fill: MENTIONS_CHART_COLOR, strokeWidth: 0 }}
                    activeDot={{ r: 5, fill: "#ffffff", stroke: MENTIONS_CHART_COLOR, strokeWidth: 3 }}
                  />
                </AreaChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="glass-card relative min-h-[250px] overflow-hidden border border-white/10 bg-card/70">
          <div className="pointer-events-none absolute -left-10 -top-8 h-36 w-36 rounded-full blur-[70px]" style={{ backgroundColor: "rgba(124, 91, 200, 0.22)" }} />
          <div className="pointer-events-none absolute -right-10 bottom-0 h-40 w-40 rounded-full blur-[80px]" style={{ backgroundColor: "rgba(239, 58, 95, 0.14)" }} />
          <CardHeader className="space-y-1">
            <CardTitle className="text-base">Sentiment Ratio</CardTitle>
            <p className="text-xs text-white/80">Distribution from current filtered results.</p>
          </CardHeader>
          <CardContent className="relative space-y-2">
            {isSummaryLoading ? (
              <div className="flex h-[150px] items-center justify-center text-sm text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" />
                Loading...
              </div>
            ) : sentimentRatioData.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">No data for chart.</p>
            ) : (
              <div className="grid items-center gap-3 md:grid-cols-[150px_minmax(0,1fr)]">
                <div className="relative mx-auto h-[150px] w-[150px] md:mx-0">
                  <ChartContainer
                    className="h-full w-full"
                    config={{
                      NEGATIVE: { label: "Negative", color: SENTIMENT_COLORS.NEGATIVE },
                      NEUTRAL: { label: "Neutral", color: SENTIMENT_COLORS.NEUTRAL },
                      POSITIVE: { label: "Positive", color: SENTIMENT_COLORS.POSITIVE },
                    }}
                  >
                    <PieChart>
                      <Pie
                        data={sentimentRatioData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={42}
                        outerRadius={62}
                        paddingAngle={2}
                        startAngle={90}
                        endAngle={-270}
                        shape={renderSentimentSector as any}
                        onMouseEnter={(_, index) =>
                          setActiveSentimentSlice(sentimentRatioData[index]?.key ?? null)
                        }
                        onMouseLeave={() => setActiveSentimentSlice(null)}
                        onClick={(_, index) => {
                          const next = sentimentRatioData[index]?.key ?? null
                          setSelectedSentimentSlice((prev) => (prev === next ? null : next))
                        }}
                      >
                        {sentimentRatioData.map((entry) => (
                          <Cell
                            key={entry.key}
                            fill={entry.fill}
                          />
                        ))}
                      </Pie>
                    </PieChart>
                  </ChartContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[10px] uppercase tracking-wide text-white/80">Mentions</span>
                    <span className="text-2xl font-semibold text-foreground">{sentimentChartTotal}</span>
                  </div>
                </div>
                <div className="space-y-1.5">
                  {sentimentRatioData.map((item) => (
                    <div
                      key={item.key}
                      className={cn(
                        "flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-xs transition-colors",
                        currentSentimentSlice === item.key ? "bg-white/12" : "bg-transparent",
                      )}
                      onMouseEnter={() => setActiveSentimentSlice(item.key)}
                      onMouseLeave={() => setActiveSentimentSlice(null)}
                      onClick={() =>
                        setSelectedSentimentSlice((prev) => (prev === item.key ? null : item.key))
                      }
                    >
                      <span className="inline-flex items-center gap-2 text-foreground/90">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.fill }} />
                        {item.name}
                      </span>
                      <span className="text-white/85">
                        {item.value} ({item.percentage}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="glass-card relative min-h-[250px] overflow-hidden border border-white/10 bg-card/70">
          <div className="pointer-events-none absolute -left-10 -top-8 h-36 w-36 rounded-full blur-[70px]" style={{ backgroundColor: "rgba(124, 91, 200, 0.2)" }} />
          <div className="pointer-events-none absolute -right-10 bottom-0 h-40 w-40 rounded-full blur-[80px]" style={{ backgroundColor: "rgba(96, 165, 250, 0.14)" }} />
          <CardHeader className="space-y-1">
            <CardTitle className="text-base">Risk Level Ratio</CardTitle>
            <p className="text-xs text-white/80">High/Medium/Low/Informational split.</p>
          </CardHeader>
          <CardContent className="relative">
            {isSummaryLoading ? (
              <div className="flex h-[150px] items-center justify-center text-sm text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" />
                Loading...
              </div>
            ) : riskRatioData.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">No data for chart.</p>
            ) : (
              <div className="grid items-center gap-3 md:grid-cols-[150px_minmax(0,1fr)]">
                <div className="relative mx-auto h-[150px] w-[150px] md:mx-0">
                  <ChartContainer
                    className="h-full w-full"
                    config={{
                      HIGH: { label: "High", color: RISK_COLORS.HIGH },
                      MEDIUM: { label: "Medium", color: RISK_COLORS.MEDIUM },
                      LOW: { label: "Low", color: RISK_COLORS.LOW },
                      INFORMATIONAL: { label: "Informational", color: RISK_COLORS.INFORMATIONAL },
                    }}
                  >
                    <PieChart>
                      <Pie
                        data={riskRatioData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={42}
                        outerRadius={62}
                        paddingAngle={2}
                        startAngle={90}
                        endAngle={-270}
                        shape={renderRiskSector as any}
                        onMouseEnter={(_, index) => setActiveRiskSlice(riskRatioData[index]?.key ?? null)}
                        onMouseLeave={() => setActiveRiskSlice(null)}
                        onClick={(_, index) => {
                          const next = riskRatioData[index]?.key ?? null
                          setSelectedRiskSlice((prev) => (prev === next ? null : next))
                        }}
                      >
                        {riskRatioData.map((entry) => (
                          <Cell
                            key={entry.key}
                            fill={entry.fill}
                          />
                        ))}
                      </Pie>
                    </PieChart>
                  </ChartContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[10px] uppercase tracking-wide text-white/80">Risk</span>
                    <span className="text-2xl font-semibold text-foreground">{riskChartTotal}</span>
                  </div>
                </div>
                <div className="space-y-1.5">
                  {riskRatioData.map((item) => (
                    <div
                      key={item.key}
                      className={cn(
                        "flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-xs transition-colors",
                        currentRiskSlice === item.key ? "bg-white/8" : "bg-transparent",
                      )}
                      onMouseEnter={() => setActiveRiskSlice(item.key)}
                      onMouseLeave={() => setActiveRiskSlice(null)}
                      onClick={() => setSelectedRiskSlice((prev) => (prev === item.key ? null : item.key))}
                    >
                      <span className="inline-flex items-center gap-2 text-foreground/90">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.fill }} />
                        {item.name}
                      </span>
                      <span className="text-white/85">
                        {item.value} ({item.percentage}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="glass-card relative min-h-[250px] overflow-hidden border border-white/10 bg-card/70">
          <div className="pointer-events-none absolute -left-8 top-2 h-32 w-32 rounded-full blur-[70px]" style={{ backgroundColor: "rgba(124, 91, 200, 0.18)" }} />
          <div className="pointer-events-none absolute -right-10 bottom-0 h-40 w-40 rounded-full blur-[80px]" style={{ backgroundColor: "rgba(52, 211, 153, 0.12)" }} />
          <CardHeader className="space-y-1">
            <CardTitle className="text-base">Sentiment by Platform</CardTitle>
            <p className="text-xs text-white/80">Stacked comparison by platform.</p>
          </CardHeader>
          <CardContent className="relative">
            {isSummaryLoading ? (
              <div className="flex h-36 items-center justify-center text-sm text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" />
                Loading...
              </div>
            ) : sentimentByPlatformData.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">No data for chart.</p>
            ) : (
              <>
                <ChartContainer
                  className="h-36 w-full"
                  config={{
                    NEGATIVE: { label: "Negative", color: SENTIMENT_COLORS.NEGATIVE },
                    NEUTRAL: { label: "Neutral", color: SENTIMENT_COLORS.NEUTRAL },
                    POSITIVE: { label: "Positive", color: SENTIMENT_COLORS.POSITIVE },
                  }}
                >
                  <BarChart
                    data={sentimentByPlatformData}
                    layout="vertical"
                    barCategoryGap={12}
                    margin={{ top: 4, right: 8, bottom: 4, left: 0 }}
                  >
                    <CartesianGrid horizontal={false} strokeDasharray="3 3" />
                    <XAxis
                      type="number"
                      tickLine={false}
                      axisLine={false}
                      allowDecimals={false}
                      tick={{ fill: "rgba(255,255,255,0.9)", fontSize: 12 }}
                    />
                    <YAxis
                      dataKey="platform"
                      type="category"
                      tickLine={false}
                      axisLine={false}
                      width={90}
                      tickMargin={10}
                      interval={0}
                      tick={{ fill: "rgba(255,255,255,0.9)", fontSize: 12 }}
                    />
                    <RechartsTooltip contentStyle={DARK_TOOLTIP_STYLE} cursor={{ fill: "rgba(124, 91, 200, 0.15)" }} />
                    <Bar dataKey="NEGATIVE" stackId="sentiment" fill={SENTIMENT_COLORS.NEGATIVE} radius={[6, 6, 0, 0]} />
                    <Bar dataKey="NEUTRAL" stackId="sentiment" fill={SENTIMENT_COLORS.NEUTRAL} />
                    <Bar dataKey="POSITIVE" stackId="sentiment" fill={SENTIMENT_COLORS.POSITIVE} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ChartContainer>
                <div className="flex w-full flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-white/90">
                  {(["NEGATIVE", "NEUTRAL", "POSITIVE"] as SentimentValue[]).map((key) => (
                    <span key={key} className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: SENTIMENT_COLORS[key] }} />
                      {formatEnumLabel(key)}
                    </span>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/70 bg-card/70">
        <CardHeader className="space-y-1">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>Mentions</CardTitle>
              <p className="text-xs text-muted-foreground">
                {totalRecords} records found (page {page} of {totalPages})
              </p>
            </div>
            <div className="flex w-full flex-wrap items-center gap-2 lg:gap-1.5">
              <Input
                placeholder="Search by keyword or post ID..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="h-9 w-full min-w-[180px] flex-1"
              />
              <Select value={platformFilter} onValueChange={setPlatformFilter}>
                <SelectTrigger className="h-9 w-full sm:w-[150px]">
                  <SelectValue placeholder="Platform" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Platforms</SelectItem>
                  {PLATFORM_OPTIONS.map((platform) => (
                    <SelectItem key={platform.value} value={platform.value}>
                      {platform.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={organizationFilter} onValueChange={setOrganizationFilter}>
                <SelectTrigger className="h-9 w-full sm:w-[160px]">
                  <SelectValue placeholder="Organization" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Organizations</SelectItem>
                  {scopedOrganizations.map((org) => (
                    <SelectItem key={org.id} value={org.id}>
                      {org.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={keywordFilter} onValueChange={setKeywordFilter}>
                <SelectTrigger className="h-9 w-full sm:w-[150px]">
                  <SelectValue placeholder="Keyword" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Keywords</SelectItem>
                  {keywords.map((keyword) => (
                    <SelectItem key={keyword} value={keyword}>
                      {keyword}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={sentimentFilter} onValueChange={setSentimentFilter}>
                <SelectTrigger className="h-9 w-full sm:w-[150px]">
                  <SelectValue placeholder="Sentiment" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Sentiment</SelectItem>
                  {SENTIMENT_OPTIONS.map((sentiment) => (
                    <SelectItem key={sentiment.value} value={sentiment.value}>
                      {sentiment.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={riskFilter} onValueChange={setRiskFilter}>
                <SelectTrigger className="h-9 w-full sm:w-[150px]">
                  <SelectValue placeholder="Risk Level" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Risk Levels</SelectItem>
                  {RISK_LEVEL_OPTIONS.map((risk) => (
                    <SelectItem key={risk.value} value={risk.value}>
                      {risk.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="flex w-full items-center gap-2 sm:w-auto">
                <Input
                  className="h-9 w-full sm:w-[140px]"
                  type="date"
                  value={startDateFilter}
                  onChange={(event) => setStartDateFilter(event.target.value)}
                />
                <Input
                  className="h-9 w-full sm:w-[140px]"
                  type="date"
                  value={endDateFilter}
                  onChange={(event) => setEndDateFilter(event.target.value)}
                />
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Post ID</TableHead>
                  <TableHead>Platform</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Organization</TableHead>
                  <TableHead>Keyword</TableHead>
                  <TableHead>Sentiment</TableHead>
                  <TableHead>Risk Level</TableHead>
                  <TableHead>Content Snippet</TableHead>
                  <TableHead>Source URL</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={11} className="py-10 text-center text-muted-foreground">
                      <Loader2 className="mx-auto mb-2 h-4 w-4 animate-spin" />
                      Loading sentiment posts...
                    </TableCell>
                  </TableRow>
                ) : null}
                {!isLoading && posts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={11} className="py-10 text-center text-muted-foreground">
                      No sentiment posts found for current filters.
                    </TableCell>
                  </TableRow>
                ) : null}
                {!isLoading &&
                  posts.map((post) => (
                    <TableRow key={post.id} className="hover:bg-muted/30">
                      <TableCell className="font-medium text-foreground">{post.postId}</TableCell>
                      <TableCell>{formatEnumLabel(post.platform)}</TableCell>
                      <TableCell className="max-w-[180px]">
                        {post.authorProfileUrl ? (
                          <a
                            href={post.authorProfileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block truncate text-primary underline-offset-2 hover:underline"
                            title={getAuthorDisplayName(post)}
                          >
                            {getAuthorDisplayName(post)}
                          </a>
                        ) : (
                          <span className="block truncate" title={getAuthorDisplayName(post)}>
                            {getAuthorDisplayName(post)}
                          </span>
                        )}
                        {post.authorUsername && post.authorUsername !== getAuthorDisplayName(post) ? (
                          <span className="block truncate text-xs text-muted-foreground" title={post.authorUsername}>
                            {post.authorUsername}
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell>{post.organization}</TableCell>
                      <TableCell>{post.keyword || "-"}</TableCell>
                      <TableCell>
                        <Badge className={cn("border border-transparent", sentimentBadge(post.sentiment))}>
                          {formatEnumLabel(post.sentiment)}
                        </Badge>
                      </TableCell>
                      <TableCell>{formatEnumLabel(post.riskLevel)}</TableCell>
                      <TableCell className="max-w-[320px] truncate">{post.contentSnippet || "-"}</TableCell>
                      <TableCell className="max-w-[220px] truncate">
                        {post.sourceUrl ? (
                          <a href={post.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-primary underline-offset-2 hover:underline">
                            {post.sourceUrl}
                          </a>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell>{formatDateOnly(post.dateOfCreation)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="bg-transparent"
                            onClick={() => void openDetails(post)}
                          >
                            <Eye className="mr-2 h-4 w-4" />
                            Details
                          </Button>
                          {canManageSentiment ? (
                            <Button
                              size="sm"
                              variant="outline"
                              className="bg-transparent"
                              onClick={() => openEditDialog(post)}
                              disabled={isSubmittingEdit}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                          ) : null}
                          {canManageSentiment ? (
                            <Button
                              size="sm"
                              variant="outline"
                              className="bg-transparent text-red-300 hover:bg-red-500/10 hover:text-red-200"
                              onClick={() => setPostPendingDelete(post)}
                              disabled={deletingPostId === post.id}
                            >
                              {deletingPostId === post.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </div>
          <div className="mt-4 flex flex-col items-center justify-between gap-4 border-t border-border pt-4 lg:flex-row">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Show</span>
              <Select value={String(limit)} onValueChange={handlePageSizeChange} disabled={isLoading}>
                <SelectTrigger className="h-8 w-20 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAGE_SIZE_OPTIONS.map((option) => (
                    <SelectItem key={option} value={String(option)}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span className="text-sm text-muted-foreground">mentions per page</span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="text-sm text-muted-foreground">
                Showing {startRecord}-{endRecord} of {totalRecords.toLocaleString()} mentions
              </span>
              <Button
                size="sm"
                variant="outline"
                className="h-8 bg-transparent px-3"
                disabled={page <= 1 || isLoading}
                onClick={() => goToPage(page - 1)}
              >
                Previous
              </Button>
              <div className="flex items-center gap-2 px-1">
                <span className="text-sm text-muted-foreground">Page</span>
                <Input
                  type="number"
                  min={1}
                  max={totalPages}
                  value={pageDraft}
                  onChange={(event) => setPageDraft(event.target.value)}
                  onBlur={commitPageDraft}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.currentTarget.blur()
                    }
                  }}
                  disabled={isLoading}
                  className="h-8 w-16 text-center text-sm"
                  aria-label="Current page"
                />
                <span className="text-sm text-muted-foreground">of {totalPages}</span>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="h-8 bg-transparent px-3"
                disabled={page >= totalPages || isLoading}
                onClick={() => goToPage(page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={canManageSentiment && isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create Sentiment Post</DialogTitle>
            <DialogDescription>
              Add a new post record for manual tracking and future sentiment correlation.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Platform</p>
              <Select
                value={createForm.platform}
                onValueChange={(value) =>
                  setCreateForm((prev) => ({ ...prev, platform: value as PlatformValue }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PLATFORM_OPTIONS.map((platform) => (
                    <SelectItem key={platform.value} value={platform.value}>
                      {platform.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Organization</p>
              <Input
                value={createOrgId ? organizationLookup[createOrgId] ?? createOrgId : "No organization selected"}
                disabled
                readOnly
                className="cursor-not-allowed opacity-70"
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Keyword *</p>
              <Select
                value={createForm.keyword}
                onValueChange={(value) => setCreateForm((prev) => ({ ...prev, keyword: value }))}
                disabled={isKeywordsLoading || keywords.length === 0}
              >
                <SelectTrigger>
                  <SelectValue placeholder={isKeywordsLoading ? "Loading keywords..." : "Select keyword"} />
                </SelectTrigger>
                <SelectContent>
                  {keywords.map((keyword) => (
                    <SelectItem key={keyword} value={keyword}>
                      {keyword}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Date of Creation</p>
              <Input
                type="date"
                value={createForm.dateOfCreation}
                onChange={(event) =>
                  setCreateForm((prev) => ({ ...prev, dateOfCreation: event.target.value }))
                }
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Sentiment</p>
              <Select
                value={createForm.sentiment}
                onValueChange={(value) =>
                  setCreateForm((prev) => ({ ...prev, sentiment: value as SentimentValue }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SENTIMENT_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Risk Level</p>
              <Select
                value={createForm.riskLevel}
                onValueChange={(value) =>
                  setCreateForm((prev) => ({ ...prev, riskLevel: value as RiskLevelValue }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RISK_LEVEL_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 md:col-span-2">
              <p className="text-xs font-medium text-muted-foreground">Content Snippet</p>
              <Textarea
                rows={3}
                value={createForm.contentSnippet}
                onChange={(event) =>
                  setCreateForm((prev) => ({ ...prev, contentSnippet: event.target.value }))
                }
                placeholder="Short snippet from the post"
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <p className="text-xs font-medium text-muted-foreground">Full Post Content *</p>
              <Textarea
                rows={6}
                value={createForm.fullPostContent}
                onChange={(event) =>
                  setCreateForm((prev) => ({ ...prev, fullPostContent: event.target.value }))
                }
                placeholder="Full text/content of the post"
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <p className="text-xs font-medium text-muted-foreground">Source URL</p>
              <Input
                type="url"
                value={createForm.sourceUrl}
                onChange={(event) =>
                  setCreateForm((prev) => ({ ...prev, sourceUrl: event.target.value }))
                }
                placeholder="https://..."
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              className="bg-transparent"
              onClick={() => {
                setIsCreateOpen(false)
                resetCreateForm()
              }}
            >
              Cancel
            </Button>
            <Button onClick={handleCreatePost} disabled={isSubmittingCreate || !createOrgId}>
              {isSubmittingCreate ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Create Post
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={isEditOpen}
        onOpenChange={(open) => {
          if (!isSubmittingEdit) {
            setIsEditOpen(open)
            if (!open) {
              setEditingPost(null)
            }
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Sentiment Post</DialogTitle>
            <DialogDescription>Update the selected sentiment post details.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Post ID</p>
              <Input value={editingPost?.postId ?? "-"} disabled readOnly className="cursor-not-allowed opacity-70" />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Organization</p>
              <Input
                value={editingPost ? organizationLookup[editingPost.orgId] ?? editingPost.organization ?? "-" : "-"}
                disabled
                readOnly
                className="cursor-not-allowed opacity-70"
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Platform</p>
              <Select
                value={editForm.platform}
                onValueChange={(value) => setEditForm((prev) => ({ ...prev, platform: value as PlatformValue }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PLATFORM_OPTIONS.map((platform) => (
                    <SelectItem key={platform.value} value={platform.value}>
                      {platform.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Keyword *</p>
              <Select
                value={editForm.keyword}
                onValueChange={(value) => setEditForm((prev) => ({ ...prev, keyword: value }))}
                disabled={isKeywordsLoading}
              >
                <SelectTrigger>
                  <SelectValue placeholder={isKeywordsLoading ? "Loading keywords..." : "Select keyword"} />
                </SelectTrigger>
                <SelectContent>
                  {editKeywordOptions.map((keyword) => (
                    <SelectItem key={keyword} value={keyword}>
                      {keyword}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Date of Creation</p>
              <Input
                type="date"
                value={editForm.dateOfCreation}
                onChange={(event) => setEditForm((prev) => ({ ...prev, dateOfCreation: event.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Sentiment</p>
              <Select
                value={editForm.sentiment}
                onValueChange={(value) => setEditForm((prev) => ({ ...prev, sentiment: value as SentimentValue }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SENTIMENT_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Risk Level</p>
              <Select
                value={editForm.riskLevel}
                onValueChange={(value) => setEditForm((prev) => ({ ...prev, riskLevel: value as RiskLevelValue }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RISK_LEVEL_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 md:col-span-2">
              <p className="text-xs font-medium text-muted-foreground">Content Snippet</p>
              <Textarea
                rows={3}
                value={editForm.contentSnippet}
                onChange={(event) => setEditForm((prev) => ({ ...prev, contentSnippet: event.target.value }))}
                placeholder="Short snippet from the post"
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <p className="text-xs font-medium text-muted-foreground">Full Post Content *</p>
              <Textarea
                rows={6}
                value={editForm.fullPostContent}
                onChange={(event) => setEditForm((prev) => ({ ...prev, fullPostContent: event.target.value }))}
                placeholder="Full text/content of the post"
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <p className="text-xs font-medium text-muted-foreground">Source URL</p>
              <Input
                type="url"
                value={editForm.sourceUrl}
                onChange={(event) => setEditForm((prev) => ({ ...prev, sourceUrl: event.target.value }))}
                placeholder="https://..."
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              className="bg-transparent"
              onClick={() => {
                setIsEditOpen(false)
                setEditingPost(null)
              }}
              disabled={isSubmittingEdit}
            >
              Cancel
            </Button>
            <Button onClick={handleEditPost} disabled={isSubmittingEdit || !editingPost}>
              {isSubmittingEdit ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={canManageSentiment && postPendingDelete !== null}
        onOpenChange={(open) => {
          if (!open && !deletingPostId) {
            setPostPendingDelete(null)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete post {postPendingDelete?.postId}?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. The sentiment post will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={Boolean(deletingPostId)}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault()
                void handleDeletePost()
              }}
              disabled={Boolean(deletingPostId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deletingPostId ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div
        className={cn(
          "fixed inset-y-0 right-0 z-40 h-full w-full max-w-xl overflow-y-auto border-l border-border bg-background/95 shadow-2xl backdrop-blur transition-transform duration-300",
          isDrawerOpen ? "translate-x-0" : "translate-x-full",
          isDrawerOpen ? "pointer-events-auto" : "pointer-events-none",
        )}
        role="dialog"
        aria-modal="false"
      >
        {selectedPost && (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-border p-4">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Post Details</p>
                <p className="mt-2 text-lg font-semibold text-foreground">{selectedPost.postId}</p>
                <p className="text-xs text-muted-foreground">{formatDateOnly(selectedPost.dateOfCreation)}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setIsDrawerOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {isDetailsLoading ? (
                <div className="rounded-xl border border-border/70 bg-muted/10 p-4 text-sm text-muted-foreground">
                  <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                  Loading latest details...
                </div>
              ) : null}

              <div className="rounded-xl border border-border/70 bg-muted/10 p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Content Snippet</p>
                <p className="mt-2 text-sm text-foreground">{selectedPost.contentSnippet || "-"}</p>
              </div>

              <div className="rounded-xl border border-border/70 bg-muted/10 p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Full Post Content</p>
                <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">{selectedPost.fullPostContent || "-"}</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-border/70 bg-muted/10 p-3">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Platform</p>
                  <p className="mt-2 text-sm font-semibold text-foreground">{formatEnumLabel(selectedPost.platform)}</p>
                </div>
                <div className="rounded-lg border border-border/70 bg-muted/10 p-3">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">User</p>
                  {selectedPost.authorProfileUrl ? (
                    <a
                      href={selectedPost.authorProfileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 block truncate text-sm font-semibold text-primary underline-offset-2 hover:underline"
                    >
                      {getAuthorDisplayName(selectedPost)}
                    </a>
                  ) : (
                    <p className="mt-2 truncate text-sm font-semibold text-foreground">
                      {getAuthorDisplayName(selectedPost)}
                    </p>
                  )}
                  {selectedPost.authorUsername && selectedPost.authorUsername !== getAuthorDisplayName(selectedPost) ? (
                    <p className="mt-1 truncate text-xs text-muted-foreground">{selectedPost.authorUsername}</p>
                  ) : null}
                </div>
                <div className="rounded-lg border border-border/70 bg-muted/10 p-3">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Organization</p>
                  <p className="mt-2 text-sm font-semibold text-foreground">{selectedPost.organization}</p>
                </div>
                <div className="rounded-lg border border-border/70 bg-muted/10 p-3">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Keyword</p>
                  <p className="mt-2 text-sm font-semibold text-foreground">{selectedPost.keyword || "-"}</p>
                </div>
                <div className="rounded-lg border border-border/70 bg-muted/10 p-3">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Sentiment</p>
                  <p className="mt-2 text-sm font-semibold text-foreground">{formatEnumLabel(selectedPost.sentiment)}</p>
                </div>
                <div className="rounded-lg border border-border/70 bg-muted/10 p-3">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Risk Level</p>
                  <p className="mt-2 text-sm font-semibold text-foreground">{formatEnumLabel(selectedPost.riskLevel)}</p>
                </div>
                <div className="rounded-lg border border-border/70 bg-muted/10 p-3">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Date of Creation</p>
                  <p className="mt-2 text-sm font-semibold text-foreground">{formatDateOnly(selectedPost.dateOfCreation)}</p>
                </div>
                <div className="rounded-lg border border-border/70 bg-muted/10 p-3">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Provider</p>
                  <p className="mt-2 text-sm font-semibold text-foreground">{selectedPost.provider || "-"}</p>
                </div>
                <div className="rounded-lg border border-border/70 bg-muted/10 p-3">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Provider Post ID</p>
                  <p className="mt-2 truncate text-sm font-semibold text-foreground">{selectedPost.providerPostId || "-"}</p>
                </div>
              </div>

              <Button
                size="sm"
                variant="outline"
                className="w-full bg-transparent"
                disabled={!selectedPost.sourceUrl}
                onClick={() => {
                  if (!selectedPost.sourceUrl) return
                  window.open(selectedPost.sourceUrl, "_blank", "noopener,noreferrer")
                }}
              >
                <ExternalLink className="mr-2 h-4 w-4" />
                Open Source URL
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
