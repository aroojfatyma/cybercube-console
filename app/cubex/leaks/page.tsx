"use client"

import { useEffect, useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useToast } from "@/components/ui/use-toast"
import { CubeXLeaksTabs } from "@/components/cubex-leaks-tabs"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { cn } from "@/lib/utils"
import { Copy, Eye, EyeOff, ShieldAlert, User, Users, X } from "lucide-react"

const infostealerRecords = [
  {
    id: "LOG-771",
    url: "https://brand-support-login.io",
    username: "jane.doe",
    email: "jane.doe@apexfintech.com",
    password: "BlueSky!2025",
    status: "Investigating",
    date: "2025-09-18",
    type: "Employees",
    leakId: "LEAK-4510",
    orgId: "org-cybercube",
    orgName: "CyberCube",
  },
  {
    id: "LOG-774",
    url: "https://partners.apexfintech.com/login",
    username: "vendor.ops",
    email: "vendor.ops@partner.com",
    password: "Partner#5531",
    status: "New",
    date: "2025-09-17",
    type: "Third Party",
    leakId: "LEAK-4512",
    orgId: "org-nimbus",
    orgName: "Nimbus Retail",
  },
  {
    id: "LOG-776",
    url: "https://account.apexfintech.com",
    username: "customer_781",
    email: "customer_781@email.com",
    password: "Customer*781",
    status: "Investigating",
    date: "2025-09-16",
    type: "Customers",
    leakId: "LEAK-4513",
    orgId: "org-cybercube",
    orgName: "CyberCube",
  },
  {
    id: "LOG-781",
    url: "https://mail.apexfintech.com",
    username: "anisa.k",
    email: "anisa.k@apexfintech.com",
    password: "Vault!992",
    status: "Resolved",
    date: "2025-09-15",
    type: "Employees",
    leakId: "LEAK-4518",
    orgId: "org-cybercube",
    orgName: "CyberCube",
  },
  {
    id: "LOG-789",
    url: "https://crm.partner-suite.io",
    username: "partner_admin",
    email: "partner_admin@partner.com",
    password: "Suite#900",
    status: "Monitoring",
    date: "2025-09-14",
    type: "Third Party",
    leakId: "LEAK-4520",
    orgId: "org-nimbus",
    orgName: "Nimbus Retail",
  },
  {
    id: "LOG-794",
    url: "https://portal.apexfintech.com",
    username: "customer_924",
    email: "customer_924@email.com",
    password: "Safe*924",
    status: "New",
    date: "2025-09-13",
    type: "Customers",
    leakId: "LEAK-4521",
    orgId: "org-cybercube",
    orgName: "CyberCube",
  },
]

const statusOptions = ["All Status", "New", "Investigating", "Monitoring", "Resolved"]
const categoryOptions = ["Employees", "Third Party", "Customers"]

