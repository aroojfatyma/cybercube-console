"use client"

import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Plug, CheckCircle2, XCircle } from "lucide-react"

const integrations = [
  {
    name: "Jira",
    description: "Sync issues to Jira for project management",
    status: "connected",
    icon: "🎫",
    category: "Ticketing",
  },
  {
    name: "Slack",
    description: "Real-time alerts in Slack channels",
    status: "connected",
    icon: "💬",
    category: "Communication",
  },
  {
    name: "Splunk",
    description: "Send security events to Splunk SIEM",
    status: "available",
    icon: "🔍",
    category: "SIEM",
  },
  {
    name: "ServiceNow",
    description: "Create incidents in ServiceNow",
    status: "available",
    icon: "🎯",
    category: "ITSM",
  },
  {
    name: "AWS",
    description: "Scan AWS cloud infrastructure",
    status: "connected",
    icon: "☁️",
    category: "Cloud",
  },
  {
    name: "Azure",
    description: "Monitor Azure resources",
    status: "available",
    icon: "🌐",
    category: "Cloud",
  },
  {
    name: "PagerDuty",
    description: "Incident management and alerting",
    status: "available",
    icon: "📟",
    category: "Alerting",
  },
  {
    name: "GitHub",
    description: "Scan code repositories for secrets",
    status: "connected",
    icon: "🐙",
    category: "DevOps",
  },
]

export default function IntegrationsPage() {
  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="p-4 sm:p-6">
          {/* Page Header */}
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-balance">Integrations</h1>
              <p className="mt-1 text-muted-foreground">Connect external tools and services</p>
            </div>
            <Button>
              <Plug className="mr-2 h-4 w-4" />
              Request Integration
            </Button>
          </div>

          {/* Search */}
          <div className="mb-6">
            <Input placeholder="Search integrations..." className="max-w-md" />
          </div>

          {/* Integrations Grid */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {integrations.map((integration) => (
              <Card key={integration.name} className="relative overflow-hidden">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="text-3xl">{integration.icon}</div>
                      <div>
                        <CardTitle className="text-base">{integration.name}</CardTitle>
                        <Badge variant="outline" className="mt-1 text-xs">
                          {integration.category}
                        </Badge>
                      </div>
                    </div>
                    {integration.status === "connected" ? (
                      <CheckCircle2 className="h-5 w-5 text-chart-3" />
                    ) : (
                      <XCircle className="h-5 w-5 text-muted-foreground" />
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <CardDescription className="mb-4">{integration.description}</CardDescription>
                  {integration.status === "connected" ? (
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="flex-1 bg-transparent">
                        Configure
                      </Button>
                      <Button variant="outline" size="sm" className="flex-1 text-destructive bg-transparent">
                        Disconnect
                      </Button>
                    </div>
                  ) : (
                    <Button size="sm" className="w-full">
                      Connect
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </main>
      </div>
    </div>
  )
}
