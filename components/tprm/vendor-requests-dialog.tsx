'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { apiClient } from '@/lib/api-client'
import type { TprmVendorRequest } from '@/lib/tprm-types'

export interface TprmVendorRequestsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** When set (e.g. client user context), list is scoped; internal users may omit for all accessible. */
  clientOrganizationId?: number
  isInternalUser: boolean
  onChanged?: () => void
}

function statusLabel(s: string): string {
  if (s === 'pending') return 'Pending'
  if (s === 'approved') return 'Approved'
  if (s === 'rejected') return 'Rejected'
  return s
}

export function TprmVendorRequestsDialog({
  open,
  onOpenChange,
  clientOrganizationId,
  isInternalUser,
  onChanged,
}: TprmVendorRequestsDialogProps) {
  const [rows, setRows] = useState<TprmVendorRequest[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [rejectForId, setRejectForId] = useState<number | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [actionBusy, setActionBusy] = useState<number | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    const res = await apiClient.getTprmVendorRequests(clientOrganizationId)
    setLoading(false)
    if (res.error) {
      setError(res.error)
      setRows([])
      return
    }
    setRows(Array.isArray(res.data) ? res.data : [])
  }, [clientOrganizationId])

  useEffect(() => {
    if (!open) return
    load()
  }, [open, load])

  const handleApprove = async (id: number) => {
    setActionBusy(id)
    const res = await apiClient.approveTprmVendorRequest(id)
    setActionBusy(null)
    if (res.error) {
      setError(res.error)
      return
    }
    await load()
    onChanged?.()
  }

  const submitReject = async () => {
    if (rejectForId == null) return
    const reason = rejectReason.trim()
    if (!reason) {
      setError('Rejection reason is required.')
      return
    }
    setActionBusy(rejectForId)
    setError(null)
    const res = await apiClient.rejectTprmVendorRequest(rejectForId, { reason })
    setActionBusy(null)
    if (res.error) {
      setError(res.error)
      return
    }
    setRejectForId(null)
    setRejectReason('')
    await load()
    onChanged?.()
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className="flex max-h-[85vh] flex-col gap-4 overflow-hidden sm:max-w-6xl"
          showCloseButton
        >
          <DialogHeader className="shrink-0">
            <DialogTitle>Vendor requests</DialogTitle>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
            {loading && <p className="text-sm text-muted-foreground">Loading…</p>}
            {error && !loading && (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            )}
            {!loading && rows.length === 0 && !error && (
              <p className="text-sm text-muted-foreground">No requests found.</p>
            )}
            {rows.length > 0 && (
              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full min-w-[720px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40">
                      {isInternalUser && (
                        <th className="px-3 py-2 text-left font-medium text-muted-foreground">Client org</th>
                      )}
                      <th className="px-3 py-2 text-left font-medium text-muted-foreground">Domain</th>
                      <th className="px-3 py-2 text-left font-medium text-muted-foreground">Requested</th>
                      <th className="px-3 py-2 text-left font-medium text-muted-foreground">Status</th>
                      <th className="px-3 py-2 text-left font-medium text-muted-foreground">Rejection reason</th>
                      {isInternalUser && (
                        <th className="sticky right-0 z-10 whitespace-nowrap bg-muted/95 px-3 py-2 text-left font-medium text-muted-foreground backdrop-blur-sm">
                          Actions
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id} className="border-b border-border/60">
                        {isInternalUser && (
                          <td className="px-3 py-2 text-foreground">
                            {r.clientOrganization?.brandName ?? `Org #${r.clientOrganizationId}`}
                          </td>
                        )}
                        <td className="px-3 py-2 font-mono text-xs">{r.requestedDomain}</td>
                        <td className="px-3 py-2 text-muted-foreground">
                          {r.createdAt ? new Date(r.createdAt).toLocaleString() : '—'}
                        </td>
                        <td className="px-3 py-2">{statusLabel(r.status)}</td>
                        <td className="max-w-[220px] px-3 py-2 text-muted-foreground">
                          {r.status === 'rejected' && r.rejectionReason ? r.rejectionReason : '—'}
                        </td>
                        {isInternalUser && (
                          <td className="sticky right-0 z-10 whitespace-nowrap bg-background px-3 py-2 shadow-[-8px_0_12px_-8px_rgba(0,0,0,0.25)]">
                            {r.status === 'pending' ? (
                              <div className="flex flex-nowrap gap-2">
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={actionBusy === r.id}
                                onClick={() => handleApprove(r.id)}
                              >
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={actionBusy === r.id}
                                onClick={() => {
                                  setRejectForId(r.id)
                                  setRejectReason('')
                                  setError(null)
                                }}
                              >
                                Reject
                              </Button>
                            </div>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                      )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <DialogFooter className="shrink-0 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={rejectForId != null} onOpenChange={(v) => !v && setRejectForId(null)}>
        <DialogContent className="sm:max-w-md" showCloseButton>
          <DialogHeader>
            <DialogTitle>Reject request</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="reject-reason">Reason (required)</Label>
            <Textarea
              id="reject-reason"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={4}
              placeholder="Explain why this vendor request is rejected."
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRejectForId(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={actionBusy != null}
              onClick={submitReject}
            >
              Reject request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
