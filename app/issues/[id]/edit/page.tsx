import Link from "next/link"
import { ArrowLeft, Save, Trash2, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { InternalOnlyGuard } from "@/components/internal-only-guard"

export default async function EditIssuePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  // Mock data - would fetch from API
  const issue = {
    id,
    title: "SQL Injection Vulnerability in User Login",
    description:
      "The user login endpoint is vulnerable to SQL injection attacks. An attacker can bypass authentication by injecting malicious SQL code into the username field.",
    type: "SQL Injection",
    severity: "Critical",
    asset: "2",
    url: "https://api.example.com/auth/login",
    cvssBase: "9.8",
    cvssVector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H",
    cve: "CVE-2024-1234",
    remediation:
      "1. Use parameterized queries or prepared statements\n2. Implement input validation and sanitization\n3. Apply principle of least privilege to database accounts\n4. Deploy web application firewall (WAF)",
    assignee: "john",
    priority: "Urgent",
    status: "Open",
  }

  return (
    <InternalOnlyGuard redirectTo={`/issues/${id}`}>
    <div className="min-h-screen bg-background">
      <div className="border-b border-border bg-card/50">
        <div className="flex items-center justify-between px-8 py-4">
          <div className="flex items-center gap-4">
            <Link href={`/issues/${id}`}>
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h1 className="text-2xl font-semibold text-foreground">Edit Issue</h1>
                <Badge variant="destructive">Critical</Badge>
              </div>
              <p className="text-sm text-muted-foreground">ISS-{id.padStart(4, "0")}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" className="text-destructive hover:bg-destructive/10 bg-transparent">
              <Trash2 className="mr-2 h-4 w-4" />
              Delete Issue
            </Button>
            <Link href={`/issues/${id}`}>
              <Button variant="outline">Cancel</Button>
            </Link>
            <Button className="bg-primary hover:bg-primary/90">
              <Save className="mr-2 h-4 w-4" />
              Save Changes
            </Button>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-4xl p-8">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Issue Details</CardTitle>
              <CardDescription>Describe the security issue or vulnerability</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">Issue Title *</Label>
                <Input id="title" defaultValue={issue.title} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description *</Label>
                <Textarea id="description" defaultValue={issue.description} rows={5} />
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="type">Issue Type *</Label>
                  <select
                    id="type"
                    defaultValue={issue.type}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="SQL Injection">SQL Injection</option>
                    <option value="XSS">Cross-Site Scripting (XSS)</option>
                    <option value="CSRF">Cross-Site Request Forgery</option>
                    <option value="Authentication">Authentication Issue</option>
                    <option value="Authorization">Authorization Issue</option>
                    <option value="Sensitive Data Exposure">Sensitive Data Exposure</option>
                    <option value="Security Misconfiguration">Security Misconfiguration</option>
                    <option value="Vulnerable Components">Vulnerable Components</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="severity">Severity *</Label>
                  <select
                    id="severity"
                    defaultValue={issue.severity}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="status">Status *</Label>
                  <select
                    id="status"
                    defaultValue={issue.status}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="Open">Open</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Resolved">Resolved</option>
                    <option value="False Positive">False Positive</option>
                  </select>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Affected Asset</CardTitle>
              <CardDescription>Link this issue to an asset</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="asset">Select Asset *</Label>
                <select
                  id="asset"
                  defaultValue={issue.asset}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="1">corporate.example.com - Corporate Website</option>
                  <option value="2">api.example.com - API Server</option>
                  <option value="3">admin.example.com - Admin Portal</option>
                  <option value="4">192.168.1.100 - Production Server</option>
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="url">Specific URL/Endpoint</Label>
                <Input id="url" defaultValue={issue.url} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>CVSS Score</CardTitle>
              <CardDescription>Common Vulnerability Scoring System</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="cvss-base">Base Score</Label>
                  <Input id="cvss-base" defaultValue={issue.cvssBase} type="number" step="0.1" min="0" max="10" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cvss-vector">Vector String</Label>
                  <Input id="cvss-vector" defaultValue={issue.cvssVector} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cve">CVE ID</Label>
                  <Input id="cve" defaultValue={issue.cve} />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Remediation</CardTitle>
              <CardDescription>Recommended steps to fix this issue</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="remediation">Remediation Steps</Label>
                <Textarea id="remediation" defaultValue={issue.remediation} rows={6} />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="assignee">Assign To</Label>
                  <select
                    id="assignee"
                    defaultValue={issue.assignee}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Unassigned</option>
                    <option value="john">John Smith</option>
                    <option value="sarah">Sarah Johnson</option>
                    <option value="mike">Mike Chen</option>
                    <option value="emily">Emily Davis</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="priority">Priority</Label>
                  <select
                    id="priority"
                    defaultValue={issue.priority}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="Urgent">Urgent</option>
                    <option value="High">High</option>
                    <option value="Normal">Normal</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Attachments</CardTitle>
              <CardDescription>Screenshots, reports, or other supporting files</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between p-3 border border-border rounded-lg bg-card/50">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded bg-primary/10 flex items-center justify-center">
                      <span className="text-xs font-medium text-primary">PDF</span>
                    </div>
                    <div>
                      <p className="text-sm font-medium">vulnerability-report.pdf</p>
                      <p className="text-xs text-muted-foreground">2.4 MB</p>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm">
                    Remove
                  </Button>
                </div>
              </div>

              <div className="border-2 border-dashed border-border rounded-lg p-8 text-center hover:border-primary/50 transition-colors cursor-pointer">
                <Upload className="h-8 w-8 mx-auto mb-3 text-muted-foreground" />
                <p className="text-sm font-medium text-foreground mb-1">Click to upload or drag and drop</p>
                <p className="text-xs text-muted-foreground">PNG, JPG, PDF up to 10MB</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
    </InternalOnlyGuard>
  )
}
