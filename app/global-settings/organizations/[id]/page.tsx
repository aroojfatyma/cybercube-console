"use client"

import { useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Building2, ShieldCheck } from "lucide-react"

const orgProfile = {
  id: "BRD-001",
  name: "Northwind Holdings",
  subscription: "Northwind Global",
  country: "United States",
  regions: ["North America", "Europe"],
  industry: "Finance",
  status: "Active",
  domains: ["northwind.com", "northwind.io"],
}

const whitelistProfiles = [
  { platform: "Facebook", url: "https://facebook.com/northwind" },
  { platform: "LinkedIn", url: "https://linkedin.com/company/northwind" },
  { platform: "TikTok", url: "https://tiktok.com/@northwind" },
]

const auditLogs = [
  { id: "AUD-900", action: "Whitelist updated", actor: "Sana K.", time: "2025-09-22 11:12" },
  { id: "AUD-901", action: "EASM exclusion added", actor: "System", time: "2025-09-22 12:08" },
]

export default function OrganizationDetailPage({ params }: { params: { id: string } }) {
  const [activeTab, setActiveTab] = useState("overview")
  const organization = useMemo(() => ({ ...orgProfile, id: params.id }), [params.id])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Building2 className="h-5 w-5" />
        <div>
          <h1 className="text-3xl font-bold">{organization.name}</h1>
          <p className="text-sm text-muted-foreground">Brand ID {organization.id}</p>
        </div>
        <Badge variant="default">{organization.status}</Badge>
        <Badge variant="outline">{organization.subscription}</Badge>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="domains">Domains</TabsTrigger>
          <TabsTrigger value="whitelist">Whitelisted Profiles</TabsTrigger>
          <TabsTrigger value="policy">Policies</TabsTrigger>
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Organization Profile</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-border bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Country</p>
                <p className="text-sm font-semibold text-foreground">{organization.country}</p>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Industry</p>
                <p className="text-sm font-semibold text-foreground">{organization.industry}</p>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Regions</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {organization.regions.map((region) => (
                    <Badge key={region} variant="outline">
                      {region}
                    </Badge>
                  ))}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Scope Hierarchy</p>
                <p className="text-sm text-muted-foreground">Subscription → Organization → Domain → Module</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="domains" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <CardTitle>Domains & Brand Names</CardTitle>
              <Button size="sm">Add Domain</Button>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border border-border bg-card/60">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Domain</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Validation</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {organization.domains.map((domain) => (
                      <TableRow key={domain} className="text-sm">
                        <TableCell className="font-semibold text-foreground">{domain}</TableCell>
                        <TableCell>
                          <Badge variant="secondary">Active</Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">DNS verified</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="whitelist" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <CardTitle>Whitelisted Social Profiles</CardTitle>
              <Button size="sm">Add Profile</Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {whitelistProfiles.map((profile) => (
                <div key={profile.url} className="rounded-lg border border-border bg-card/60 p-3">
                  <p className="text-xs text-muted-foreground">{profile.platform}</p>
                  <p className="text-sm font-semibold text-foreground">{profile.url}</p>
                  <Badge variant="outline" className="mt-2">
                    Safe / Excluded from takedown
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="policy" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Policy Controls</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">SLA Tier</p>
                <Select defaultValue="Gold">
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["Bronze", "Silver", "Gold", "Platinum"].map((tier) => (
                      <SelectItem key={tier} value={tier}>
                        {tier}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Grace Days</p>
                <Input defaultValue="14" />
              </div>
              <div className="space-y-2 md:col-span-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Notes</p>
                <Textarea rows={3} placeholder="Policy notes or SLA exceptions" />
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <ShieldCheck className="h-4 w-4" />
                Changes apply across CubeSight + CubeX + CubeIntel.
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="audit" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Audit Log</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border border-border bg-card/60">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>ID</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Actor</TableHead>
                      <TableHead>Timestamp</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {auditLogs.map((log) => (
                      <TableRow key={log.id} className="text-sm">
                        <TableCell className="font-semibold text-foreground">{log.id}</TableCell>
                        <TableCell>{log.action}</TableCell>
                        <TableCell>{log.actor}</TableCell>
                        <TableCell className="text-muted-foreground">{log.time}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
