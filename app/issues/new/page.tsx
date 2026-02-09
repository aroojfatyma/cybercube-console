import Link from "next/link"
import { ArrowLeft, Plus, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { InternalOnlyGuard } from "@/components/internal-only-guard"

export default function NewIssuePage() {
  return (
    <InternalOnlyGuard redirectTo="/issues">
    <div className="min-h-screen bg-background">
      <div className="border-b border-border bg-card/50">
        <div className="flex items-center justify-between px-8 py-4">
          <div className="flex items-center gap-4">
            <Link href="/issues">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-semibold text-foreground">Create New Issue</h1>
              <p className="text-sm text-muted-foreground">Manually report a security issue or vulnerability</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/issues">
              <Button variant="outline">Cancel</Button>
            </Link>
            <Button className="bg-primary hover:bg-primary/90">
              <Plus className="mr-2 h-4 w-4" />
              Create Issue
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
                <Input id="title" placeholder="e.g., SQL Injection in Login Form" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description *</Label>
                <Textarea
                  id="description"
                  placeholder="Detailed description of the issue, including how it was discovered..."
                  rows={5}
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="type">Issue Type *</Label>
                  <select
                    id="type"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Select type...</option>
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
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Select severity...</option>
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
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
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">Select asset...</option>
                  <option value="1">corporate.example.com - Corporate Website</option>
                  <option value="2">api.example.com - API Server</option>
                  <option value="3">admin.example.com - Admin Portal</option>
                  <option value="4">192.168.1.100 - Production Server</option>
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="url">Specific URL/Endpoint</Label>
                <Input id="url" placeholder="e.g., https://example.com/login" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>CVSS Score</CardTitle>
              <CardDescription>Common Vulnerability Scoring System (optional)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="cvss-base">Base Score</Label>
                  <Input id="cvss-base" placeholder="e.g., 7.5" type="number" step="0.1" min="0" max="10" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cvss-vector">Vector String</Label>
                  <Input id="cvss-vector" placeholder="e.g., CVSS:3.1/AV:N/AC:L..." />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cve">CVE ID</Label>
                  <Input id="cve" placeholder="e.g., CVE-2024-1234" />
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
                <Textarea
                  id="remediation"
                  placeholder="1. Update vulnerable library to version X.X.X&#10;2. Apply security patch&#10;3. Restart affected services"
                  rows={4}
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="assignee">Assign To</Label>
                  <select
                    id="assignee"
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
            <CardContent>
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
