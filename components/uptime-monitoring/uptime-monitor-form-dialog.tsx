"use client"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  UPTIME_ACCEPTED_STATUS_CODE_OPTIONS,
  UPTIME_INTERVAL_DEFAULT,
  UPTIME_INTERVAL_MAX,
  UPTIME_INTERVAL_MIN,
  type UptimeMonitorFormInput,
} from "@/lib/uptime-monitoring"
import { cn } from "@/lib/utils"
import { AlertTriangle, ChevronDown, Loader2 } from "lucide-react"
import type { ReactNode } from "react"
import { useState } from "react"
import { uptimeType } from "./uptime-typography"

type UptimeMonitorFormDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingId: number | null
  canManage: boolean
  organizationLabel: string
  form: UptimeMonitorFormInput
  onFormChange: (updater: (prev: UptimeMonitorFormInput) => UptimeMonitorFormInput) => void
  isSaving: boolean
  schemaLoading?: boolean
  formError?: { title: string; description: string } | null
  creditsLoading?: boolean
  creditsRemaining?: number | null
  onCancel: () => void
  onSubmit: () => void
}

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
      {hint ? <p className={uptimeType.meta}>{hint}</p> : null}
    </div>
  )
}

export function UptimeMonitorFormDialog({
  open,
  onOpenChange,
  editingId,
  canManage,
  organizationLabel,
  form,
  onFormChange,
  isSaving,
  schemaLoading = false,
  formError = null,
  creditsLoading = false,
  creditsRemaining = null,
  onCancel,
  onSubmit,
}: UptimeMonitorFormDialogProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const isCreate = editingId == null
  const createBlocked = isCreate && !creditsLoading && creditsRemaining != null && creditsRemaining <= 0

  const patchForm = (patch: Partial<UptimeMonitorFormInput>) => {
    onFormChange((prev) => ({ ...prev, ...patch }))
  }

  const toggleStatusCode = (code: string) => {
    onFormChange((prev) => {
      const selected = prev.acceptedStatusCodes.includes(code)
        ? prev.acceptedStatusCodes.filter((item) => item !== code)
        : [...prev.acceptedStatusCodes, code]
      return { ...prev, acceptedStatusCodes: selected }
    })
  }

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
          <DialogTitle>{isCreate ? "Add uptime monitor" : "Edit uptime monitor"}</DialogTitle>
          <DialogDescription>
            {canManage
              ? `${isCreate ? "Monitor" : "Update"} an HTTP endpoint for ${organizationLabel}.`
              : "Select one organization from the header to continue."}
          </DialogDescription>
          {isCreate && (creditsLoading || creditsRemaining != null) ? (
            <p className="text-sm text-foreground tabular-nums" aria-live="polite">
              {creditsLoading ? (
                <>Uptime monitor slots remaining: …</>
              ) : (
                <>
                  Uptime monitor slots remaining:{" "}
                  <span className={createBlocked ? "font-medium text-destructive" : "font-medium"}>
                    {creditsRemaining}
                  </span>
                </>
              )}
            </p>
          ) : null}
        </DialogHeader>

        <div className="space-y-4 py-2">
          {formError ? (
            <Alert variant="destructive" className="border-destructive/50 bg-destructive/5">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle className="text-sm font-medium">{formError.title}</AlertTitle>
              <AlertDescription className="text-sm">{formError.description}</AlertDescription>
            </Alert>
          ) : null}

          {schemaLoading ? (
            <p className={cn("flex items-center gap-2", uptimeType.meta)}>
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading advanced defaults…
            </p>
          ) : null}

          <Field label="Name">
            <Input
              placeholder="Production API"
              value={form.name}
              onChange={(e) => patchForm({ name: e.target.value })}
              disabled={!canManage || isSaving}
            />
          </Field>

          <Field label="Target URL" hint="Must be a valid HTTP or HTTPS URL.">
            <Input
              placeholder="https://example.com"
              value={form.target}
              onChange={(e) => patchForm({ target: e.target.value })}
              disabled={!canManage || isSaving}
              className="font-mono text-sm"
            />
          </Field>

          <Field
            label="Check interval (seconds)"
            hint={`Default ${UPTIME_INTERVAL_DEFAULT}s. Range ${UPTIME_INTERVAL_MIN}–${UPTIME_INTERVAL_MAX}s.`}
          >
            <Input
              type="number"
              min={UPTIME_INTERVAL_MIN}
              max={UPTIME_INTERVAL_MAX}
              value={form.interval}
              onChange={(e) => patchForm({ interval: e.target.value })}
              disabled={!canManage || isSaving}
            />
          </Field>

          <Field
            label="Notification email (optional)"
            hint="Direct email alerts for this monitor. CubeSight notification rules still apply separately. Clear on edit to remove."
          >
            <Input
              type="email"
              autoComplete="email"
              value={form.notificationEmail}
              onChange={(e) => patchForm({ notificationEmail: e.target.value })}
              placeholder="security-team@example.com"
              disabled={!canManage || isSaving}
              maxLength={255}
            />
          </Field>

          <div className="rounded-lg border border-border/70 bg-muted/10 p-4">
            <p className={uptimeType.label}>Alerting rules</p>
            <p className={cn("mt-1", uptimeType.meta)}>
              Notifications fire only after the condition persists for the configured duration.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Down alert after (seconds)">
                <Input
                  type="number"
                  min={1}
                  value={form.downThresholdDurationSeconds}
                  onChange={(e) => patchForm({ downThresholdDurationSeconds: e.target.value })}
                  disabled={!canManage || isSaving}
                />
              </Field>
              <Field label="Warning latency (ms)">
                <Input
                  type="number"
                  min={1}
                  value={form.latencyWarningThresholdMs}
                  onChange={(e) => patchForm({ latencyWarningThresholdMs: e.target.value })}
                  disabled={!canManage || isSaving}
                />
              </Field>
              <Field label="Warning duration (seconds)" hint="How long high latency must persist.">
                <Input
                  type="number"
                  min={1}
                  value={form.latencyWarningDurationSeconds}
                  onChange={(e) => patchForm({ latencyWarningDurationSeconds: e.target.value })}
                  disabled={!canManage || isSaving}
                />
              </Field>
            </div>
          </div>

          <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
            <CollapsibleTrigger asChild>
              <Button type="button" variant="ghost" className="flex w-full items-center justify-between px-0 hover:bg-transparent">
                <span className={uptimeType.label}>Advanced configuration</span>
                <ChevronDown className={cn("h-4 w-4 transition-transform", advancedOpen && "rotate-180")} />
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-4 pt-2">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Request timeout (seconds)">
                  <Input
                    type="number"
                    min={1}
                    value={form.timeout}
                    onChange={(e) => patchForm({ timeout: e.target.value })}
                    disabled={!canManage || isSaving}
                  />
                </Field>
                <Field label="Retries">
                  <Input
                    type="number"
                    min={0}
                    value={form.retries}
                    onChange={(e) => patchForm({ retries: e.target.value })}
                    disabled={!canManage || isSaving}
                  />
                </Field>
                <Field label="Retry interval (seconds)">
                  <Input
                    type="number"
                    min={1}
                    value={form.retryInterval}
                    onChange={(e) => patchForm({ retryInterval: e.target.value })}
                    disabled={!canManage || isSaving}
                  />
                </Field>
                <Field label="Max redirects">
                  <Input
                    type="number"
                    min={0}
                    value={form.maxRedirects}
                    onChange={(e) => patchForm({ maxRedirects: e.target.value })}
                    disabled={!canManage || isSaving}
                  />
                </Field>
                <Field label="High latency threshold (ms)">
                  <Input
                    type="number"
                    min={1}
                    value={form.highLatencyThreshold}
                    onChange={(e) => patchForm({ highLatencyThreshold: e.target.value })}
                    disabled={!canManage || isSaving}
                  />
                </Field>
              </div>

              <Field label="Accepted status codes">
                <div className="flex flex-wrap gap-3">
                  {UPTIME_ACCEPTED_STATUS_CODE_OPTIONS.map((code) => (
                    <label key={code} className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={form.acceptedStatusCodes.includes(code)}
                        onCheckedChange={() => toggleStatusCode(code)}
                        disabled={!canManage || isSaving}
                      />
                      {code}
                    </label>
                  ))}
                </div>
              </Field>

              <div className="space-y-3">
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={form.checkCertExpiry}
                    onCheckedChange={(checked) => patchForm({ checkCertExpiry: checked === true })}
                    disabled={!canManage || isSaving}
                  />
                  Check TLS certificate expiry
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={form.ignoreTlsErrors}
                    onCheckedChange={(checked) => patchForm({ ignoreTlsErrors: checked === true })}
                    disabled={!canManage || isSaving}
                  />
                  Ignore TLS/SSL errors
                </label>
              </div>
            </CollapsibleContent>
          </Collapsible>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={onCancel} disabled={isSaving}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={!canManage || isSaving || createBlocked || schemaLoading}>
            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {isCreate ? "Create monitor" : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
