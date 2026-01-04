import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Separator } from "@/components/ui/separator"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  ArrowLeft,
  AlertTriangle,
  Calendar,
  User,
  LinkIcon,
  FileText,
  MessageSquare,
  Paperclip,
  Send,
  Download,
  ExternalLink,
  Shield,
  Clock,
  Edit,
} from "lucide-react"
import Link from "next/link"

// Mock data
const issueData = {
  id: "ISS-002",
  asset: "api.company.com",
  assetId: "1",
  severity: "critical",
  riskScore: 92,
  title: "SQL Injection Vulnerability",
  description:
    "A critical SQL injection vulnerability has been detected in the user authentication endpoint. Unvalidated user input is being directly concatenated into SQL queries, allowing potential attackers to manipulate database queries and gain unauthorized access to sensitive data.",
  firstSeen: "2024-06-02",
  lastSeen: "2024-06-05",
  lastVerified: "2024-06-05 10:30:00",
  status: "in-progress",
  assignedTo: "Backend Team",
  assignedUser: "Sarah Johnson",
  dueDate: "2024-06-08",
  priority: "urgent",
  category: "Injection Attack",
  cveId: "CVE-2024-12345",
  cvssScore: 9.8,
  affectedEndpoints: ["/api/auth/login", "/api/auth/register", "/api/user/update"],
  remediation: {
    steps: [
      "Use parameterized queries or prepared statements",
      "Implement input validation and sanitization",
      "Apply the principle of least privilege for database accounts",
      "Enable SQL query logging for monitoring",
      "Deploy a Web Application Firewall (WAF)",
    ],
    estimatedEffort: "4-6 hours",
    complexity: "Medium",
  },
  timeline: [
    {
      date: "2024-06-05 14:30",
      user: "Sarah Johnson",
      action: "Updated status to In Progress",
      type: "status",
    },
    {
      date: "2024-06-04 11:20",
      user: "Mike Chen",
      action: "Added comment: Coordinating with security team",
      type: "comment",
    },
    {
      date: "2024-06-03 09:15",
      user: "System",
      action: "Assigned to Backend Team",
      type: "assignment",
    },
    {
      date: "2024-06-02 16:45",
      user: "Scanner",
      action: "Vulnerability detected during automated scan",
      type: "detection",
    },
  ],
  comments: [
    {
      id: "1",
      user: "Sarah Johnson",
      avatar: "SJ",
      date: "2024-06-05 14:30",
      content: "Started working on the fix. Will implement parameterized queries across all affected endpoints.",
    },
    {
      id: "2",
      user: "Mike Chen",
      avatar: "MC",
      date: "2024-06-04 11:20",
      content:
        "Coordinating with the security team to ensure proper testing. We should also review other endpoints for similar issues.",
    },
    {
      id: "3",
      user: "Alex Rodriguez",
      avatar: "AR",
      date: "2024-06-03 16:00",
      content: "This is critical. Let's prioritize this for the next sprint.",
    },
  ],
  attachments: [
    {
      name: "vulnerability-report.pdf",
      size: "2.4 MB",
      uploadedBy: "Scanner",
      date: "2024-06-02",
    },
    {
      name: "code-review-notes.txt",
      size: "12 KB",
      uploadedBy: "Sarah Johnson",
      date: "2024-06-04",
    },
  ],
  relatedIssues: [
    { id: "ISS-004", title: "Weak TLS Configuration", severity: "high", asset: "api.company.com" },
    { id: "ISS-010", title: "Missing Rate Limiting", severity: "medium", asset: "api.company.com" },
  ],
}

