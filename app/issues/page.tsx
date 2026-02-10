"use client"

import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Filter, MoreVertical, Download, UserPlus, AlertTriangle, Eye, Plus, Edit } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useOrganizations } from "@/hooks/use-organizations"
import { apiClient } from "@/lib/api-client"

type IssueRow = {
  id: string
  title: string
  description?: string
  asset: string
  severity: "critical" | "high" | "medium" | "low"
  riskScore: number
  status: string
  assignedTo: string
  dueDate: string
  organization: string
}

export default function IssuesPage() {
  const { organizations, selectedOrganization } = useOrganizations()
  const scopedOrganizations = selectedOrganization ? [selectedOrganization] : organizations
  const [profileUserType, setProfileUserType] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    apiClient.get<{ userType?: string }>("/auth/profile").then((res) => {
      if (cancelled || res.error) return
      const userType = (res.data as { userType?: string })?.userType ?? null
      setProfileUserType(userType)
    })
    return () => { cancelled = true }
  }, [])

  const isInternalUser = profileUserType !== null && String(profileUserType).toLowerCase() === "internal"
  const isClientUser = profileUserType !== null && String(profileUserType).toLowerCase() === "client"
  const canCreateIssue = isInternalUser
  const canEditIssue = isInternalUser
  const canChangeSeverityStatus = isInternalUser

  const severityScores: Record<string, number> = {
    critical: 95,
    high: 80,
    medium: 60,
    low: 45,
    info: 30,
  }

  const issues: IssueRow[] = useMemo(() => {
    return scopedOrganizations.flatMap((org) => {
      const report = org.lastIssueScanResult
      if (!report) return []
      const scanDate = new Date(report.scanTimestamp ?? report.completedAt)
      return report.issues.map((issue, idx) => {
        const severity = (issue.severity ?? "Medium").toLowerCase()
        return {
          id: issue.id || `${org.id}-issue-${idx}`,
          title: issue.title,
          description: issue.remediation,
          asset: issue.asset ?? "Unknown",
          severity: (["critical", "high", "medium", "low"].includes(severity) ? severity : "medium") as IssueRow["severity"],
          riskScore: severityScores[severity] ?? 50,
          status: "open",
          assignedTo: org.primaryContact || "Security Team",
          dueDate: scanDate.toISOString().split("T")[0],
          organization: org.name,
        }
      })
    })
  }, [scopedOrganizations])

  const [selectedRows, setSelectedRows] = useState<string[]>([])
  const [filterSeverity, setFilterSeverity] = useState("all")
  const [filterStatus, setFilterStatus] = useState("all")

  useEffect(() => {
    setSelectedRows((prev) => {
      const filtered = prev.filter((id) => issues.some((issue) => issue.id === id))
      return filtered.length === prev.length ? prev : filtered
    })
  }, [issues])

  const visibleIssues = useMemo(() => {
    return issues.filter((issue) => {
      const matchesSeverity = filterSeverity === "all" || issue.severity === filterSeverity
      const matchesStatus = filterStatus === "all" || issue.status === filterStatus
      return matchesSeverity && matchesStatus
    })
  }, [issues, filterSeverity, filterStatus])

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case "critical":
        return <Badge variant="destructive">Critical</Badge>
      case "high":
        return <Badge className="bg-orange-500 text-white hover:bg-orange-600">High</Badge>
      case "medium":
        return <Badge className="bg-yellow-500 text-black hover:bg-yellow-600">Medium</Badge>
      case "low":
        return (
          <Badge variant="outline" className="border-chart-3 text-chart-3">
            Low
          </Badge>
        )
      default:
        return <Badge variant="outline">{severity}</Badge>
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "open":
        return <Badge variant="outline">Open</Badge>
      case "in-progress":
        return <Badge className="bg-primary text-primary-foreground">In Progress</Badge>
      case "resolved":
        return (
          <Badge variant="outline" className="border-chart-3 text-chart-3">
            Resolved
          </Badge>
        )
      case "ignored":
        return <Badge variant="secondary">Ignored</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  const getRiskColor = (score: number) => {
    if (score >= 80) return "text-destructive"
    if (score >= 60) return "text-orange-500"
    if (score >= 40) return "text-yellow-500"
    return "text-chart-3"
  }

  const toggleRowSelection = (id: string) => {
    setSelectedRows((prev) => (prev.includes(id) ? prev.filter((rowId) => rowId !== id) : [...prev, id]))
  }

  const toggleAllRows = () => {
    setSelectedRows((prev) => (prev.length === visibleIssues.length ? [] : visibleIssues.map((i) => i.id)))
  }

  // Count by severity
  const criticalCount = issues.filter((i) => i.severity === "critical").length
  const highCount = issues.filter((i) => i.severity === "high").length
  const mediumCount = issues.filter((i) => i.severity === "medium").length
  const lowCount = issues.filter((i) => i.severity === "low").length

  const allIssuesSelected = visibleIssues.length > 0 && selectedRows.length === visibleIssues.length
  const issuesIndeterminate = selectedRows.length > 0 && selectedRows.length < visibleIssues.length
  const issuesHeaderCheckbox = allIssuesSelected ? true : issuesIndeterminate ? "indeterminate" : false

  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="p-4 sm:p-6">
          {/* Page Header */}
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-balance">Issues & Vulnerabilities</h1>
              <p className="mt-1 text-muted-foreground">Track and manage security findings</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline">
                <Download className="mr-2 h-4 w-4" />
                Export
              </Button>
              {canCreateIssue && (
                <Link href="/issues/new">
                  <Button>
                    <Plus className="mr-2 h-4 w-4" />
                    Create Issue
                  </Button>
                </Link>
              )}
            </div>
          </div>

          {/* Severity Summary */}
          <div className="mb-6 grid gap-4 md:grid-cols-4">
            <Card className="border-destructive/50 bg-destructive/5">
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Critical</p>
                  <p className="text-2xl font-bold text-destructive">{criticalCount}</p>
                </div>
                <AlertTriangle className="h-8 w-8 text-destructive" />
              </CardContent>
            </Card>
            <Card className="border-orange-500/50 bg-orange-500/5">
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">High</p>
                  <p className="text-2xl font-bold text-orange-500">{highCount}</p>
                </div>
                <AlertTriangle className="h-8 w-8 text-orange-500" />
              </CardContent>
            </Card>
            <Card className="border-yellow-500/50 bg-yellow-500/5">
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Medium</p>
                  <p className="text-2xl font-bold text-yellow-500">{mediumCount}</p>
                </div>
                <AlertTriangle className="h-8 w-8 text-yellow-500" />
              </CardContent>
            </Card>
            <Card className="border-chart-3/50 bg-chart-3/5">
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Low</p>
                  <p className="text-2xl font-bold text-chart-3">{lowCount}</p>
                </div>
                <AlertTriangle className="h-8 w-8 text-chart-3" />
              </CardContent>
            </Card>
          </div>

          {/* Filters Bar */}
          <Card className="mb-4">
            <CardContent className="flex flex-wrap items-center gap-4 p-4">
              <div className="flex-1">
                <Input placeholder="Search issues..." className="max-w-sm" />
              </div>
              <Select value={filterSeverity} onValueChange={setFilterSeverity}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue placeholder="Severity" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Severity</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="open">Open</SelectItem>
                  <SelectItem value="in-progress">In Progress</SelectItem>
                  <SelectItem value="resolved">Resolved</SelectItem>
                  <SelectItem value="ignored">Ignored</SelectItem>
                </SelectContent>
              </Select>
              <Select defaultValue="all">
                <SelectTrigger className="w-[160px]">
                  <SelectValue placeholder="Asset Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Assets</SelectItem>
                  <SelectItem value="api">APIs</SelectItem>
                  <SelectItem value="webapp">Web Apps</SelectItem>
                  <SelectItem value="domain">Domains</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline" size="icon">
                <Filter className="h-4 w-4" />
              </Button>
            </CardContent>
          </Card>

          {/* Bulk Actions */}
          {selectedRows.length > 0 && (
            <Card className="mb-4 border-primary">
              <CardContent className="flex items-center justify-between p-4">
                <span className="text-sm text-muted-foreground">{selectedRows.length} issues selected</span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm">
                    <UserPlus className="mr-2 h-4 w-4" />
                    Assign
                  </Button>
                  <Button variant="outline" size="sm">
                    Mark as Resolved
                  </Button>
                  <Button variant="outline" size="sm">
                    <Download className="mr-2 h-4 w-4" />
                    Export
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Issues Table */}
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">
                      <Checkbox checked={issuesHeaderCheckbox} onCheckedChange={toggleAllRows} />
                    </TableHead>
                    <TableHead>Issue ID</TableHead>
                    <TableHead>Title</TableHead>
                    <TableHead>Asset</TableHead>
                    <TableHead>Severity</TableHead>
                    <TableHead>Risk Score</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Assigned To</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead className="w-12"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleIssues.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={10} className="py-10 text-center text-sm text-muted-foreground">
                        No issues found. Run an Issue Scan on an organization to populate this view.
                      </TableCell>
                    </TableRow>
                  )}
                  {visibleIssues.map((issue) => (
                    <TableRow key={issue.id} className="cursor-pointer hover:bg-accent/50">
                      <TableCell>
                        <Checkbox
                          checked={selectedRows.includes(issue.id)}
                          onCheckedChange={() => toggleRowSelection(issue.id)}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </TableCell>
                      <TableCell className="font-mono text-sm">{issue.id}</TableCell>
                      <TableCell>
                        <div className="max-w-md">
                          <p className="font-medium text-balance">{issue.title}</p>
                          <p className="mt-1 text-sm text-muted-foreground text-pretty">{issue.description}</p>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-sm">{issue.asset}</TableCell>
                      <TableCell>{getSeverityBadge(issue.severity)}</TableCell>
                      <TableCell>
                        <span className={`font-semibold ${getRiskColor(issue.riskScore)}`}>{issue.riskScore}</span>
                      </TableCell>
                      <TableCell>{getStatusBadge(issue.status)}</TableCell>
                      <TableCell>{issue.assignedTo}</TableCell>
                      <TableCell className="text-sm">{issue.dueDate}</TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" onClick={(e) => e.stopPropagation()}>
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <Link href={`/issues/${issue.id}`}>
                              <DropdownMenuItem>
                                <Eye className="mr-2 h-4 w-4" />
                                View Details
                              </DropdownMenuItem>
                            </Link>
                            {canEditIssue && (
                              <Link href={`/issues/${issue.id}/edit`}>
                                <DropdownMenuItem>
                                  <Edit className="mr-2 h-4 w-4" />
                                  Edit Issue
                                </DropdownMenuItem>
                              </Link>
                            )}
                            {canChangeSeverityStatus && (
                              <>
                                <DropdownMenuItem>Assign Team</DropdownMenuItem>
                                <DropdownMenuItem>Create Ticket</DropdownMenuItem>
                                <DropdownMenuItem>Mark as Resolved</DropdownMenuItem>
                                <DropdownMenuItem className="text-muted-foreground">Mark as Ignored</DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  )
}
