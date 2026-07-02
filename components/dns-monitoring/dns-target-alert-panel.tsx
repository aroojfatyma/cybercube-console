"use client"

import { Badge } from "@/components/ui/badge"
import {
  buildDnsRecordChanges,
  changeCardClass,
  changePillClass,
  formatDateTime,
  relTime,
  statusBadgeClass,
  type DnsTargetView,
} from "@/lib/dns-monitoring"
import { cn } from "@/lib/utils"
import { dnsType } from "./dns-typography"

export function DnsTargetAlertPanel({ target }: { target: DnsTargetView }) {
  if (!target.alert) return null

  const changes =
    target.alert.recentChanges.length > 0
      ? target.alert.recentChanges
      : buildDnsRecordChanges(target.alert.changeDetails.before, target.alert.changeDetails.now, target.recordType).map(
          (change) => ({
            ...change,
            detectedAt: target.alert?.header.detectionTime || target.lastChanged,
          }),
        )

  return (
    <div className="mt-3 grid gap-3 rounded-xl border border-border/80 bg-background/80 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className={dnsType.alertKicker}>{target.alert.header.alertType}</span>
        <Badge variant="outline" className={cn("text-xs", statusBadgeClass(target.status))}>
          {target.alert.status.healthStatus}
        </Badge>
      </div>
      <p className={cn(dnsType.body, "font-semibold leading-snug")}>{target.alert.summary}</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {[
          ["Domain", target.alert.header.domain],
          ["Record Type", target.alert.header.recordType],
          ["Detection Time", formatDateTime(target.alert.header.detectionTime)],
          ["Source Resolver", target.alert.header.sourceResolver],
          ["Health Status", target.alert.status.healthStatus],
          [
            "Response Time",
            typeof target.alert.status.responseTimeMs === "number"
              ? `${target.alert.status.responseTimeMs.toLocaleString("en-GB", { maximumFractionDigits: 1 })} ms`
              : "n/a",
          ],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg border border-border bg-muted/30 p-2.5">
            <p className={dnsType.metaStrong}>{label}</p>
            <p className={cn("mt-0.5 break-all", dnsType.meta)}>{value}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-2">
        <p className={dnsType.labelCaps}>Recent Changes</p>
        {changes.length === 0 ? (
          <div className={cn("rounded-lg border border-dashed px-3 py-2.5", dnsType.meta)}>
            No DNS record differences are currently available.
          </div>
        ) : (
          <div className="grid gap-2">
            {changes.map((change, index) => (
              <div
                key={`${change.type}-${change.recordType}-${index}`}
                className={cn("flex items-start justify-between gap-3 rounded-lg border-l-[3px] px-3 py-2.5", changeCardClass(change.type))}
              >
                <div className="min-w-0 flex-1">
                  <p className={cn(dnsType.body, "font-semibold")}>{change.recordType} record</p>
                  <p className={cn("mt-0.5 leading-relaxed", dnsType.meta)}>{change.detail}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className={cn("inline-flex rounded px-1.5 py-0.5", dnsType.changePill, changePillClass(change.type))}>
                    {change.type.toUpperCase()}
                  </span>
                  <p className={dnsType.meta}>
                    {relTime(change.detectedAt || target.alert?.header.detectionTime || target.lastChanged)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
