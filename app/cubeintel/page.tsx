"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "@/components/charts/dynamic-charts"

const claimData = [
  {
    id: "claim-221",
    title: "Ransomware gang claims data leak from regional bank",
    category: "Ransomware",
    threatActor: "CrimsonLock",
    victim: "Northbridge Bank",
    country: "United States",
    region: "North America",
    industry: "Finance",
    published: "2025-02-18",
  },
  {
    id: "claim-228",
    title: "Phishing kit advertised targeting fintech customers",
    category: "Phishing",
    threatActor: "SilverFox",
    victim: "Apex Fintech",
    country: "United Kingdom",
    region: "Europe",
    industry: "Finance",
    published: "2025-02-17",
  },
  {
    id: "claim-233",
    title: "Leaked credentials marketplace post",
    category: "Data Leak",
    threatActor: "GhostMarket",
    victim: "Veridian SaaS",
    country: "Canada",
    region: "North America",
    industry: "Technology",
    published: "2025-02-15",
  },
  {
    id: "claim-236",
    title: "DDoS campaign targets telecom providers",
    category: "DDoS Attack",
    threatActor: "StormGlyph",
    victim: "Helios Telecom",
    country: "Germany",
    region: "Europe",
    industry: "Telecom",
    published: "2025-02-14",
  },
  {
    id: "claim-239",
    title: "Defacement wave hits government portals",
    category: "Defacement",
    threatActor: "NightPulse",
    victim: "Ministry of Trade",
    country: "UAE",
    region: "Middle East",
    industry: "Government",
    published: "2025-02-13",
  },
  {
    id: "claim-242",
    title: "Data breach claim against retail chain",
    category: "Data Breach",
    threatActor: "CrimsonLock",
    victim: "Orchid Retail",
    country: "France",
    region: "Europe",
    industry: "Retail",
    published: "2025-02-12",
  },
  {
    id: "claim-245",
    title: "Ransomware operators leak health records",
    category: "Ransomware",
    threatActor: "ShadowUnit",
    victim: "Wellspire Health",
    country: "United States",
    region: "North America",
    industry: "Healthcare",
    published: "2025-02-11",
  },
  {
    id: "claim-248",
    title: "Phishing campaign targets insurance customers",
    category: "Phishing",
    threatActor: "SilverFox",
    victim: "Atlas Insurance",
    country: "Spain",
    region: "Europe",
    industry: "Insurance",
    published: "2025-02-10",
  },
  {
    id: "claim-251",
    title: "Data exposure listing from logistics provider",
    category: "Data Exposure",
    threatActor: "GhostMarket",
    victim: "Northstar Logistics",
    country: "Singapore",
    region: "APAC",
    industry: "Logistics",
    published: "2025-02-08",
  },
  {
    id: "claim-254",
    title: "Ransomware threat posted against SaaS vendor",
    category: "Ransomware",
    threatActor: "CrimsonLock",
    victim: "Blueforge Cloud",
    country: "United States",
    region: "North America",
    industry: "Technology",
    published: "2025-02-07",
  },
]

const attackCategories = [
  "Ransomware",
  "Data Breach",
  "Data Leak",
  "DDoS Attack",
  "Defacement",
  "Phishing",
]

const timeRanges = [
  { value: "24h", label: "Last 24 hours" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "3m", label: "Last 3 months" },
  { value: "custom", label: "Custom range" },
]

const getRangeStart = (range: string, customStart?: string) => {
  const now = new Date("2025-02-19T00:00:00Z")
  if (range === "24h") return new Date(now.getTime() - 24 * 60 * 60 * 1000)
  if (range === "7d") return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
  if (range === "30d") return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
  if (range === "3m") return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000)
  if (range === "custom" && customStart) return new Date(customStart)
  return new Date("2025-01-01T00:00:00Z")
}

