import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  BadgeCheck,
  Bell,
  Building2,
  ShieldCheck,
  ShieldHalf,
  Users,
  Wrench,
} from "lucide-react"

const sections = [
  {
    title: "Subscriptions",
    description: "Commercial container for organizations, domains, modules, and policy.",
    href: "/global-settings/subscriptions",
    icon: ShieldCheck,
  },
  {
    title: "Organizations",
    description: "Create organizations, manage whitelists, and set global exclusions.",
    href: "/global-settings/organizations",
    icon: Building2,
  },
  {
    title: "Users",
    description: "Invite users, assign roles, and manage memberships globally.",
    href: "/global-settings/users",
    icon: Users,
  },
  {
    title: "Access Reviews",
    description: "Schedule quarterly access reviews and track subscription scope changes.",
    href: "/global-settings/access-reviews",
    icon: ShieldHalf,
  },
  {
    title: "Integrations",
    description: "Centralize email, WhatsApp, webhooks, and security providers.",
    href: "/global-settings/integrations",
    icon: Wrench,
  },
  {
    title: "Notification Center",
    description: "Create global notification rules by org, platform, and severity.",
    href: "/global-settings/notifications",
    icon: Bell,
  },
  {
    title: "Audit Logs",
    description: "Review critical changes and configuration history.",
    href: "/global-settings/audit",
    icon: BadgeCheck,
  },
]

export default function GlobalSettingsOverviewPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold">Global Settings</h1>
        <Badge variant="secondary">Applies across CubeSight + CubeX + CubeIntel</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Unified Administration Console</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Global Settings is the single place to configure organizations, access entitlements, user security, and
          integrations. Changes made here apply instantly across all platforms.
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {sections.map((section) => {
          const Icon = section.icon
          return (
            <Card key={section.title} className="border border-border bg-card/70">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">{section.title}</CardTitle>
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted/40">
                  <Icon className="h-4 w-4" />
                </div>
              </CardHeader>
              <CardContent className="space-y-4 text-sm text-muted-foreground">
                <p>{section.description}</p>
                <Button asChild size="sm" className="w-full">
                  <Link href={section.href}>Open Section</Link>
                </Button>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
