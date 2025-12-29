"use client"

import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
import { useToast } from "@/components/ui/use-toast"

const initialAlerts = [
  { id: "alert-001", name: "High priority ransomware claims", status: "Active" },
  { id: "alert-002", name: "New phishing infrastructure", status: "Active" },
]

export default function NotificationsPage() {
  const { toast } = useToast()
  const [alerts, setAlerts] = useState(initialAlerts)

  const saveAlert = () => {
    const newAlert = { id: `alert-${alerts.length + 1}`, name: "New alert saved", status: "Active" }
    setAlerts((prev) => [newAlert, ...prev])
    toast({ title: "Alert saved", description: "Alert becomes active immediately." })
  }

  return (
    <div className="space-y-6">
      <CubeIntelPageHeader
        title="Notifications"
        description="Manage alert rules for emerging threats and claims."
        actions={
          <Button size="sm" onClick={saveAlert}>
            Save Alert
          </Button>
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
        {alerts.map((alert) => (
          <Card key={alert.id}>
            <CardContent className="flex items-center justify-between pt-6 text-sm">
              <div>
                <p className="font-medium">{alert.name}</p>
                <p className="text-xs text-muted-foreground">{alert.id}</p>
              </div>
              <Badge variant="secondary">{alert.status}</Badge>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