export default function ThreatLandscapePage() {
  const [timeRange, setTimeRange] = useState("30d")
  const [region, setRegion] = useState("All")
  const [country, setCountry] = useState("All")
  const [industry, setIndustry] = useState("All")
  const [customStart, setCustomStart] = useState("")
  const [customEnd, setCustomEnd] = useState("")
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])

  const filteredClaims = useMemo(() => {
    const start = getRangeStart(timeRange, customStart)
    const end = customEnd ? new Date(customEnd) : new Date("2025-02-19T00:00:00Z")
    return claimData.filter((claim) => {
      const published = new Date(claim.published)
      if (published < start || published > end) return false
      if (region !== "All" && claim.region !== region) return false
      if (country !== "All" && claim.country !== country) return false
      if (industry !== "All" && claim.industry !== industry) return false
      if (selectedCategories.length > 0 && !selectedCategories.includes(claim.category)) return false
      return true
    })
  }, [country, customEnd, customStart, industry, region, selectedCategories, timeRange])

  const totalThreatClaims = filteredClaims.length
  const totalDdos = filteredClaims.filter((claim) => claim.category === "DDoS Attack").length

  const mostTargetedCountry = useMemo(() => {
    const counts = filteredClaims.reduce<Record<string, number>>((acc, claim) => {
      acc[claim.country] = (acc[claim.country] ?? 0) + 1
      return acc
    }, {})
    const entry = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]
    return entry ? entry[0] : "N/A"
  }, [filteredClaims])

  const mostTargetedIndustry = useMemo(() => {
    const counts = filteredClaims.reduce<Record<string, number>>((acc, claim) => {
      acc[claim.industry] = (acc[claim.industry] ?? 0) + 1
      return acc
    }, {})
    const entry = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]
    return entry ? entry[0] : "N/A"
  }, [filteredClaims])

  const topCountries = useMemo(() => {
    const counts = filteredClaims.reduce<Record<string, number>>((acc, claim) => {
      acc[claim.country] = (acc[claim.country] ?? 0) + 1
      return acc
    }, {})
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value, percent: totalThreatClaims ? Math.round((value / totalThreatClaims) * 100) : 0 }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8)
  }, [filteredClaims, totalThreatClaims])

  const topIndustries = useMemo(() => {
    const counts = filteredClaims.reduce<Record<string, number>>((acc, claim) => {
      acc[claim.industry] = (acc[claim.industry] ?? 0) + 1
      return acc
    }, {})
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value, percent: totalThreatClaims ? Math.round((value / totalThreatClaims) * 100) : 0 }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8)
  }, [filteredClaims, totalThreatClaims])

  const attackDistribution = useMemo(() => {
    const counts = filteredClaims.reduce<Record<string, number>>((acc, claim) => {
      acc[claim.category] = (acc[claim.category] ?? 0) + 1
      return acc
    }, {})
    const main = attackCategories.map((category) => ({
      name: category,
      value: counts[category] ?? 0,
    }))
    const other = Object.entries(counts)
      .filter(([key]) => !attackCategories.includes(key))
      .reduce((sum, [, value]) => sum + value, 0)
    if (other > 0) main.push({ name: "Other", value: other })
    return main.filter((entry) => entry.value > 0)
  }, [filteredClaims])

  const ransomwareGroups = useMemo(() => {
    const counts = filteredClaims
      .filter((claim) => claim.category === "Ransomware")
      .reduce<Record<string, number>>((acc, claim) => {
        acc[claim.threatActor] = (acc[claim.threatActor] ?? 0) + 1
        return acc
      }, {})
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6)
  }, [filteredClaims])

  const topCategory = useMemo(() => {
    const counts = filteredClaims.reduce<Record<string, number>>((acc, claim) => {
      acc[claim.category] = (acc[claim.category] ?? 0) + 1
      return acc
    }, {})
    const entry = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]
    return entry ? entry[0] : "N/A"
  }, [filteredClaims])

  const ddosShare = totalThreatClaims
    ? Math.round((totalDdos / totalThreatClaims) * 100)
    : 0

  const ransomwareShare = useMemo(() => {
    const ransomwareCount = filteredClaims.filter((claim) => claim.category === "Ransomware").length
    return totalThreatClaims ? Math.round((ransomwareCount / totalThreatClaims) * 100) : 0
  }, [filteredClaims, totalThreatClaims])

  const claimsPerDay = totalThreatClaims && timeRange !== "custom"
    ? Math.round(totalThreatClaims / (timeRange === "24h" ? 1 : timeRange === "7d" ? 7 : timeRange === "30d" ? 30 : 90))
    : 0

  const attacksOverTime = useMemo(() => {
    const bucketed = filteredClaims.reduce<Record<string, number>>((acc, claim) => {
      const date = new Date(claim.published)
      const key = timeRange === "3m" ? `${date.getUTCFullYear()}-W${Math.ceil(date.getUTCDate() / 7)}` : claim.published
      acc[key] = (acc[key] ?? 0) + 1
      return acc
    }, {})
    return Object.entries(bucketed)
      .map(([date, value]) => ({ date, value }))
      .sort((a, b) => a.date.localeCompare(b.date))
  }, [filteredClaims, timeRange])

  const latestClaims = useMemo(() => {
    return [...filteredClaims]
      .sort((a, b) => new Date(b.published).getTime() - new Date(a.published).getTime())
      .slice(0, 8)
  }, [filteredClaims])

  return (
    <div className="space-y-6">
      <CubeIntelPageHeader
        title="Threat Landscape"
        description="Strategic situational awareness derived exclusively from adversary claims."
        actions={
          <Button size="sm" className="no-print" onClick={() => window.print()}>
            Export PDF
          </Button>
        }
      />

      <Card className="no-print">
        <CardHeader>
          <CardTitle className="text-base">Filters</CardTitle>
          <CardDescription>Filters map directly to adversary claim parameters.</CardDescription>
        </CardHeader>
        <CardContent className="rounded-xl border border-border/60 bg-muted/10 p-4">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1.2fr_1fr_1fr_1fr_1.2fr]">
            <div className="rounded-lg border border-border/70 bg-card/70 p-3 shadow-sm transition hover:border-primary/40">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Time Range</p>
              <Select value={timeRange} onValueChange={setTimeRange}>
                <SelectTrigger className="mt-2 h-9">
                  <SelectValue placeholder="Select range" />
                </SelectTrigger>
                <SelectContent>
                  {timeRanges.map((range) => (
                    <SelectItem key={range.value} value={range.value}>
                      {range.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {timeRange === "custom" && (
                <div className="mt-2 grid gap-2 md:grid-cols-2">
                  <Input type="date" value={customStart} onChange={(event) => setCustomStart(event.target.value)} />
                  <Input type="date" value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} />
                </div>
              )}
            </div>
            <div className="rounded-lg border border-border/70 bg-card/70 p-3 shadow-sm transition hover:border-primary/40">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Region</p>
              <Select value={region} onValueChange={setRegion}>
                <SelectTrigger className="mt-2 h-9">
                  <SelectValue placeholder="All regions" />
                </SelectTrigger>
                <SelectContent>
                  {["All", "North America", "Europe", "APAC", "Middle East"].map((value) => (
                    <SelectItem key={value} value={value}>
                      {value}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="rounded-lg border border-border/70 bg-card/70 p-3 shadow-sm transition hover:border-primary/40">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Country</p>
              <Select value={country} onValueChange={setCountry}>
                <SelectTrigger className="mt-2 h-9">
                  <SelectValue placeholder="All countries" />
                </SelectTrigger>
                <SelectContent>
                  {["All", "United States", "United Kingdom", "Canada", "Germany", "France", "Spain", "UAE", "Singapore"].map(
                    (value) => (
                      <SelectItem key={value} value={value}>
                        {value}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="rounded-lg border border-border/70 bg-card/70 p-3 shadow-sm transition hover:border-primary/40">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Industry</p>
              <Select value={industry} onValueChange={setIndustry}>
                <SelectTrigger className="mt-2 h-9">
                  <SelectValue placeholder="All industries" />
                </SelectTrigger>
                <SelectContent>
                  {["All", "Finance", "Technology", "Telecom", "Government", "Retail", "Healthcare", "Insurance", "Logistics"].map(
                    (value) => (
                      <SelectItem key={value} value={value}>
                        {value}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="rounded-lg border border-border/70 bg-card/70 p-3 shadow-sm transition hover:border-primary/40">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Attack Category</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {attackCategories.map((category) => {
                  const active = selectedCategories.includes(category)
                  return (
                    <Button
                      key={category}
                      size="sm"
                      variant={active ? "secondary" : "outline"}
                      className={active ? "" : "bg-transparent"}
                      onClick={() =>
                        setSelectedCategories((prev) =>
                          prev.includes(category) ? prev.filter((item) => item !== category) : [...prev, category],
                        )
                      }
                    >
                      {category}
                    </Button>
                  )
                })}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Scope Summary</CardTitle>
          <CardDescription>Contextual highlights from the filtered claim set.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-4">
          <div className="rounded-lg border border-border bg-muted/20 p-3">
            <p className="text-xs text-muted-foreground">Top Attack Category</p>
            <p className="text-lg font-semibold">{topCategory}</p>
          </div>
          <div className="rounded-lg border border-border bg-muted/20 p-3">
            <p className="text-xs text-muted-foreground">Ransomware Share</p>
            <p className="text-lg font-semibold">{ransomwareShare}%</p>
          </div>
          <div className="rounded-lg border border-border bg-muted/20 p-3">
            <p className="text-xs text-muted-foreground">DDoS Share</p>
            <p className="text-lg font-semibold">{ddosShare}%</p>
          </div>
          <div className="rounded-lg border border-border bg-muted/20 p-3">
            <p className="text-xs text-muted-foreground">Claims per Day</p>
            <p className="text-lg font-semibold">{claimsPerDay || "Custom"}</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground">Total Threat Claims</p>
            <p className="text-2xl font-semibold">{totalThreatClaims}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground">Total DDoS Attacks</p>
            <p className="text-2xl font-semibold">{totalDdos}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground">Most Targeted Country</p>
            <p className="text-2xl font-semibold">{mostTargetedCountry}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground">Most Targeted Industry</p>
            <p className="text-2xl font-semibold">{mostTargetedIndustry}</p>
          </CardContent>
        </Card>
      </div>

      {region !== "All" && (
        <Card>
          <CardHeader>
            <CardTitle>Top Targeted Countries</CardTitle>
            <CardDescription>Visible when a Region filter is applied.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 pt-4 lg:grid-cols-[1fr_220px]">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={topCountries} layout="vertical" margin={{ left: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a2a3a" />
                <XAxis type="number" stroke="#9ca3af" />
                <YAxis dataKey="name" type="category" stroke="#9ca3af" width={120} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#151525",
                    border: "1px solid #2a2a3a",
                    borderRadius: "6px",
                  }}
                />
                <Bar dataKey="value" fill="#8b5cf6" radius={[0, 4, 4, 0]}>
                  <LabelList dataKey="value" position="right" fill="#9ca3af" fontSize={10} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <div className="space-y-2 text-xs text-muted-foreground">
              {topCountries.map((countryItem) => (
                <div key={countryItem.name} className="flex items-center justify-between">
                  <span>{countryItem.name}</span>
                  <span>{countryItem.value} · {countryItem.percent}%</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Top Targeted Industries</CardTitle>
            <CardDescription>Top sectors by claim count.</CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={topIndustries} margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a2a3a" />
                <XAxis dataKey="name" stroke="#9ca3af" />
                <YAxis stroke="#9ca3af" allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#151525",
                    border: "1px solid #2a2a3a",
                    borderRadius: "6px",
                  }}
                />
                <Bar dataKey="value" fill="#6366f1" radius={[4, 4, 0, 0]}>
                  <LabelList dataKey="value" position="top" fill="#9ca3af" fontSize={10} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Attack Type Distribution</CardTitle>
            <CardDescription>Category mix based on filtered claims.</CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie data={attackDistribution} dataKey="value" innerRadius={50} outerRadius={80}>
                  {attackDistribution.map((entry, index) => (
                    <Cell key={entry.name} fill={["#8b5cf6", "#38bdf8", "#22c55e", "#f59e0b", "#ef4444", "#e879f9", "#64748b"][index % 7]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#151525",
                    border: "1px solid #2a2a3a",
                    borderRadius: "6px",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {ransomwareGroups.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Top Active Ransomware Groups</CardTitle>
            <CardDescription>Visible when ransomware appears in the dataset.</CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={ransomwareGroups} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a2a3a" />
                <XAxis type="number" stroke="#9ca3af" />
                <YAxis dataKey="name" type="category" stroke="#9ca3af" width={140} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#151525",
                    border: "1px solid #2a2a3a",
                    borderRadius: "6px",
                  }}
                />
                <Bar dataKey="value" fill="#ef4444" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Attacks Over Time</CardTitle>
          <CardDescription>Daily or weekly trend based on selected range.</CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={attacksOverTime}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2a2a3a" />
              <XAxis dataKey="date" stroke="#9ca3af" />
              <YAxis stroke="#9ca3af" allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#151525",
                  border: "1px solid #2a2a3a",
                  borderRadius: "6px",
                }}
              />
              <Line type="monotone" dataKey="value" stroke="#22c55e" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Latest Adversary Claims</CardTitle>
          <CardDescription>Snapshot for context only.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 pt-4">
          {latestClaims.map((claim) => (
            <div key={claim.id} className="rounded-lg border border-border bg-muted/20 p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium">{claim.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {claim.category} · {claim.threatActor}
                  </p>
                </div>
                <Badge variant="outline">{claim.published}</Badge>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span>Victim: {claim.victim}</span>
                <span>Country: {claim.country}</span>
              </div>
              <div className="mt-3">
                <Button asChild size="sm" variant="outline" className="bg-transparent">
                  <Link href={`/cubeintel/adversary-claims/${claim.id}`}>View Claim</Link>
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="print-only hidden">
        <Card className="border border-border">
          <CardHeader>
            <CardTitle>Threat Landscape Report</CardTitle>
            <CardDescription>Generated from filtered adversary claims.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>Total Claims: {totalThreatClaims}</p>
            <p>Total DDoS Attacks: {totalDdos}</p>
            <p>Most Targeted Country: {mostTargetedCountry}</p>
            <p>Most Targeted Industry: {mostTargetedIndustry}</p>
            <p>Top Category: {topCategory}</p>
            <p>Ransomware Share: {ransomwareShare}%</p>
            <p>DDoS Share: {ddosShare}%</p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
