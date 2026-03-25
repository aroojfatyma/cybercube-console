"use client"

import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { MoreVertical, MessageSquare, Paperclip, Calendar, User, Plus, Edit } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import Link from "next/link"

const kanbanData = {
  backlog: [
    {
      id: "ISS-008",
      title: "Directory Listing Enabled",
      asset: "staging.company.com",
      severity: "low",
      assignee: "Unassigned",
      dueDate: "Jul 10",
      comments: 0,
      attachments: 0,
    },
    {
      id: "ISS-007",
      title: "Missing HSTS Header",
      asset: "app.company.com",
      severity: "medium",
      assignee: "Frontend Team",
      dueDate: "Jun 30",
      comments: 2,
      attachments: 0,
    },
  ],
  inProgress: [
    {
      id: "ISS-002",
      title: "SQL Injection Vulnerability",
      asset: "api.company.com",
      severity: "critical",
      assignee: "Backend Team",
      dueDate: "Jun 8",
      comments: 5,
      attachments: 2,
    },
    {
      id: "ISS-006",
      title: "Exposed Server Version Information",
      asset: "cdn.company.com",
      severity: "medium",
      assignee: "DevOps Team",
      dueDate: "Jun 25",
      comments: 1,
      attachments: 0,
    },
  ],
  review: [
    {
      id: "ISS-004",
      title: "Weak TLS Configuration",
      asset: "api.company.com",
      severity: "high",
      assignee: "DevOps Team",
      dueDate: "Jun 15",
      comments: 3,
      attachments: 1,
    },
  ],
  resolved: [
    {
      id: "ISS-009",
      title: "Unencrypted Cookies",
      asset: "app.company.com",
      severity: "medium",
      assignee: "Frontend Team",
      dueDate: "Jun 1",
      comments: 4,
      attachments: 0,
    },
  ],
}

function KanbanCard({
  issue,
}: {
  issue: {
    id: string
    title: string
    asset: string
    severity: string
    assignee: string
    dueDate: string
    comments: number
    attachments: number
  }
}) {
  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "critical":
        return "border-l-destructive"
      case "high":
        return "border-l-orange-500"
      case "medium":
        return "border-l-yellow-500"
      case "low":
        return "border-l-chart-3"
      default:
        return "border-l-muted"
    }
  }

  return (
    <Card className={`border-l-4 ${getSeverityColor(issue.severity)} cursor-grab active:cursor-grabbing`}>
      <CardContent className="p-4">
        <div className="mb-3 flex items-start justify-between">
          <span className="text-xs font-medium text-muted-foreground">{issue.id}</span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-6 w-6">
                <MoreVertical className="h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <Link href={`/cubesight/remediation/${issue.id}`}>
                <DropdownMenuItem>View Details</DropdownMenuItem>
              </Link>
              <Link href={`/cubesight/remediation/${issue.id}/edit`}>
                <DropdownMenuItem>
                  <Edit className="mr-2 h-4 w-4" />
                  Edit
                </DropdownMenuItem>
              </Link>
              <DropdownMenuItem>Move to...</DropdownMenuItem>
              <DropdownMenuItem>Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <h3 className="mb-2 font-medium leading-tight text-balance">{issue.title}</h3>
        <p className="mb-3 text-xs text-muted-foreground">{issue.asset}</p>

        <div className="mb-3 flex items-center gap-2">
          <Badge
            variant={issue.severity === "critical" ? "destructive" : "outline"}
            className={`text-xs ${
              issue.severity === "high"
                ? "border-orange-500 text-orange-500"
                : issue.severity === "medium"
                  ? "border-yellow-500 text-yellow-500"
                  : issue.severity === "low"
                    ? "border-chart-3 text-chart-3"
                    : ""
            }`}
          >
            {issue.severity}
          </Badge>
        </div>

        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-3">
            {issue.comments > 0 && (
              <div className="flex items-center gap-1">
                <MessageSquare className="h-3 w-3" />
                <span>{issue.comments}</span>
              </div>
            )}
            {issue.attachments > 0 && (
              <div className="flex items-center gap-1">
                <Paperclip className="h-3 w-3" />
                <span>{issue.attachments}</span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-1">
            <Calendar className="h-3 w-3" />
            <span>{issue.dueDate}</span>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2 border-t border-border pt-3">
          <Avatar className="h-6 w-6">
            <AvatarFallback className="text-xs">
              {issue.assignee
                .split(" ")
                .map((n) => n[0])
                .join("")
                .toUpperCase()
                .slice(0, 2)}
            </AvatarFallback>
          </Avatar>
          <span className="text-xs text-muted-foreground">{issue.assignee}</span>
        </div>
      </CardContent>
    </Card>
  )
}

export default function RemediationPage() {
  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="p-4 sm:p-6">
          {/* Page Header */}
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-balance">Remediation Workflow</h1>
              <p className="mt-1 text-muted-foreground">Track issue remediation progress</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline">
                <User className="mr-2 h-4 w-4" />
                Assign Team
              </Button>
              <Link href="/cubesight/remediation/new">
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  Create Workflow
                </Button>
              </Link>
            </div>
          </div>

          {/* Kanban Board */}
          <div className="grid gap-4 lg:grid-cols-4">
            {/* Backlog Column */}
            <div className="flex flex-col">
              <Card className="mb-4">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center justify-between text-base">
                    <span>Backlog</span>
                    <Badge variant="secondary">{kanbanData.backlog.length}</Badge>
                  </CardTitle>
                </CardHeader>
              </Card>
              <div className="space-y-3">
                {kanbanData.backlog.map((issue) => (
                  <KanbanCard key={issue.id} issue={issue} />
                ))}
                <Button variant="outline" className="w-full bg-transparent">
                  + Add Issue
                </Button>
              </div>
            </div>

            {/* In Progress Column */}
            <div className="flex flex-col">
              <Card className="mb-4">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center justify-between text-base">
                    <span>In Progress</span>
                    <Badge className="bg-primary text-primary-foreground">{kanbanData.inProgress.length}</Badge>
                  </CardTitle>
                </CardHeader>
              </Card>
              <div className="space-y-3">
                {kanbanData.inProgress.map((issue) => (
                  <KanbanCard key={issue.id} issue={issue} />
                ))}
                <Button variant="outline" className="w-full bg-transparent">
                  + Add Issue
                </Button>
              </div>
            </div>

            {/* Review Column */}
            <div className="flex flex-col">
              <Card className="mb-4">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center justify-between text-base">
                    <span>Review</span>
                    <Badge variant="outline" className="border-yellow-500 text-yellow-500">
                      {kanbanData.review.length}
                    </Badge>
                  </CardTitle>
                </CardHeader>
              </Card>
              <div className="space-y-3">
                {kanbanData.review.map((issue) => (
                  <KanbanCard key={issue.id} issue={issue} />
                ))}
                <Button variant="outline" className="w-full bg-transparent">
                  + Add Issue
                </Button>
              </div>
            </div>

            {/* Resolved Column */}
            <div className="flex flex-col">
              <Card className="mb-4">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center justify-between text-base">
                    <span>Resolved</span>
                    <Badge variant="outline" className="border-chart-3 text-chart-3">
                      {kanbanData.resolved.length}
                    </Badge>
                  </CardTitle>
                </CardHeader>
              </Card>
              <div className="space-y-3">
                {kanbanData.resolved.map((issue) => (
                  <KanbanCard key={issue.id} issue={issue} />
                ))}
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
