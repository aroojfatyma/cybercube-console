"use client"

import { useEffect, useMemo, useState } from "react"
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "@/components/charts/dynamic-charts"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer } from "@/components/ui/chart"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useToast } from "@/components/ui/use-toast"
import { useOrganizations } from "@/hooks/use-organizations"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { matchesSelectedOrganization } from "@/lib/cubex-org-ids"
import { cn } from "@/lib/utils"
import { ExternalLink, Eye, X } from "lucide-react"

const sentimentTrend = [
  { date: "Sep 10", negative: 12, neutral: 8, positive: 3 },
  { date: "Sep 13", negative: 10, neutral: 7, positive: 4 },
  { date: "Sep 16", negative: 9, neutral: 6, positive: 5 },
  { date: "Sep 19", negative: 14, neutral: 5, positive: 4 },
  { date: "Sep 22", negative: 11, neutral: 7, positive: 6 },
]

const sentimentMentions = [
  {
    id: "POST-7841",
    platform: "X",
    organization: "CyberCube",
    orgId: "org-cybercube",
    sentiment: "Negative",
    risk: "High",
    content: "Service outage rumored to impact customer data. Thread gaining traction.",
    date: "2025-09-22",
    url: "https://x.com/brand/status/7841",
    notes: "Comms team preparing response.",
    keywords: ["outage", "data leak", "brand"],
  },
  {
    id: "POST-7847",
    platform: "Reddit",
    organization: "Nimbus Retail",
    orgId: "org-nimbus",
    sentiment: "Neutral",
    risk: "Medium",
    content: "Discussion on product quality after recent update.",
    date: "2025-09-21",
    url: "https://reddit.com/r/brand/7847",
    notes: "Monitor for escalation.",
    keywords: ["update", "quality", "feedback"],
  },
  {
    id: "POST-7852",
    platform: "Facebook",
    organization: "CyberCube",
    orgId: "org-cybercube",
    sentiment: "Positive",
    risk: "Low",
    content: "Customers praising the new security dashboard UI.",
    date: "2025-09-20",
    url: "https://facebook.com/posts/7852",
    notes: "No action required.",
    keywords: ["praise", "security", "dashboard"],
  },
  {
    id: "POST-7859",
    platform: "News",
    organization: "CyberCube",
    orgId: "org-cybercube",
    sentiment: "Negative",
    risk: "High",
    content: "Article claims potential brand impersonation wave.",
    date: "2025-09-19",
    url: "https://news.example.com/brand-impersonation",
    notes: "Analyst reviewing claims.",
    keywords: ["impersonation", "press"],
  },
  {
    id: "POST-7864",
    platform: "LinkedIn",
    organization: "Nimbus Retail",
    orgId: "org-nimbus",
    sentiment: "Neutral",
    risk: "Low",
    content: "Partner post about upcoming collaboration.",
    date: "2025-09-18",
    url: "https://linkedin.com/posts/7864",
    notes: "Informational.",
    keywords: ["partner", "collaboration"],
  },
]

const platformOptions = ["All Platforms", "X", "Facebook", "Reddit", "News", "LinkedIn"]
const sentimentOptions = ["All Sentiment", "Negative", "Neutral", "Positive"]
const riskOptions = ["All Risk", "Low", "Medium", "High"]

