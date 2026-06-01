"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { Globe2, Plus } from "lucide-react"
import { dnsType } from "./dns-typography"

type DnsEmptyStateProps = {
  canManage: boolean
  onCreate: () => void
}

export function DnsEmptyState({ canManage, onCreate }: DnsEmptyStateProps) {
  return (
    <Card className="border-dashed border-border/80 shadow-sm">
      <CardContent className="flex flex-col items-center py-16 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
          <Globe2 className="h-7 w-7" />
        </div>
        <h3 className={cn("mt-5", dnsType.sectionTitle)}>No monitors yet</h3>
        <p className={cn("mt-2 max-w-md", dnsType.bodyMuted)}>
          Add a domain to start tracking DNS record stability, resolver paths, and change events for this organization.
        </p>
        <Button className="mt-6 gap-2 text-sm shadow-sm" disabled={!canManage} onClick={onCreate}>
          <Plus className="h-4 w-4" />
          Add monitor
        </Button>
      </CardContent>
    </Card>
  )
}
