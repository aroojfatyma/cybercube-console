'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { NavSidebar } from '@/components/nav-sidebar'
import { TopHeader } from '@/components/top-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Plus, AlertTriangle, Activity, Users } from 'lucide-react'
import { ComplianceSecurityGauge } from '@/components/compliance/security-gauge'
import { ComplianceVendorRiskHeatmap, type VendorHeatmapItem } from '@/components/compliance/vendor-risk-heatmap'
import { ComplianceRiskCategoryChart } from '@/components/compliance/risk-category-chart'
import { ComplianceRiskTierPie } from '@/components/compliance/risk-tier-pie'
import { ComplianceExposureCards } from '@/components/compliance/exposure-cards'
import { ComplianceKpiSparklineCard } from '@/components/compliance/kpi-sparkline-card'
import { ComplianceAddVendorModal } from '@/components/compliance/add-vendor-modal'
import { ComplianceTagEditModal } from '@/components/compliance/tag-edit-modal'
import { ComplianceTagActionModal, type TagData } from '@/components/compliance/tag-action-modal'

export type RiskTier = 'Low' | 'Medium' | 'High' | 'Critical'

export interface ComplianceVendorRow {
  id: number
  name: string
  industry: string
  score: number
  tier: RiskTier
  date: string
  tags: string[]
  impact: number
  likelihood: number
}

const INITIAL_VENDORS: ComplianceVendorRow[] = [
  { id: 1, name: 'Acme Corp', industry: 'Finance', score: 92, tier: 'Low', date: '2025-10-12', tags: ['SOC2', 'Critical'], impact: 8, likelihood: 2 },
  { id: 2, name: 'Globex Inc', industry: 'Technology', score: 45, tier: 'Medium', date: '2025-10-10', tags: ['Cloud'], impact: 5, likelihood: 6 },
  { id: 3, name: 'Soylent Corp', industry: 'Manufacturing', score: 12, tier: 'Critical', date: '2025-10-08', tags: ['P1', 'Legacy'], impact: 9, likelihood: 9 },
  { id: 4, name: 'Umbrella Corp', industry: 'Biotech', tier: 'High', score: 25, date: '2025-10-15', tags: ['Bio', 'Research'], impact: 7, likelihood: 8 },
  { id: 5, name: 'Cyberdyne', industry: 'Defense', score: 88, tier: 'Low', date: '2025-10-11', tags: ['AI', 'Gov'], impact: 3, likelihood: 2 },
  { id: 6, name: 'Massive Dynamic', industry: 'Technology', score: 75, tier: 'Low', date: '2025-10-18', tags: ['API', 'Beta'], impact: 4, likelihood: 3 },
  { id: 7, name: 'Hooli', industry: 'Software', score: 33, tier: 'High', date: '2025-10-20', tags: ['Cloud', 'Infra'], impact: 6, likelihood: 8 },
  { id: 8, name: 'Vehement', industry: 'Finance', score: 95, tier: 'Low', date: '2025-10-22', tags: ['Audit'], impact: 2, likelihood: 1 },
]

const KPI = {
  avgScore: 82,
  highRisk: 3,
  criticalFindings: 12,
  totalVendors: 42,
}

