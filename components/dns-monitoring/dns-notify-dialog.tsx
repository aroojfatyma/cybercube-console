"use client"

import { useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/contexts/auth-context"
import type { DnsMonitor } from "@/lib/dns-monitoring"
import { getMonitorDisplayName } from "@/lib/dns-monitoring"
import {
  DNS_NOTIFY_ALERT_OPTIONS,
  findDnsNotifySubscription,
  parseAdditionalEmails,
  type DnsNotifyAlertType,
  upsertDnsNotifySubscription,
} from "@/lib/dns-notify-subscriptions"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { dnsType } from "./dns-typography"

type DnsNotifyDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  organizationId: number
  organizationLabel: string
  monitors: DnsMonitor[]
  defaultMonitorId: number | null
}

const ALL_MONITORS = "all"

export function DnsNotifyDialog({
  open,
  onOpenChange,
  organizationId,
  organizationLabel,
  monitors,
  defaultMonitorId,
}: DnsNotifyDialogProps) {
  const { user } = useAuth()
  const [monitorKey, setMonitorKey] = useState<string>(ALL_MONITORS)
  const [email, setEmail] = useState("")
  const [additionalEmailsText, setAdditionalEmailsText] = useState("")
  const [note, setNote] = useState("")
  const [alertTypes, setAlertTypes] = useState<DnsNotifyAlertType[]>(["recordChanges", "checkFailures"])
  const [isSaving, setIsSaving] = useState(false)

  const monitorOptions = useMemo(
    () =>
      monitors.map((monitor) => ({
        id: monitor.id,
        label: getMonitorDisplayName(monitor),
        domain: monitor.domain,
      })),
    [monitors],
  )

  useEffect(() => {
    if (!open) return
    const initialMonitorKey =
      defaultMonitorId != null && monitors.some((m) => m.id === defaultMonitorId)
        ? String(defaultMonitorId)
        : monitors.length === 1
          ? String(monitors[0].id)
          : ALL_MONITORS
    setMonitorKey(initialMonitorKey)
    const initialEmail = typeof user?.email === "string" ? user.email : ""
    setEmail(initialEmail)
    setAdditionalEmailsText("")
    setNote("")
    setAlertTypes(["recordChanges", "checkFailures"])
  }, [open, defaultMonitorId, monitors, user?.email])

  useEffect(() => {
    if (!open || !email.trim()) return
    const monitorId = monitorKey === ALL_MONITORS ? ("all" as const) : Number(monitorKey)
    if (monitorKey !== ALL_MONITORS && !Number.isFinite(monitorId)) return
    const existing = findDnsNotifySubscription(organizationId, monitorId, email)
    if (!existing) return
    setAdditionalEmailsText(existing.additionalEmails.join(", "))
    setNote(existing.note)
    setAlertTypes(existing.alertTypes.length > 0 ? existing.alertTypes : ["recordChanges"])
  }, [open, email, monitorKey, organizationId])

  const toggleAlertType = (id: DnsNotifyAlertType, checked: boolean) => {
    setAlertTypes((prev) => (checked ? [...new Set([...prev, id])] : prev.filter((item) => item !== id)))
  }

  const onSubmit = async () => {
    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      toast.error("Enter an email address to receive alerts.")
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      toast.error("Enter a valid email address.")
      return
    }
    if (alertTypes.length === 0) {
      toast.error("Select at least one alert type.")
      return
    }
    const monitorId = monitorKey === ALL_MONITORS ? ("all" as const) : Number(monitorKey)
    if (monitorKey !== ALL_MONITORS && !Number.isFinite(monitorId)) {
      toast.error("Select a monitor.")
      return
    }

    setIsSaving(true)
    try {
      const existing = findDnsNotifySubscription(organizationId, monitorId, trimmedEmail)
      upsertDnsNotifySubscription(organizationId, {
        id: existing?.id,
        organizationId,
        monitorId,
        email: trimmedEmail,
        alertTypes,
        additionalEmails: parseAdditionalEmails(additionalEmailsText),
        note,
      })
      const monitorLabel =
        monitorId === "all"
          ? "all monitors"
          : monitorOptions.find((m) => m.id === monitorId)?.label ?? "selected monitor"
      toast.success(`You will be notified for ${monitorLabel}.`)
      onOpenChange(false)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className={dnsType.sectionTitle}>Get notified</DialogTitle>
          <DialogDescription className={dnsType.bodyMuted}>
            Receive email alerts for DNS monitoring events. Organization: {organizationLabel}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label className={dnsType.label}>Monitor</Label>
            {monitors.length === 0 ? (
              <p className={dnsType.meta}>Create a monitor first, or save preferences for all future monitors.</p>
            ) : null}
            <Select value={monitorKey} onValueChange={setMonitorKey}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select monitor" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_MONITORS}>All monitors in this organization</SelectItem>
                {monitorOptions.map((monitor) => (
                  <SelectItem key={monitor.id} value={String(monitor.id)}>
                    {monitor.label}
                    {monitor.domain !== monitor.label ? ` (${monitor.domain})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="dns-notify-email" className={dnsType.label}>
              Email
            </Label>
            <Input
              id="dns-notify-email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="dns-notify-cc" className={dnsType.label}>
              Additional recipients <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Textarea
              id="dns-notify-cc"
              value={additionalEmailsText}
              onChange={(e) => setAdditionalEmailsText(e.target.value)}
              placeholder="colleague@company.com, ops@company.com"
              className="min-h-[72px] text-sm"
            />
            <p className={dnsType.meta}>Separate multiple addresses with commas.</p>
          </div>

          <div className="space-y-3">
            <Label className={dnsType.label}>Notify me when</Label>
            {DNS_NOTIFY_ALERT_OPTIONS.map((option) => {
              const checked = alertTypes.includes(option.id)
              return (
                <div key={option.id} className="flex items-start gap-3 rounded-lg border border-border/70 bg-muted/20 px-3 py-2.5">
                  <Checkbox
                    id={`dns-notify-${option.id}`}
                    checked={checked}
                    onCheckedChange={(value) => toggleAlertType(option.id, value === true)}
                    className="mt-0.5"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <Label htmlFor={`dns-notify-${option.id}`} className="cursor-pointer text-sm font-medium leading-snug">
                      {option.label}
                    </Label>
                    <p className={dnsType.meta}>{option.description}</p>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="space-y-2">
            <Label htmlFor="dns-notify-note" className={dnsType.label}>
              Note <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Textarea
              id="dns-notify-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. On-call rotation, escalation context"
              className="min-h-[72px] text-sm"
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" disabled={isSaving} onClick={() => void onSubmit()}>
            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Save preferences
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
