"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { Plug } from "lucide-react"

const integrations = [
  {
    name: "Email Provider",
    description: "SMTP or SendGrid used for notifications and invites.",
    enabled: true,
    fields: ["Host", "Port", "API Key"],
  },
  {
    name: "WhatsApp Provider",
    description: "Twilio / WhatsApp Business API placeholder.",
    enabled: false,
    fields: ["Account SID", "Auth Token", "Sender Number"],
  },
  {
    name: "Webhooks",
    description: "Outbound event hooks for SOAR and ticketing.",
    enabled: true,
    fields: ["Endpoint URL", "Secret"],
  },
]

const auditLogs = [
  {
    id: "AUD-019",
    action: "WhatsApp Provider disabled",
    user: "Admin",
    time: "2025-09-21 18:45",
  },
  {
    id: "AUD-018",
    action: "SMTP credentials updated",
    user: "Sana K.",
    time: "2025-09-21 10:03",
  },
]

export default function GlobalIntegrationsPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Plug className="h-5 w-5" />
        <h1 className="text-3xl font-bold">System Integrations</h1>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {integrations.map((integration) => (
          <Card key={integration.name} className="border border-border bg-card/70">
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-base">
                {integration.name}
                <Switch defaultChecked={integration.enabled} />
              </CardTitle>
              <p className="text-sm text-muted-foreground">{integration.description}</p>
            </CardHeader>
            <CardContent className="space-y-3">
              {integration.fields.map((field) => (
                <Input key={field} placeholder={field} />
              ))}
              <Textarea placeholder="Optional notes or configuration details" rows={2} />
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm">Test Connection</Button>
                <Badge variant="outline">Applies globally</Badge>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Audit Logs</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border bg-card/60">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Time</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {auditLogs.map((log) => (
                  <TableRow key={log.id} className="text-sm">
                    <TableCell className="font-semibold text-foreground">{log.id}</TableCell>
                    <TableCell>{log.action}</TableCell>
                    <TableCell>{log.user}</TableCell>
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
