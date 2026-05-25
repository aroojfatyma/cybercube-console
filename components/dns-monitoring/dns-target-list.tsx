"use client"

import type { DnsTargetView } from "@/lib/dns-monitoring"
import { cn } from "@/lib/utils"
import { DnsTargetCard } from "./dns-target-card"
import { dnsType } from "./dns-typography"

export function DnsTargetList({ targets }: { targets: DnsTargetView[] }) {
  if (targets.length === 0) {
    return (
      <div className={cn("rounded-lg border border-dashed px-5 py-6 text-center", dnsType.bodyMuted)}>
        No target results yet.
      </div>
    )
  }

  return (
    <div className="grid gap-3">
      {targets.map((target) => (
        <DnsTargetCard key={target.key} target={target} />
      ))}
    </div>
  )
}
