"use client"

import { logLevelHeaderClass, logPanelClass, relTime, type ActivityLogView } from "@/lib/dns-monitoring"
import { cn } from "@/lib/utils"
import { dnsType } from "./dns-typography"

export function DnsActivityStream({ logs }: { logs: ActivityLogView[] }) {
  if (logs.length === 0) {
    return (
      <div className={cn("rounded-lg border border-dashed px-6 py-10 text-center", dnsType.bodyMuted)}>
        No warnings or errors logged for this monitor.
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {logs.map((log, index) => (
        <div key={`${log.time}|${log.level}|${index}`} className={cn("rounded-lg border p-3", logPanelClass(log.level))}>
          <p className={cn(dnsType.labelCaps, logLevelHeaderClass(log.level))}>
            {log.level} · {relTime(log.time)}
          </p>
          <p className={cn("mt-1.5 leading-relaxed", dnsType.body)}>{log.message}</p>
        </div>
      ))}
    </div>
  )
}