export default async function IssueDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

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

  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="p-4 sm:p-6">
          {/* Back Button */}
          <Link href="/issues">
            <Button variant="ghost" className="mb-4">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Issues
            </Button>
          </Link>

          {/* Header */}
          <div className="mb-4 sm:mb-6 flex flex-col sm:flex-row items-start justify-between gap-4">
            <div className="flex items-start gap-3 sm:gap-4 flex-1 min-w-0">
              <div className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-lg bg-destructive/10 flex-shrink-0">
                <AlertTriangle className="h-5 w-5 sm:h-6 sm:w-6 text-destructive" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs sm:text-sm text-muted-foreground">{issueData.id}</span>
                  {getSeverityBadge(issueData.severity)}
                  {getStatusBadge(issueData.status)}
                </div>
                <h1 className="mt-1 text-xl sm:text-2xl md:text-3xl font-bold text-balance break-words">{issueData.title}</h1>
                <p className="mt-2 text-sm sm:text-base text-muted-foreground">{issueData.description}</p>
              </div>
            </div>
            <div className="flex gap-2 flex-shrink-0">
              <Button variant="outline" size="icon" className="h-9 w-9 sm:h-10 sm:w-10">
                <Download className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="icon" className="h-9 w-9 sm:h-10 sm:w-10">
                <Edit className="h-4 w-4" />
              </Button>
              <Button className="text-xs sm:text-sm">Mark as Resolved</Button>
            </div>
          </div>

          {/* Key Metrics */}
          <div className="mb-6 grid gap-4 md:grid-cols-5">
            <Card>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Risk Score</p>
                  <p className={`text-2xl font-bold ${getRiskColor(issueData.riskScore)}`}>{issueData.riskScore}</p>
                </div>
                <Shield className={`h-8 w-8 ${getRiskColor(issueData.riskScore)}`} />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">CVSS Score</p>
                  <p className="text-2xl font-bold text-destructive">{issueData.cvssScore}</p>
                </div>
                <AlertTriangle className="h-8 w-8 text-destructive" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Priority</p>
                  <p className="text-sm font-semibold capitalize">{issueData.priority}</p>
                </div>
                <Clock className="h-8 w-8 text-orange-500" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Due Date</p>
                  <p className="text-sm font-medium">{issueData.dueDate}</p>
                </div>
                <Calendar className="h-8 w-8 text-primary" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Assigned To</p>
                  <p className="text-sm font-medium">{issueData.assignedUser}</p>
                </div>
                <User className="h-8 w-8 text-muted-foreground" />
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Main Content */}
            <div className="space-y-6 lg:col-span-2">
              <Tabs defaultValue="details" className="space-y-4">
                <TabsList>
                  <TabsTrigger value="details">Details</TabsTrigger>
                  <TabsTrigger value="remediation">Remediation</TabsTrigger>
                  <TabsTrigger value="activity">Activity</TabsTrigger>
                  <TabsTrigger value="related">Related Issues</TabsTrigger>
                </TabsList>

                {/* Details Tab */}
                <TabsContent value="details" className="space-y-4">
                  <Card>
                    <CardHeader>
                      <CardTitle>Issue Information</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Category</span>
                        <Badge variant="outline">{issueData.category}</Badge>
                      </div>
                      <Separator />
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">CVE ID</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm">{issueData.cveId}</span>
                          <ExternalLink className="h-3 w-3 text-muted-foreground" />
                        </div>
                      </div>
                      <Separator />
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Affected Asset</span>
                        <Link href={`/assets/${issueData.assetId}`}>
                          <Button variant="link" className="h-auto p-0">
                            {issueData.asset}
                          </Button>
                        </Link>
                      </div>
                      <Separator />
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">First Seen</span>
                        <span className="font-medium">{issueData.firstSeen}</span>
                      </div>
                      <Separator />
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Last Verified</span>
                        <span className="font-medium">{issueData.lastVerified}</span>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Affected Endpoints</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {issueData.affectedEndpoints.map((endpoint) => (
                          <div
                            key={endpoint}
                            className="flex items-center gap-2 rounded-lg border border-border bg-accent/50 p-3"
                          >
                            <LinkIcon className="h-4 w-4 text-muted-foreground" />
                            <span className="font-mono text-sm">{endpoint}</span>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Remediation Tab */}
                <TabsContent value="remediation" className="space-y-4">
                  <Card>
                    <CardHeader>
                      <CardTitle>Remediation Steps</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="rounded-lg border border-border bg-muted/50 p-4">
                        <div className="mb-4 flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium text-muted-foreground">Estimated Effort</p>
                            <p className="text-lg font-semibold">{issueData.remediation.estimatedEffort}</p>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-muted-foreground">Complexity</p>
                            <Badge variant="outline">{issueData.remediation.complexity}</Badge>
                          </div>
                        </div>
                      </div>
                      <div className="space-y-3">
                        {issueData.remediation.steps.map((step, index) => (
                          <div key={index} className="flex gap-3">
                            <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                              {index + 1}
                            </div>
                            <p className="flex-1 pt-0.5">{step}</p>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Activity Tab */}
                <TabsContent value="activity" className="space-y-4">
                  <Card>
                    <CardHeader>
                      <CardTitle>Timeline</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        {issueData.timeline.map((entry, index) => (
                          <div key={index} className="flex gap-4 border-l-2 border-primary pl-4">
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-medium">{entry.user}</span>
                                <span className="text-xs text-muted-foreground">{entry.date}</span>
                              </div>
                              <p className="mt-1 text-sm text-muted-foreground">{entry.action}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Related Issues Tab */}
                <TabsContent value="related" className="space-y-4">
                  <Card>
                    <CardHeader>
                      <CardTitle>Related Issues</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {issueData.relatedIssues.map((issue) => (
                        <Link key={issue.id} href={`/issues/${issue.id}`}>
                          <div className="flex items-center justify-between rounded-lg border border-border p-4 transition-colors hover:bg-accent">
                            <div>
                              <span className="font-mono text-sm text-muted-foreground">{issue.id}</span>
                              <p className="font-medium">{issue.title}</p>
                              <p className="mt-1 text-sm text-muted-foreground">{issue.asset}</p>
                            </div>
                            {getSeverityBadge(issue.severity)}
                          </div>
                        </Link>
                      ))}
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Quick Actions */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Quick Actions</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Select defaultValue={issueData.status}>
                    <SelectTrigger>
                      <SelectValue placeholder="Change Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="open">Open</SelectItem>
                      <SelectItem value="in-progress">In Progress</SelectItem>
                      <SelectItem value="review">In Review</SelectItem>
                      <SelectItem value="resolved">Resolved</SelectItem>
                      <SelectItem value="ignored">Ignored</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select defaultValue={issueData.assignedUser}>
                    <SelectTrigger>
                      <SelectValue placeholder="Assign To" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Sarah Johnson">Sarah Johnson</SelectItem>
                      <SelectItem value="Mike Chen">Mike Chen</SelectItem>
                      <SelectItem value="Alex Rodriguez">Alex Rodriguez</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button className="w-full bg-transparent" variant="outline">
                    Create Jira Ticket
                  </Button>
                  <Button className="w-full bg-transparent" variant="outline">
                    Export Report
                  </Button>
                </CardContent>
              </Card>

              {/* Comments */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <MessageSquare className="h-4 w-4" />
                    Comments ({issueData.comments.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="max-h-[400px] space-y-4 overflow-y-auto">
                    {issueData.comments.map((comment) => (
                      <div key={comment.id} className="flex gap-3">
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="text-xs">{comment.avatar}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium">{comment.user}</span>
                            <span className="text-xs text-muted-foreground">{comment.date}</span>
                          </div>
                          <p className="mt-1 text-sm">{comment.content}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <Separator />
                  <div className="space-y-2">
                    <Textarea placeholder="Add a comment..." rows={3} />
                    <Button className="w-full">
                      <Send className="mr-2 h-4 w-4" />
                      Post Comment
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Attachments */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Paperclip className="h-4 w-4" />
                    Attachments ({issueData.attachments.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {issueData.attachments.map((attachment, index) => (
                    <div key={index} className="flex items-center justify-between rounded-lg border border-border p-3">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">{attachment.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {attachment.size} • {attachment.uploadedBy}
                          </p>
                        </div>
                      </div>
                      <Button variant="ghost" size="icon">
                        <Download className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                  <Button variant="outline" className="w-full bg-transparent">
                    <Paperclip className="mr-2 h-4 w-4" />
                    Add Attachment
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
