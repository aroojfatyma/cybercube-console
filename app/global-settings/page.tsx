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
    <div className="space-y-4 sm:space-y-6 min-w-0">
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <h1 className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-bold">Global Settings</h1>
        <Badge variant="secondary" className="text-[10px] sm:text-xs md:text-sm whitespace-normal sm:whitespace-nowrap">Applies across CubeSight + CubeX + CubeIntel</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm sm:text-base">Unified Administration Console</CardTitle>
        </CardHeader>
        <CardContent className="text-xs sm:text-sm text-muted-foreground">
          Global Settings is the single place to configure organizations, access entitlements, user security, and
          integrations. Changes made here apply instantly across all platforms.
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map((section) => {
          const Icon = section.icon
          return (
            <Card key={section.title} className="border border-border bg-card/70">
              <CardHeader className="flex flex-row items-center justify-between p-3 sm:p-4">
                <CardTitle className="text-sm sm:text-base">{section.title}</CardTitle>
                <div className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-muted/40 flex-shrink-0">
                  <Icon className="h-3 w-3 sm:h-4 sm:w-4" />
                </div>
              </CardHeader>
              <CardContent className="space-y-3 sm:space-y-4 text-xs sm:text-sm text-muted-foreground p-3 sm:p-4 pt-0">
                <p>{section.description}</p>
                <Button asChild size="sm" className="w-full text-xs sm:text-sm h-8 sm:h-9">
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