export default function SentimentAnalysisPage() {
  const { toast } = useToast()
  const { organizations } = useOrganizations()
  const { selectedOrganizations } = useThreatHubUI()
  const [searchQuery, setSearchQuery] = useState("")
  const [platformFilter, setPlatformFilter] = useState("All Platforms")
  const [sentimentFilter, setSentimentFilter] = useState("All Sentiment")
  const [riskFilter, setRiskFilter] = useState("All Risk")
  const [selectedMentionId, setSelectedMentionId] = useState<string | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)

  const dateRange = useMemo(() => {
    const dates = sentimentMentions.map((mention) => new Date(mention.date))
    const latest = new Date(Math.max(...dates.map((date) => date.getTime())))
    const start = new Date(latest)
    start.setDate(latest.getDate() - 30)
    const format = (date: Date) => date.toISOString().slice(0, 10)
    return { from: format(start), to: format(latest) }
  }, [])

  const filteredMentions = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase()
    const selectedOrgIds = organizations
      .filter((org) => matchesSelectedOrganization(org, selectedOrganizations))
      .map((org) => org.id)
    return sentimentMentions.filter((mention) => {
      const matchesOrg = selectedOrgIds.length === 0 || selectedOrgIds.includes(mention.orgId)
      const matchesPlatform = platformFilter === "All Platforms" || mention.platform === platformFilter
      const matchesSentiment = sentimentFilter === "All Sentiment" || mention.sentiment === sentimentFilter
      const matchesRisk = riskFilter === "All Risk" || mention.risk === riskFilter
      const matchesSearch =
        !normalized ||
        mention.content.toLowerCase().includes(normalized) ||
        mention.id.toLowerCase().includes(normalized)
      const mentionDate = new Date(mention.date)
      const matchesDate =
        mentionDate >= new Date(dateRange.from) && mentionDate <= new Date(dateRange.to)
      return matchesOrg && matchesPlatform && matchesSentiment && matchesRisk && matchesSearch && matchesDate
    })
  }, [dateRange.from, dateRange.to, organizations, platformFilter, riskFilter, searchQuery, selectedOrganizations, sentimentFilter])

  const sentimentCounts = useMemo(() => {
    const base = { Negative: 0, Neutral: 0, Positive: 0 }
    filteredMentions.forEach((mention) => {
      base[mention.sentiment as keyof typeof base] += 1
    })
    return base
  }, [filteredMentions])

  const openDetails = (mentionId: string) => {
    setSelectedMentionId(mentionId)
    setIsDrawerOpen(true)
  }

  const selectedMention = filteredMentions.find((mention) => mention.id === selectedMentionId)

  useEffect(() => {
    if (!filteredMentions.length) {
      setSelectedMentionId(null)
      setIsDrawerOpen(false)
      return
    }
    if (selectedMentionId && !filteredMentions.some((mention) => mention.id === selectedMentionId)) {
      setSelectedMentionId(filteredMentions[0].id)
    }
  }, [filteredMentions, selectedMentionId])

  const handleLegendClick = (sentiment: string) => {
    setSentimentFilter(sentiment)
  }

  const sentimentBadge = (sentiment: string) => {
    if (sentiment === "Negative") return "bg-red-500/15 text-red-300"
    if (sentiment === "Positive") return "bg-emerald-500/15 text-emerald-300"
    return "bg-slate-500/20 text-slate-200"
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-balance">Sentiment Analysis</h1>
          <p className="text-sm text-muted-foreground">
            Analyst view of social mentions tied to monitored organizations.
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          className="bg-transparent"
          onClick={() => toast({ title: "Export started", description: "Preparing sentiment export." })}
        >
          Export
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total Mentions", value: filteredMentions.length, filter: "All" },
          { label: "Negative Mentions", value: sentimentCounts.Negative, filter: "Negative" },
          { label: "Neutral Mentions", value: sentimentCounts.Neutral, filter: "Neutral" },
          { label: "Positive Mentions", value: sentimentCounts.Positive, filter: "Positive" },
        ].map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => setSentimentFilter(card.filter === "All" ? "All Sentiment" : card.filter)}
            className={cn(
              "rounded-xl border border-border/70 bg-card/70 p-4 text-left transition hover:border-border/90",
              (card.filter === "All" && sentimentFilter === "All Sentiment") ||
                sentimentFilter === card.filter
                ? "border-primary/60 shadow-sm"
                : "",
            )}
          >
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">{card.label}</p>
            </div>
            <p className="mt-3 text-2xl font-semibold text-foreground">{card.value}</p>
          </button>
        ))}
      </div>

      <Card className="border-border/70 bg-card/70">
        <CardHeader className="space-y-2">
          <CardTitle>Sentiment Over Time</CardTitle>
          <p className="text-xs text-muted-foreground">Click a legend item to filter the mentions table.</p>
        </CardHeader>
        <CardContent>
          <ChartContainer
            className="h-56 w-full"
            config={{
              negative: { label: "Negative", color: "#ef4444" },
              neutral: { label: "Neutral", color: "#94a3b8" },
              positive: { label: "Positive", color: "#22c55e" },
            }}
          >
            <LineChart data={sentimentTrend}>
              <CartesianGrid strokeDasharray="4 4" />
              <XAxis dataKey="date" tickLine={false} axisLine={false} />
              <YAxis tickLine={false} axisLine={false} />
              <RechartsTooltip />
              <Legend
                onClick={(payload) => {
                  if (payload?.value) {
                    handleLegendClick(payload.value)
                  }
                }}
              />
              <Line dataKey="negative" name="Negative" stroke="var(--color-negative)" strokeWidth={2} dot={false} />
              <Line dataKey="neutral" name="Neutral" stroke="var(--color-neutral)" strokeWidth={2} dot={false} />
              <Line dataKey="positive" name="Positive" stroke="var(--color-positive)" strokeWidth={2} dot={false} />
            </LineChart>
          </ChartContainer>
        </CardContent>
      </Card>

      <Card className="border-border/70 bg-card/70">
        <CardHeader className="space-y-1">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>Mentions</CardTitle>
              <p className="text-xs text-muted-foreground">{filteredMentions.length} mentions found</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                placeholder="Search by keyword or post ID..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="h-9 w-56"
              />
              <Select value={platformFilter} onValueChange={setPlatformFilter}>
                <SelectTrigger className="h-9 w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {platformOptions.map((platform) => (
                    <SelectItem key={platform} value={platform}>
                      {platform}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={sentimentFilter} onValueChange={setSentimentFilter}>
                <SelectTrigger className="h-9 w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {sentimentOptions.map((sentiment) => (
                    <SelectItem key={sentiment} value={sentiment}>
                      {sentiment}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={riskFilter} onValueChange={setRiskFilter}>
                <SelectTrigger className="h-9 w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {riskOptions.map((risk) => (
                    <SelectItem key={risk} value={risk}>
                      {risk}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
                  <TableHead>Organization</TableHead>
                  <TableHead>Sentiment</TableHead>
                  <TableHead>Risk Level</TableHead>
                  <TableHead>Content Snippet</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMentions.map((mention) => (
                  <TableRow key={mention.id} className="hover:bg-muted/30">
                    <TableCell className="font-medium text-foreground">{mention.id}</TableCell>
                    <TableCell>{mention.platform}</TableCell>
                    <TableCell>{mention.organization}</TableCell>
                    <TableCell>
                      <Badge className={cn("border border-transparent", sentimentBadge(mention.sentiment))}>
                        {mention.sentiment}
                      </Badge>
                    </TableCell>
                    <TableCell>{mention.risk}</TableCell>
                    <TableCell className="max-w-[320px] truncate">{mention.content}</TableCell>
                    <TableCell>{mention.date}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        className="bg-transparent"
                        onClick={() => openDetails(mention.id)}
                      >
                        <Eye className="mr-2 h-4 w-4" />
                        Details
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div
        className={cn(
          "fixed right-0 top-0 z-40 h-full w-full max-w-xl border-l border-border bg-background/95 shadow-2xl backdrop-blur transition-transform duration-300",
          isDrawerOpen ? "translate-x-0" : "translate-x-full",
          isDrawerOpen ? "pointer-events-auto" : "pointer-events-none",
        )}
        role="dialog"
        aria-modal="false"
      >
        {selectedMention && (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-border p-4">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Mention Details</p>
                <p className="mt-2 text-lg font-semibold text-foreground">{selectedMention.id}</p>
                <p className="text-xs text-muted-foreground">{selectedMention.date}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setIsDrawerOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              <div className="rounded-xl border border-border/70 bg-muted/10 p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Full Content</p>
                <p className="mt-2 text-sm text-foreground">{selectedMention.content}</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-border/70 bg-muted/10 p-3">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Platform</p>
                  <p className="mt-2 text-sm font-semibold text-foreground">{selectedMention.platform}</p>
                </div>
                <div className="rounded-lg border border-border/70 bg-muted/10 p-3">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Organization</p>
                  <p className="mt-2 text-sm font-semibold text-foreground">{selectedMention.organization}</p>
                </div>
                <div className="rounded-lg border border-border/70 bg-muted/10 p-3">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Sentiment</p>
                  <p className="mt-2 text-sm font-semibold text-foreground">{selectedMention.sentiment}</p>
                </div>
                <div className="rounded-lg border border-border/70 bg-muted/10 p-3">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Risk Level</p>
                  <p className="mt-2 text-sm font-semibold text-foreground">{selectedMention.risk}</p>
                </div>
              </div>

              <div className="rounded-xl border border-border/70 bg-muted/10 p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Detected Sentiment</p>
                <p className="mt-2 text-sm text-foreground">
                  Classified as {selectedMention.sentiment.toLowerCase()} based on language intensity and keywords.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedMention.keywords.map((keyword) => (
                    <Badge key={keyword} variant="outline">
                      {keyword}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-border/70 bg-muted/10 p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Analyst Notes</p>
                <p className="mt-2 text-sm text-foreground">{selectedMention.notes}</p>
              </div>

              <Button
                size="sm"
                variant="outline"
                className="w-full bg-transparent"
                onClick={() => {
                  toast({ title: "Opening source", description: selectedMention.url })
                  window.open(selectedMention.url, "_blank", "noopener,noreferrer")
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
