"use client"

import { Badge } from "@/components/ui/badge"
import {
  formatDateTime,
  formatStatusLabel,
  relTime,
  statusBadgeClass,
  targetCardClass,
  type DnsTargetView,
} from "@/lib/dns-monitoring"
import { cn } from "@/lib/utils"
import { DnsTargetAlertPanel } from "./dns-target-alert-panel"
import { dnsType } from "./dns-typography"

export function DnsTargetCard({ target }: { target: DnsTargetView }) {
  return (
    <div className={cn("rounded-lg border p-4", targetCardClass(target.status, target.lastChanged))}>
      <div className="flex items-start justify-between gap-3">
        <p className={cn("min-w-0 pr-2 font-semibold leading-snug", dnsType.body)}>
          {target.recordType} via {target.server}
        </p>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Badge variant="outline" className={cn("text-xs", statusBadgeClass(target.status))}>
            {formatStatusLabel(target.status)}
          </Badge>
          <span className={dnsType.meta}>
            {typeof target.latencyMs === "number" ? `${target.latencyMs.toFixed(1)} ms` : "n/a"}
          </span>
        </div>
      </div>
      <div className="mt-2 space-y-1.5">
        <p className={cn("leading-relaxed", dnsType.meta)}>
          {target.source} · {target.serverAddress} · {relTime(target.lastChecked)} · rcode {target.lastRcode || "n/a"}
        </p>
        <p className={dnsType.meta}>
          {target.lastChanged ? `answer changed ${relTime(target.lastChanged)}` : "baseline stable"}
        </p>
        <p className={cn("break-all leading-relaxed", dnsType.monoBody)}>
          {target.answers.length > 0 ? target.answers.slice(0, 6).join(" | ") : target.lastError || "No answers captured yet"}
        </p>
        <p className={dnsType.meta}>
          First seen: {formatDateTime(target.firstSeen)} · Last status change: {formatDateTime(target.lastStatusChange)}
        </p>
        <p className={dnsType.meta}>
          Last success: {formatDateTime(target.lastSuccessAt)} · Last failure: {formatDateTime(target.lastFailureAt)}
        </p>
        <DnsTargetAlertPanel target={target} />
      </div>
    </div>
  )
}
