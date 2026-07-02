"use client"

import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { ArrowLeft, Save, Trash2 } from "lucide-react"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { CubeSightEditIssueGuard } from "@/components/cubesight/cubesight-permission-guard"
import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { fetchWithAuth } from "@/lib/utils"
import { toast } from "sonner"
import type { Scan } from "../../types"

function getSeverityBadge(severity: string | undefined) {
  if (!severity) return <Badge variant="outline">—</Badge>
  const s = severity.toLowerCase()
  if (s === "critical") return <Badge variant="destructive">Critical</Badge>
  if (s === "high") return <Badge className="bg-orange-500 text-white hover:bg-orange-600">High</Badge>
  if (s === "medium") return <Badge className="bg-yellow-500 text-black hover:bg-yellow-600">Medium</Badge>
  if (s === "low") return <Badge variant="outline" className="border-chart-3 text-chart-3">Low</Badge>
  if (s === "info") return <Badge variant="secondary">Info</Badge>
  return <Badge variant="outline">{severity}</Badge>
}

function EditIssueForm({ id }: { id: string }) {
  const router = useRouter()
  const [scan, setScan] = useState<Scan | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    fetch(`/api/scans/${id}`)
      .then((res) => res.json().catch(() => ({})))
      .then((data) => {
        if (data?.id != null) setScan(data as Scan)
        else setError(data?.error ?? "Scan not found")
      })
      .catch((err) => setError(err?.message ?? "Failed to load scan"))
      .finally(() => setLoading(false))
  }, [id])

  const handleDelete = async () => {
    if (!confirm("Delete this finding? This cannot be undone.")) return
    setDeleting(true)
    try {
      const res = await fetchWithAuth("/api/scans", {
        method: "DELETE",
        headers: { Accept: "application/json" },
        body: JSON.stringify({ ids: [Number(id)] }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data?.error ?? data?.message ?? "Delete failed")
        return
      }
      toast.success("Finding deleted.")
      router.push("/cubesight/findings")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed")
    } finally {
      setDeleting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen w-full min-w-0">
        <NavSidebar />
        <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)]">
          <TopHeader />
          <main className="p-4 sm:p-6">
            <p className="text-muted-foreground">Loading scan…</p>
          </main>
        </div>
      </div>
    )
  }

  if (error || !scan) {
    return (
      <div className="flex min-h-screen w-full min-w-0">
        <NavSidebar />
        <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)]">
          <TopHeader />
          <main className="p-4 sm:p-6">
            <Link href="/cubesight/findings">
              <Button variant="ghost" className="mb-4">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Findings
              </Button>
            </Link>
            <p className="text-destructive">{error ?? "Scan not found."}</p>
          </main>
        </div>
      </div>
    )
  }

  const taxonomy = scan.issues_taxonomy
  const severity = taxonomy?.severity ?? (scan.findings?.[0] as { info?: { severity?: string } } | undefined)?.info?.severity
  const descriptionFromFindings = (scan.findings?.[0] as { info?: { description?: string } } | undefined)?.info?.description ?? ""

  return (
    <div className="flex min-h-screen w-full min-w-0">
      <NavSidebar />
      <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)] transition-[margin] duration-200 ease-out">
        <TopHeader />
        <main className="p-4 sm:p-6">
          <div className="border-b border-border bg-card/50 -mx-4 sm:-mx-6 px-4 sm:px-6 py-4 mb-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <Link href={`/issues/${id}`}>
                  <Button variant="ghost" size="icon">
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                </Link>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h1 className="text-2xl font-semibold text-foreground">View / Edit Finding</h1>
                    {getSeverityBadge(severity)}
                  </div>
                  <p className="text-sm text-muted-foreground">Scan ID {scan.id}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="text-destructive hover:bg-destructive/10 bg-transparent"
                  onClick={handleDelete}
                  disabled={deleting}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  {deleting ? "Deleting…" : "Delete Finding"}
                </Button>
                <Link href={`/issues/${id}`}>
                  <Button variant="outline">Cancel</Button>
                </Link>
                <Button variant="secondary" disabled title="The API does not support updating scans. Delete and create a new finding to change details.">
                  <Save className="mr-2 h-4 w-4" />
                  Save (not supported)
                </Button>
              </div>
            </div>
          </div>

          <div className="max-w-4xl space-y-6">
            <Alert variant="default" className="border-amber-500/50 bg-amber-500/10">
              <AlertDescription>
                The scans API does not support updating findings (no PATCH endpoint). This form shows the current data from GET /scans/:id. To change details, delete this finding and create a new one from the Create Finding page.
              </AlertDescription>
            </Alert>

            <Card>
              <CardHeader>
                <CardTitle>Scan details (API shape)</CardTitle>
                <CardDescription>Fields from GET /scans/:id — read-only</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Organization ID</Label>
                    <Input value={scan.orgId ?? ""} readOnly className="bg-muted" />
                  </div>
                  <div className="space-y-2">
                    <Label>Asset type</Label>
                    <Input value={scan.asset_type ?? ""} readOnly className="bg-muted" />
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Asset value</Label>
                    <Input value={scan.asset_value ?? ""} readOnly className="bg-muted" />
                  </div>
                  <div className="space-y-2">
                    <Label>Asset ID</Label>
                    <Input value={scan.asset_id ?? ""} readOnly className="bg-muted" />
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Issue key</Label>
                    <Input value={scan.issue_key ?? ""} readOnly className="bg-muted" />
                  </div>
                  <div className="space-y-2">
                    <Label>Status</Label>
                    <Input value={scan.status ?? ""} readOnly className="bg-muted" />
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Finding score</Label>
                    <Input value={scan.finding_score ?? ""} readOnly className="bg-muted" />
                  </div>
                  <div className="space-y-2">
                    <Label>Template</Label>
                    <Input value={scan.template ?? ""} readOnly className="bg-muted" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Issue name (from taxonomy)</Label>
                  <Input value={taxonomy?.issue_name ?? ""} readOnly className="bg-muted" />
                </div>
                <div className="space-y-2">
                  <Label>Description (from findings)</Label>
                  <Textarea value={descriptionFromFindings} readOnly className="bg-muted min-h-[100px]" rows={4} />
                </div>
                {scan.error && (
                  <div className="space-y-2">
                    <Label>Error</Label>
                    <Input value={scan.error} readOnly className="bg-muted text-destructive" />
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    </div>
  )
}

export default function EditIssuePage() {
  const params = useParams()
  const id = params?.id as string

  return (
    <CubeSightEditIssueGuard redirectTo={id ? `/cubesight/findings/${id}` : "/cubesight/findings"}>
      <EditIssueForm id={id} />
    </CubeSightEditIssueGuard>
  )
}
