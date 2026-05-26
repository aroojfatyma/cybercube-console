"use client"

import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import {
  DNS_INTERVAL_LIMITS,
  RECORD_TYPES,
  getIntervalInputBounds,
  requiresDnsResolvers,
} from "@/lib/dns-monitoring"
import { Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { dnsType } from "./dns-typography"

type DnsMonitorFormDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingId: number | null
  canManage: boolean
  organizationLabel: string
  monitorName: string
  setMonitorName: (v: string) => void
  domain: string
  setDomain: (v: string) => void
  resolversText: string
  setResolversText: (v: string) => void
  resolutionMode: "recursive" | "authoritative" | "both"
  setResolutionMode: (v: "recursive" | "authoritative" | "both") => void
  intervalValue: string
  setIntervalValue: (v: string) => void
  intervalUnit: "seconds" | "minutes" | "hours"
  setIntervalUnit: (v: "seconds" | "minutes" | "hours") => void
  timeoutSeconds: string
  setTimeoutSeconds: (v: string) => void
  selectedRecordTypes: string[]
  setSelectedRecordTypes: (fn: (prev: string[]) => string[]) => void
  notificationEmail: string
  setNotificationEmail: (v: string) => void
  intervalPreview: string
  isSaving: boolean
  creditsLoading?: boolean
  creditsRemaining?: number | null
  onCancel: () => void
  onSubmit: () => void
}

export function DnsMonitorFormDialog(props: DnsMonitorFormDialogProps) {
  const {
    open,
    onOpenChange,
    editingId,
    canManage,
    organizationLabel,
    monitorName,
    setMonitorName,
    domain,
    setDomain,
    resolversText,
    setResolversText,
    resolutionMode,
    setResolutionMode,
    intervalValue,
    setIntervalValue,
    intervalUnit,
    setIntervalUnit,
    timeoutSeconds,
    setTimeoutSeconds,
    selectedRecordTypes,
    setSelectedRecordTypes,
    notificationEmail,
    setNotificationEmail,
    intervalPreview,
    isSaving,
    creditsLoading = false,
    creditsRemaining = null,
    onCancel,
    onSubmit,
  } = props
  const isCreate = editingId == null
  const createBlocked =
    isCreate &&
    !creditsLoading &&
    creditsRemaining != null &&
    creditsRemaining <= 0

  const intervalBounds = getIntervalInputBounds(intervalUnit)
  const resolversRequired = requiresDnsResolvers(resolutionMode)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onCancel()
        else onOpenChange(true)
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className={dnsType.sectionTitle}>{editingId ? "Edit DNS monitor" : "Create DNS monitor"}</DialogTitle>
          <DialogDescription className={dnsType.bodyMuted}>
            {canManage ? `Organization: ${organizationLabel}` : "Select one organization from the header to continue."}
          </DialogDescription>
          {isCreate && (creditsLoading || creditsRemaining != null) ? (
            <p className="text-sm text-foreground tabular-nums" aria-live="polite">
              {creditsLoading ? (
                <>DNS monitor slots remaining: …</>
              ) : (
                <>
                  DNS monitor slots remaining:{" "}
                  <span className={createBlocked ? "font-medium text-destructive" : "font-medium"}>
                    {creditsRemaining}
                  </span>
                </>
              )}
            </p>
          ) : null}
        </DialogHeader>

        <div className="space-y-4">
          <Field label="Monitor name">
            <Input value={monitorName} onChange={(e) => setMonitorName(e.target.value)} placeholder="Primary public DNS" disabled={!canManage} />
          </Field>
          <Field label="Domain">
            <Input
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="example.com"
              disabled={!canManage}
              maxLength={255}
            />
            <p className={dnsType.meta}>Hostname only (letters, numbers, dots, hyphens). Stored lowercase.</p>
          </Field>
          <Field label="Notification email (optional)">
            <Input
              type="email"
              autoComplete="email"
              value={notificationEmail}
              onChange={(e) => setNotificationEmail(e.target.value)}
              placeholder="security-team@example.com"
              disabled={!canManage}
              maxLength={255}
            />
            <p className={dnsType.meta}>
              Email sent only when DNS record changes are detected and this field is set. Leave empty for no alerts.
              {editingId ? " Clear the field and save to send null and remove notifications." : null}
            </p>
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Resolution mode">
              <Select value={resolutionMode} onValueChange={(v) => setResolutionMode(v as typeof resolutionMode)} disabled={!canManage}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="recursive">Recursive</SelectItem>
                  <SelectItem value="authoritative">Authoritative</SelectItem>
                  <SelectItem value="both">Both</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Timeout (seconds)">
              <Input
                type="number"
                min={1}
                max={60}
                value={timeoutSeconds}
                onChange={(e) => setTimeoutSeconds(e.target.value)}
                disabled={!canManage}
              />
              <p className={dnsType.meta}>Per-query timeout (1–60 seconds; backend allows 500ms–60s).</p>
            </Field>
          </div>
          <Field label={resolversRequired ? "Resolvers (required)" : "Resolvers (optional)"}>
            <Textarea
              value={resolversText}
              onChange={(e) => setResolversText(e.target.value)}
              placeholder={"udp://8.8.8.8:53\ntcp://1.1.1.1:53"}
              className="min-h-24 font-mono text-sm"
              disabled={!canManage}
            />
            <p className={dnsType.meta}>
              One resolver per line. Use IP or hostname with optional udp:// or tcp:// and port (default 53).
              {resolversRequired ? " Required for recursive and both modes." : null}
            </p>
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Interval value">
              <Input
                type="number"
                min={intervalBounds.min}
                max={intervalBounds.max}
                value={intervalValue}
                onChange={(e) => setIntervalValue(e.target.value)}
                disabled={!canManage}
              />
              <p className={dnsType.meta}>
                {intervalBounds.min}–{intervalBounds.max} {intervalUnit} (min {DNS_INTERVAL_LIMITS.seconds.min}s when using seconds).
              </p>
            </Field>
            <Field label="Interval unit">
              <Select value={intervalUnit} onValueChange={(v) => setIntervalUnit(v as typeof intervalUnit)} disabled={!canManage}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="seconds">Seconds</SelectItem>
                  <SelectItem value="minutes">Minutes</SelectItem>
                  <SelectItem value="hours">Hours</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
          <p className={dnsType.meta}>{intervalPreview}</p>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className={dnsType.label}>Record types</label>
              <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => setSelectedRecordTypes(() => [...RECORD_TYPES])} disabled={!canManage}>
                Select all
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {RECORD_TYPES.map((type) => {
                const selected = selectedRecordTypes.includes(type)
                return (
                  <button
                    key={type}
                    type="button"
                    disabled={!canManage}
                    onClick={() => setSelectedRecordTypes((prev) => (prev.includes(type) ? prev.filter((x) => x !== type) : [...prev, type]))}
                    className={cn(
                      "rounded-md border px-3 py-2 text-left text-sm font-mono transition-colors",
                      selected ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:bg-muted/40",
                    )}
                  >
                    {type}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" disabled={isSaving || !canManage || createBlocked} onClick={onSubmit}>
            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {editingId ? "Save changes" : "Create monitor"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <label className={dnsType.label}>{label}</label>
      {children}
    </div>
  )
}
