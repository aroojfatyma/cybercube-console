"use client"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { UPTIME_INTERVAL_DEFAULT, UPTIME_INTERVAL_MAX, UPTIME_INTERVAL_MIN } from "@/lib/uptime-monitoring"
import { AlertTriangle, Loader2 } from "lucide-react"
import { uptimeType } from "./uptime-typography"

type UptimeMonitorFormDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  canManage: boolean
  organizationLabel: string
  monitorName: string
  setMonitorName: (v: string) => void
  target: string
  setTarget: (v: string) => void
  interval: string
  setInterval: (v: string) => void
  isSaving: boolean
  formError?: { title: string; description: string } | null
  creditsLoading?: boolean
  creditsRemaining?: number | null
  onCancel: () => void
  onSubmit: () => void
}

export function UptimeMonitorFormDialog({
  open,
  onOpenChange,
  canManage,
  organizationLabel,
  monitorName,
  setMonitorName,
  target,
  setTarget,
  interval,
  setInterval,
  isSaving,
  formError = null,
  creditsLoading = false,
  creditsRemaining = null,
  onCancel,
  onSubmit,
}: UptimeMonitorFormDialogProps) {
  const createBlocked = !creditsLoading && creditsRemaining != null && creditsRemaining <= 0

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onCancel()
        else onOpenChange(true)
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Add uptime monitor</DialogTitle>
          <DialogDescription>
            Monitor an HTTP endpoint for {organizationLabel}. Checks start automatically after creation.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {formError ? (
            <Alert variant="destructive" className="border-destructive/50 bg-destructive/5">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle className="text-sm font-medium">{formError.title}</AlertTitle>
              <AlertDescription className="text-sm">{formError.description}</AlertDescription>
            </Alert>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="uptime-name">Name</Label>
            <Input
              id="uptime-name"
              placeholder="Production API"
              value={monitorName}
              onChange={(e) => setMonitorName(e.target.value)}
              disabled={!canManage || isSaving}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="uptime-target">Target URL</Label>
            <Input
              id="uptime-target"
              placeholder="https://example.com"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              disabled={!canManage || isSaving}
              className="font-mono text-sm"
            />
            <p className={uptimeType.meta}>Must be a valid HTTP or HTTPS URL.</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="uptime-interval">Check interval (seconds)</Label>
            <Input
              id="uptime-interval"
              type="number"
              min={UPTIME_INTERVAL_MIN}
              max={UPTIME_INTERVAL_MAX}
              value={interval}
              onChange={(e) => setInterval(e.target.value)}
              disabled={!canManage || isSaving}
            />
            <p className={uptimeType.meta}>
              Default {UPTIME_INTERVAL_DEFAULT}s. Range {UPTIME_INTERVAL_MIN}–{UPTIME_INTERVAL_MAX}s.
            </p>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={onCancel} disabled={isSaving}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={!canManage || isSaving || createBlocked}>
            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Create monitor
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
