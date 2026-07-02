"use client"

import { useCallback, useEffect, useState } from "react"
import { format } from "date-fns"
import { useSettingsRbac } from "@/hooks/use-settings-rbac"
import { SettingsAccessGuard } from "@/components/global-settings/settings-access-guard"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { apiClient } from "@/lib/api-client"
import { BadgeCheck, Loader2 } from "lucide-react"

type AuditLogRow = {
  id: number
  action: string
  module?: string
  target?: string | null
  timestamp?: string
  user?: {
    firstname?: string | null
    lastname?: string | null
    username?: string | null
    email?: string | null
  } | null
}

type AuditLogsResponse = {
  data?: AuditLogRow[]
  total?: number
  page?: number
  limit?: number
}

function formatActor(user: AuditLogRow["user"]): string {
  if (!user) return "System"
  const name = [user.firstname, user.lastname].filter(Boolean).join(" ").trim()
  if (name) return name
  if (user.username) return user.username
  if (user.email) return user.email
  return "Unknown user"
}

function formatTimestamp(value?: string): string {
  if (!value) return "—"
  try {
    return format(new Date(value), "yyyy-MM-dd HH:mm")
  } catch {
    return value
  }
}

export default function GlobalAuditPage() {
  const { canSeeAuditLogs, isLoading: settingsRbacLoading } = useSettingsRbac()
  const [logs, setLogs] = useState<AuditLogRow[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadAuditLogs = useCallback(async () => {
    if (!canSeeAuditLogs) return

    setIsLoading(true)
    setError(null)
    try {
      const response = await apiClient.get<AuditLogsResponse>("/audit-logs?page=1&limit=50", undefined, true)
      if (response.error) {
        throw new Error(response.error)
      }
      const payload = response.data ?? null
      const rows = Array.isArray(payload)
        ? payload
        : payload && Array.isArray(payload.data)
          ? payload.data
          : []
      setLogs(rows)
    } catch (err) {
      setLogs([])
      setError(err instanceof Error ? err.message : "Failed to load audit logs")
    } finally {
      setIsLoading(false)
    }
  }, [canSeeAuditLogs])

  useEffect(() => {
    if (!settingsRbacLoading && canSeeAuditLogs) {
      void loadAuditLogs()
    }
  }, [canSeeAuditLogs, loadAuditLogs, settingsRbacLoading])

  return (
    <SettingsAccessGuard allowed={canSeeAuditLogs} isLoading={settingsRbacLoading}>
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          <BadgeCheck className="h-5 w-5" />
          <h1 className="text-3xl font-bold">Audit Logs</h1>
          <Badge variant="secondary">Platform activity</Badge>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Change History</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading audit logs...
              </div>
            ) : error ? (
              <p className="py-8 text-center text-sm text-destructive">{error}</p>
            ) : logs.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No audit logs found.</p>
            ) : (
              <div className="rounded-lg border border-border bg-card/60">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>ID</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Module</TableHead>
                      <TableHead>Actor</TableHead>
                      <TableHead>Target</TableHead>
                      <TableHead>Time</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {logs.map((log) => (
                      <TableRow key={log.id} className="text-sm">
                        <TableCell className="font-semibold text-foreground">{log.id}</TableCell>
                        <TableCell>{log.action}</TableCell>
                        <TableCell className="text-muted-foreground">{log.module ?? "—"}</TableCell>
                        <TableCell>{formatActor(log.user)}</TableCell>
                        <TableCell className="text-muted-foreground">{log.target ?? "—"}</TableCell>
                        <TableCell className="text-muted-foreground">{formatTimestamp(log.timestamp)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </SettingsAccessGuard>
  )
}
