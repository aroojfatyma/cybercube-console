import Link from "next/link"
import { ArrowLeft, Save, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

export default async function EditRemediationPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  // Mock data - would fetch from API
  const workflow = {
    id,
    title: "Fix SQL Injection Vulnerabilities",
    description: "Address SQL injection vulnerabilities across all API endpoints",
    status: "In Progress",
    priority: "Urgent",
    assignee: "john",
    dueDate: "2024-06-08",
    estimatedHours: "16",
    plan: "1. Review all database query implementations\n2. Replace string concatenation with parameterized queries\n3. Implement input validation and sanitization\n4. Add comprehensive unit tests\n5. Deploy to staging for testing\n6. Deploy to production",
    notes: "Requires coordination with backend team. Database changes may need approval.",
    linkedIssues: ["ISS-002", "ISS-010", "ISS-015"],
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b border-border bg-card/50">
        <div className="flex items-center justify-between px-8 py-4">
          <div className="flex items-center gap-4">
            <Link href={`/cubesight/remediation/${id}`}>
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h1 className="text-2xl font-semibold text-foreground">Edit Remediation Workflow</h1>
                <Badge className="bg-primary text-primary-foreground">In Progress</Badge>
              </div>
              <p className="text-sm text-muted-foreground">REM-{id.padStart(4, "0")}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" className="text-destructive hover:bg-destructive/10 bg-transparent">
              <Trash2 className="mr-2 h-4 w-4" />
              Delete Workflow
            </Button>
            <Link href={`/cubesight/remediation/${id}`}>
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
              <CardTitle>Workflow Details</CardTitle>
              <CardDescription>Basic information about this remediation workflow</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">Workflow Title *</Label>
                <Input id="title" defaultValue={workflow.title} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea id="description" defaultValue={workflow.description} rows={3} />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="status">Status *</Label>
                  <select
                    id="status"
                    defaultValue={workflow.status}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="Backlog">Backlog</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Review">In Review</option>
                    <option value="Resolved">Resolved</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="priority">Priority *</Label>
                  <select
                    id="priority"
                    defaultValue={workflow.priority}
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
              <CardTitle>Linked Issues</CardTitle>
              <CardDescription>Issues addressed by this workflow</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Current Issues ({workflow.linkedIssues.length})</Label>
                <div className="space-y-2 border border-border rounded-lg p-3">
                  {workflow.linkedIssues.map((issueId) => (
                    <div
                      key={issueId}
                      className="flex items-center justify-between p-2 bg-card/50 rounded border border-border"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{issueId}</span>
                        <span className="px-2 py-0.5 text-xs font-semibold rounded bg-destructive/10 text-destructive">
                          Critical
                        </span>
                      </div>
                      <Button variant="ghost" size="sm">
                        Remove
                      </Button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Add More Issues</Label>
                <div className="space-y-2 max-h-64 overflow-y-auto border border-border rounded-lg p-3">
                  <label className="flex items-center gap-3 p-2 hover:bg-accent rounded cursor-pointer">
                    <input type="checkbox" className="h-4 w-4" />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">XSS in Search Form</span>
                        <span className="px-2 py-0.5 text-xs font-semibold rounded bg-orange-500/10 text-orange-500">
                          High
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">corporate.example.com</p>
                    </div>
                  </label>
                  <label className="flex items-center gap-3 p-2 hover:bg-accent rounded cursor-pointer">
                    <input type="checkbox" className="h-4 w-4" />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">Outdated SSL Certificate</span>
                        <span className="px-2 py-0.5 text-xs font-semibold rounded bg-yellow-500/10 text-yellow-500">
                          Medium
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">shop.example.com</p>
                    </div>
                  </label>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Assignment & Timeline</CardTitle>
              <CardDescription>Who will work on this and when</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="assignee">Assign To *</Label>
                  <select
                    id="assignee"
                    defaultValue={workflow.assignee}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Select team member...</option>
                    <option value="john">John Smith</option>
                    <option value="sarah">Sarah Johnson</option>
                    <option value="mike">Mike Chen</option>
                    <option value="emily">Emily Davis</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="due-date">Due Date</Label>
                  <Input id="due-date" type="date" defaultValue={workflow.dueDate} />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="estimated-hours">Estimated Hours</Label>
                <Input id="estimated-hours" type="number" defaultValue={workflow.estimatedHours} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Remediation Plan</CardTitle>
              <CardDescription>Steps to resolve the issues</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="plan">Action Plan</Label>
                <Textarea id="plan" defaultValue={workflow.plan} rows={8} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Additional Notes</Label>
                <Textarea id="notes" defaultValue={workflow.notes} rows={3} />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
