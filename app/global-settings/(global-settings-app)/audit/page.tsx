"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { usePermissions } from "@/hooks/use-permissions"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { BadgeCheck } from "lucide-react"

const auditLogs = [
  {
    id: "AUD-1204",
    action: "Organization policy updated",
    actor: "Sana K.",
    scope: "Northwind Holdings",
    time: "2025-09-24 09:12",
  },
  {
    id: "AUD-1201",
    action: "Subscription tier changed to Analyst",
    actor: "System",
    scope: "Blue Harbor Group",
    time: "2025-09-23 17:10",
  },
  {
    id: "AUD-1198",
    action: "TOTP enabled",
    actor: "Admin",
    scope: "Global",
    time: "2025-09-22 10:05",
  },
]

export default function GlobalAuditPage() {
  const router = useRouter()
  const { canSeeAuditLogs } = usePermissions()

  useEffect(() => {
    if (!canSeeAuditLogs) {
      router.replace("/global-settings")
    }
  }, [canSeeAuditLogs, router])

  if (!canSeeAuditLogs) {
    return null
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <BadgeCheck className="h-5 w-5" />
        <h1 className="text-3xl font-bold">Audit Logs</h1>
        <Badge variant="secondary">Critical changes only</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Change History</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border bg-card/60">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Scope</TableHead>
                  <TableHead>Time</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {auditLogs.map((log) => (
                  <TableRow key={log.id} className="text-sm">
                    <TableCell className="font-semibold text-foreground">{log.id}</TableCell>
                    <TableCell>{log.action}</TableCell>
                    <TableCell>{log.actor}</TableCell>
                    <TableCell>{log.scope}</TableCell>
                    <TableCell className="text-muted-foreground">{log.time}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