export default function LeaksPage() {
  const { toast } = useToast()
  const { selectedOrganizations } = useThreatHubUI()
  const [records, setRecords] = useState(infostealerRecords)
  const [selectedCategory, setSelectedCategory] = useState("Employees")
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("All Status")
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({})
  const [drawerPasswordVisible, setDrawerPasswordVisible] = useState(false)
  const [page, setPage] = useState(1)

  useEffect(() => {
    setPage(1)
  }, [searchQuery, selectedCategory, selectedOrganizations, statusFilter])

  const dateRange = useMemo(() => {
    const dates = records.map((record) => new Date(record.date))
    const latest = new Date(Math.max(...dates.map((date) => date.getTime())))
    const start = new Date(latest)
    start.setDate(latest.getDate() - 30)
    const format = (date: Date) => date.toISOString().slice(0, 10)
    return { from: format(start), to: format(latest) }
  }, [records])

  const baseFilteredRecords = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase()
    return records.filter((record) => {
      const matchesOrg =
        selectedOrganizations.length === 0 || selectedOrganizations.includes(record.orgId)
      const matchesStatus = statusFilter === "All Status" || record.status === statusFilter
      const matchesSearch =
        !normalized ||
        record.id.toLowerCase().includes(normalized) ||
        record.url.toLowerCase().includes(normalized) ||
        record.username.toLowerCase().includes(normalized) ||
        record.email.toLowerCase().includes(normalized)
      const recordDate = new Date(record.date)
      const matchesDate =
        recordDate >= new Date(dateRange.from) && recordDate <= new Date(dateRange.to)
      return matchesOrg && matchesStatus && matchesSearch && matchesDate
    })
  }, [dateRange.from, dateRange.to, searchQuery, selectedOrganizations, statusFilter])

  const summaryCards = useMemo(() => {
    const byType = (type: string) => baseFilteredRecords.filter((record) => record.type === type)
    return [
      {
        label: "Employees",
        description: "Employee credentials leaked in infostealer logs.",
        icon: User,
        records: byType("Employees"),
      },
      {
        label: "Third Party",
        description: "Vendor or partner systems exposed using corporate email.",
        icon: Users,
        records: byType("Third Party"),
      },
      {
        label: "Customers",
        description: "Customer accounts exposed on your platform.",
        icon: ShieldAlert,
        records: byType("Customers"),
      },
    ]
  }, [baseFilteredRecords])

  const activeRecords = useMemo(() => {
    const filtered = baseFilteredRecords.filter((record) => record.type === selectedCategory)
    return filtered
  }, [baseFilteredRecords, selectedCategory])

  const pageSize = 5
  const totalPages = Math.max(Math.ceil(activeRecords.length / pageSize), 1)
  const pagedRecords = activeRecords.slice((page - 1) * pageSize, page * pageSize)

  useEffect(() => {
    if (!activeRecords.length) {
      setSelectedRecordId(null)
      setIsDrawerOpen(false)
      return
    }
    if (selectedRecordId && !activeRecords.some((record) => record.id === selectedRecordId)) {
      setSelectedRecordId(activeRecords[0].id)
    }
  }, [activeRecords, selectedRecordId])

  const selectedRecord = activeRecords.find((record) => record.id === selectedRecordId) ?? activeRecords[0]

  const openDetails = (recordId: string) => {
    setSelectedRecordId(recordId)
    setIsDrawerOpen(true)
  }

  const handleCopy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      toast({ title: "Copied", description: value })
    } catch {
      toast({ title: "Copy failed", description: "Unable to copy value." })
    }
  }

  const handleStatusChange = (recordId: string, status: string) => {
    toast({ title: "Status updated", description: `Status set to ${status}.` })
    setRecords((prev) =>
      prev.map((record) => (record.id === recordId ? { ...record, status } : record)),
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold text-balance">Infostealer</h1>
            <p className="text-sm text-muted-foreground">
              Investigate credential exposure found in infostealer logs.
            </p>
          </div>
          <Badge variant="secondary">Leaks</Badge>
        </div>
        <CubeXLeaksTabs />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {summaryCards.map((card) => {
          const Icon = card.icon
          const isActive = selectedCategory === card.label
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => {
                setSelectedCategory(card.label)
                setPage(1)
              }}
              className={cn(
                "relative rounded-xl border border-border/70 bg-card/70 p-4 text-left transition hover:border-border/90",
                isActive && "border-primary/60 shadow-sm",
              )}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border/70 bg-muted/10">
                    <Icon className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{card.label}</p>
                    <p className="text-xs text-muted-foreground">{card.description}</p>
                  </div>
                </div>
                <Badge variant="secondary">{card.records.length}</Badge>
              </div>
              <div className="mt-4 text-xs text-muted-foreground">
                {card.records.length} records found
              </div>
            </button>
          )
        })}
      </div>

      <Card className="border border-border/70 bg-card/70">
        <CardHeader className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle>{selectedCategory} Logs</CardTitle>
            <p className="text-sm text-muted-foreground">{activeRecords.length} records found</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search by ID, URL, username..."
              className="h-9 w-full md:w-[240px]"
            />
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {statusOptions.map((status) => (
                  <SelectItem key={status} value={status}>
                    {status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-hidden rounded-lg border border-border/70">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-card">
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>URL</TableHead>
                  <TableHead>Username</TableHead>
                  <TableHead>Password</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagedRecords.map((record) => (
                  <TableRow key={record.id} className="hover:bg-muted/30">
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => handleCopy(record.id)}
                        className="inline-flex items-center gap-2 font-mono text-xs text-foreground hover:text-primary"
                      >
                        {record.id}
                        <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                      </button>
                    </TableCell>
                    <TableCell className="max-w-[200px]">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="block truncate text-sm text-foreground">{record.url}</span>
                        </TooltipTrigger>
                        <TooltipContent side="top">{record.url}</TooltipContent>
                      </Tooltip>
                    </TableCell>
                    <TableCell>{record.username}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs">
                          {revealedPasswords[record.id] ? record.password : "••••••••"}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedPasswords((prev) => ({
                              ...prev,
                              [record.id]: !prev[record.id],
                            }))
                          }
                          className="text-muted-foreground hover:text-foreground"
                        >
                          {revealedPasswords[record.id] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Select
                        value={record.status}
                        onValueChange={(value) => handleStatusChange(record.id, value)}
                      >
                        <SelectTrigger className="h-8 w-[140px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {statusOptions
                            .filter((status) => status !== "All Status")
                            .map((status) => (
                              <SelectItem key={status} value={status}>
                                {status}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>{record.date}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        className="bg-transparent"
                        onClick={() => openDetails(record.id)}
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
          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="bg-transparent"
                  disabled={page === 1}
                  onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="bg-transparent"
                  disabled={page === totalPages}
                  onClick={() => setPage((prev) => Math.min(prev + 1, totalPages))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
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
        {selectedRecord && (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-border p-4">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Infostealer Record</p>
                <p className="mt-2 text-lg font-semibold text-foreground">{selectedRecord.id}</p>
                <p className="text-xs text-muted-foreground">{selectedRecord.date}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setIsDrawerOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              <div className="rounded-xl border border-border/70 bg-muted/10 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Leak ID</p>
                  <button
                    type="button"
                    className="inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground"
                    onClick={() => handleCopy(selectedRecord.leakId)}
                  >
                    Copy
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-2 font-mono text-sm text-foreground">{selectedRecord.leakId}</p>
              </div>

              <div className="space-y-3">
                <p className="text-sm font-semibold text-foreground">Exposed Credentials</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    { label: "URL", value: selectedRecord.url },
                    { label: "Username", value: selectedRecord.username },
                    { label: "Email", value: selectedRecord.email },
                    {
                      label: "Password",
                      value: drawerPasswordVisible ? selectedRecord.password : "••••••••",
                      isPassword: true,
                    },
                  ].map((item) => (
                    <div key={item.label} className="rounded-lg border border-border/70 bg-muted/10 p-3">
                      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{item.label}</p>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground">{item.value}</span>
                        {item.isPassword && (
                          <button
                            type="button"
                            className="text-muted-foreground hover:text-foreground"
                            onClick={() => setDrawerPasswordVisible((prev) => !prev)}
                          >
                            {drawerPasswordVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-sm font-semibold text-foreground">Domain Information</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-border/70 bg-muted/10 p-3">
                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Email Domain</p>
                    <p className="mt-2 text-sm font-semibold text-foreground">
                      {selectedRecord.email.split("@")[1]}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border/70 bg-muted/10 p-3">
                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">URL Domain</p>
                    <p className="mt-2 text-sm font-semibold text-foreground">
                      {(() => {
                        try {
                          return new URL(selectedRecord.url).hostname
                        } catch {
                          return selectedRecord.url
                        }
                      })()}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-semibold text-foreground">Status</p>
                <Select
                  value={selectedRecord.status}
                  onValueChange={(value) => handleStatusChange(selectedRecord.id, value)}
                >
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {statusOptions
                      .filter((status) => status !== "All Status")
                      .map((status) => (
                        <SelectItem key={status} value={status}>
                          {status}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