export default function VendorRiskPage() {
  const router = useRouter()
  const [vendors, setVendors] = useState<ComplianceVendorRow[]>(INITIAL_VENDORS)
  const [search, setSearch] = useState('')
  const [addVendorOpen, setAddVendorOpen] = useState(false)
  const [tagModalVendorId, setTagModalVendorId] = useState<number | null>(null)
  const [selectedTag, setSelectedTag] = useState<TagData | null>(null)

  const heatmapData: VendorHeatmapItem[] = useMemo(
    () => vendors.map((v) => ({ id: v.id, name: v.name, impact: v.impact, likelihood: v.likelihood })),
    [vendors]
  )

  const filteredVendors = useMemo(() => {
    if (!search.trim()) return vendors
    const q = search.toLowerCase()
    return vendors.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        v.industry.toLowerCase().includes(q) ||
        v.tags.some((t) => t.toLowerCase().includes(q))
    )
  }, [vendors, search])

  const handleTierChange = (id: number, tier: RiskTier) => {
    setVendors((prev) => prev.map((v) => (v.id === id ? { ...v, tier } : v)))
  }

  const handleSaveTags = (input: string) => {
    if (!input.trim() || tagModalVendorId == null) return
    const newTags = input
      .split('\n')
      .map((t) => t.trim())
      .filter(Boolean)
    setVendors((prev) =>
      prev.map((v) =>
        v.id === tagModalVendorId ? { ...v, tags: [...v.tags, ...newTags] } : v
      )
    )
    setTagModalVendorId(null)
  }

  const handleUpdateTag = (tagData: TagData, newText: string) => {
    if (!newText.trim()) return
    setVendors((prev) =>
      prev.map((v) => {
        if (v.id !== tagData.vendorId) return v
        const next = [...v.tags]
        next[tagData.index] = newText.trim()
        return { ...v, tags: next }
      })
    )
    setSelectedTag(null)
  }

  const handleDeleteTag = (tagData: TagData) => {
    setVendors((prev) =>
      prev.map((v) => {
        if (v.id !== tagData.vendorId) return v
        const next = [...v.tags]
        next.splice(tagData.index, 1)
        return { ...v, tags: next }
      })
    )
    setSelectedTag(null)
  }

  const scoreBadgeClass = (score: number) => {
    if (score > 80) return 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20 dark:text-emerald-400'
    if (score > 50) return 'bg-amber-500/10 text-amber-600 border-amber-500/20 dark:text-amber-400'
    return 'bg-destructive/10 text-destructive border-destructive/20'
  }

  const tierSelectClass = (tier: RiskTier) => {
    switch (tier) {
      case 'Low':
        return 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
      case 'Medium':
        return 'bg-amber-500/10 text-amber-600 border-amber-500/20'
      case 'High':
        return 'bg-destructive/10 text-destructive border-destructive/20'
      case 'Critical':
        return 'bg-destructive/20 text-destructive border-destructive/30'
      default:
        return ''
    }
  }

  return (
    <div className="flex min-h-screen w-full min-w-0">
      <NavSidebar />
      <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)] transition-[margin] duration-200 ease-out">
        <TopHeader />
        <main className="flex flex-col min-w-0 w-full overflow-x-hidden px-3 py-3 pl-10 pr-3 sm:px-4 sm:pl-5 sm:pr-4 sm:py-4 md:px-4 md:py-5 lg:px-5 lg:py-6 xl:px-6 xl:py-7 2xl:px-8 2xl:py-8">
          <div className="mx-auto w-full max-w-full min-w-0 lg:max-w-[1400px] xl:max-w-[1600px] 2xl:max-w-[1800px]">
            {/* Header: title + monitoring credits + Add Vendor */}
            <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                  Vendor Risk
                </h1>
                <div className="mt-3 flex items-center gap-4 rounded-full border border-border bg-card/50 px-5 py-2.5 shadow-sm">
                  <div className="h-2 w-20 overflow-hidden rounded bg-muted">
                    <div className="h-full w-[40%] rounded bg-primary" />
                  </div>
                  <span className="text-sm font-semibold text-foreground">4 / 10 Vendors</span>
                </div>
              </div>
              <Button onClick={() => setAddVendorOpen(true)} className="shrink-0">
                <Plus className="mr-2 h-[18px] w-[18px]" />
                Add Vendor
              </Button>
            </header>

            {/* KPI row: Gauge + 3 sparkline cards */}
            <div className="mb-8 grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
              <div className="flex items-center gap-6 rounded-2xl border border-border bg-card p-6 transition-colors hover:border-primary/30 hover:shadow-md">
                <div className="h-[140px] w-[140px] shrink-0">
                  <ComplianceSecurityGauge score={KPI.avgScore} />
                </div>
                <div className="min-w-0">
                  <p className="text-base font-medium text-muted-foreground">Overall Security Score</p>
                  <span className="mt-1 inline-block rounded bg-emerald-500/10 px-2.5 py-1 text-sm font-medium text-emerald-600 dark:text-emerald-400">
                    +2.4% vs last week
                  </span>
                </div>
              </div>
              <ComplianceKpiSparklineCard
                value={KPI.highRisk}
                label="High-Risk Vendors"
                icon={<AlertTriangle className="h-6 w-6" />}
                sparklineData={[{ v: 2 }, { v: 5 }, { v: 3 }, { v: 4 }, { v: 6 }, { v: 3 }]}
                accentClass="bg-destructive/10 text-destructive"
                strokeColor="#ef4444"
                valueClass="text-destructive"
              />
              <ComplianceKpiSparklineCard
                value={KPI.criticalFindings}
                label="Critical Findings"
                icon={<Activity className="h-6 w-6" />}
                sparklineData={[{ v: 10 }, { v: 12 }, { v: 15 }, { v: 11 }, { v: 12 }, { v: 13 }]}
                accentClass="bg-amber-500/10 text-amber-600 dark:text-amber-400"
                strokeColor="#f59e0b"
              />
              <ComplianceKpiSparklineCard
                value={KPI.totalVendors}
                label="Total Vendors"
                icon={<Users className="h-6 w-6" />}
                sparklineData={[{ v: 40 }, { v: 41 }, { v: 41 }, { v: 42 }, { v: 42 }, { v: 42 }]}
                accentClass="bg-primary/10 text-primary"
                strokeColor="#6366f1"
              />
            </div>

            {/* Main charts: Heatmap | Category + Tier */}
            <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="overflow-hidden rounded-2xl border border-border bg-card p-6 lg:col-span-2">
                <h3 className="mb-4 text-lg font-semibold text-foreground">Vendor Risk Heatmap</h3>
                <ComplianceVendorRiskHeatmap data={heatmapData} onVendorSelect={(id) => router.push(`/cubesight/vendor-risk/${id}`)} />
              </div>
              <div className="flex flex-col gap-6">
                <div className="rounded-2xl border border-border bg-card p-6">
                  <h3 className="mb-6 text-lg font-semibold text-foreground">Risk Category Breakdown</h3>
                  <ComplianceRiskCategoryChart />
                </div>
                <div className="rounded-2xl border border-border bg-card p-6">
                  <h3 className="mb-6 text-lg font-semibold text-foreground">Risk Tier Breakdown</h3>
                  <ComplianceRiskTierPie />
                </div>
              </div>
            </div>

            {/* Exposure Intelligence */}
            <h3 className="mb-4 text-lg font-semibold text-foreground">Exposure Intelligence</h3>
            <div className="mb-8">
              <ComplianceExposureCards />
            </div>

            {/* Vendor table */}
            <div className="rounded-2xl border border-border bg-card p-6">
              <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <h3 className="text-lg font-semibold text-foreground">All Vendors</h3>
                <Input
                  type="text"
                  placeholder="Search vendors..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="max-w-[300px]"
                />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="pb-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Vendor Name</th>
                      <th className="pb-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Industry</th>
                      <th className="pb-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Score</th>
                      <th className="pb-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Risk Tier</th>
                      <th className="pb-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Tags</th>
                      <th className="pb-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Last Scan</th>
                      <th className="pb-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredVendors.map((v) => (
                      <tr key={v.id} className="border-b border-border/50 transition-colors hover:bg-muted/20">
                        <td className="py-4 text-sm font-medium text-foreground">{v.name}</td>
                        <td className="py-4 text-sm text-muted-foreground">{v.industry}</td>
                        <td className="py-4">
                          <span
                            className={`inline-block min-w-10 rounded-md border px-3 py-1.5 text-center text-sm font-semibold ${scoreBadgeClass(v.score)}`}
                          >
                            {v.score}
                          </span>
                        </td>
                        <td className="py-4">
                          <Select value={v.tier} onValueChange={(val) => handleTierChange(v.id, val as RiskTier)}>
                            <SelectTrigger className={`w-[120px] border ${tierSelectClass(v.tier)}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Low">Low</SelectItem>
                              <SelectItem value="Medium">Medium</SelectItem>
                              <SelectItem value="High">High</SelectItem>
                              <SelectItem value="Critical">Critical</SelectItem>
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="py-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {v.tags.map((t, idx) => (
                              <span
                                key={idx}
                                className="cursor-pointer rounded-full border border-border bg-muted/50 px-2 py-0.5 text-xs transition-colors hover:bg-muted"
                                onClick={() => setSelectedTag({ vendorId: v.id, index: idx, text: t })}
                              >
                                {t}
                              </span>
                            ))}
                            <button
                              type="button"
                              className="flex h-5 w-5 items-center justify-center rounded-full border border-border bg-muted/50 text-foreground transition-colors hover:bg-muted"
                              onClick={() => setTagModalVendorId(v.id)}
                              title="Add Tag"
                            >
                              <Plus className="h-2.5 w-2.5" />
                            </button>
                          </div>
                        </td>
                        <td className="py-4 text-sm text-muted-foreground">{v.date}</td>
                        <td className="py-4">
                          <Button asChild variant="secondary" size="sm">
                            <Link href={`/cubesight/vendor-risk/${v.id}`}>View</Link>
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <ComplianceAddVendorModal open={addVendorOpen} onOpenChange={setAddVendorOpen} />
            <ComplianceTagEditModal
              open={tagModalVendorId != null}
              onOpenChange={(open) => !open && setTagModalVendorId(null)}
              vendorName={vendors.find((x) => x.id === tagModalVendorId)?.name}
              onSave={handleSaveTags}
            />
            <ComplianceTagActionModal
              open={selectedTag != null}
              onOpenChange={(open) => !open && setSelectedTag(null)}
              tagData={selectedTag}
              onUpdate={handleUpdateTag}
              onDelete={handleDeleteTag}
            />
          </div>
        </main>
      </div>
    </div>
  )
}
