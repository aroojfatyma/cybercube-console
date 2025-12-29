"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Progress } from "@/components/ui/progress"
import { ShieldCheck } from "lucide-react"

const organizations = [
  { name: "Apex Fintech", plan: "Enterprise", entities: 18, users: 42, credits: 72, status: "Active" },
  { name: "Northstar Logistics", plan: "Professional", entities: 9, users: 18, credits: 44, status: "Trial" },
]

export default function AdminPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold text-balance">Admin</h1>
        <Badge variant="secondary">Subscriptions & Access</Badge>
      </div>

      <Tabs defaultValue="subscriptions">
        <TabsList>
          <TabsTrigger value="subscriptions">Subscriptions</TabsTrigger>
          <TabsTrigger value="organizations">Organizations</TabsTrigger>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="credits">Credits & Usage</TabsTrigger>
        </TabsList>

        <TabsContent value="subscriptions" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Subscription Plans</CardTitle>
              <CardDescription>Create and manage CubeX plans.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between rounded-lg border border-border p-4">
                <div>
                  <p className="font-semibold">Enterprise</p>
                  <p className="text-xs text-muted-foreground">Full coverage with custom SLAs.</p>
                </div>
                <Button size="sm" variant="outline" className="bg-transparent">
                  Manage
                </Button>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border p-4">
                <div>
                  <p className="font-semibold">Professional</p>
                  <p className="text-xs text-muted-foreground">Balanced monitoring and takedown support.</p>
                </div>
                <Button size="sm" variant="outline" className="bg-transparent">
                  Manage
                </Button>
              </div>
              <Button size="sm">
                <ShieldCheck className="mr-2 h-4 w-4" />
                Create New Subscription
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="organizations" className="space-y-4">
          {organizations.map((org) => (
            <Card key={org.name}>
              <CardHeader>
                <CardTitle>{org.name}</CardTitle>
                <CardDescription>{org.plan}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <div className="flex flex-wrap gap-4">
                  <span>{org.entities} entities</span>
                  <span>{org.users} users</span>
                  <span>Status: {org.status}</span>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span>Credit Usage</span>
                    <span>{org.credits}%</span>
                  </div>
                  <Progress value={org.credits} className="h-2" />
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" className="bg-transparent">
                    View Details
                  </Button>
                  <Button size="sm">Manage Credits</Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="users" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Internal Users</CardTitle>
              <CardDescription>Manage analyst access and roles.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between rounded-lg border border-border p-3">
                <span>Maria Santos · Analyst</span>
                <Badge variant="secondary">Active</Badge>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border p-3">
                <span>Andre Hill · Super Admin</span>
                <Badge variant="default">Active</Badge>
              </div>
              <Button size="sm">Add User</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="credits" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Credits & Usage</CardTitle>
              <CardDescription>Monitor usage thresholds across modules.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span>Brand Monitoring</span>
                  <span>68%</span>
                </div>
                <Progress value={68} className="h-2" />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span>Takedown Requests</span>
                  <span>51%</span>
                </div>
                <Progress value={51} className="h-2" />
              </div>
              <Button size="sm" variant="outline" className="bg-transparent">
                Export Usage
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
