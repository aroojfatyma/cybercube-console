'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { VendorRequestsTableSkeleton } from '@/components/tprm/vendor-risk-skeletons'
import { apiClient } from '@/lib/api-client'
import type { TprmVendorRequest } from '@/lib/tprm-types'
import { toast } from 'sonner'

export interface TprmVendorRequestsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /**
   * Scope to these client org numeric ids (comma-separated on the API). Omit when header is “All organizations”
   * so the list includes every org you can access (same idea as dashboard org filter).
   */
  clientOrganizationIds?: number[]
  isInternalUser: boolean
  canApproveVendorRequests?: boolean
  /** Called after approve/reject succeeds — refetch parent (dashboard / vendors) here. May be async. */
  onChanged?: () => void | Promise<void>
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
  clientOrganizationIds,
  isInternalUser,
  canApproveVendorRequests = false,
  onChanged,
}: TprmVendorRequestsDialogProps) {
  const canReviewRequests = isInternalUser && canApproveVendorRequests
  const [rows, setRows] = useState<TprmVendorRequest[]>([])
  const [loading, setLoading] = useState(false)
  const [listLoadFailed, setListLoadFailed] = useState(false)
  const [rejectForId, setRejectForId] = useState<number | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [actionBusy, setActionBusy] = useState<number | null>(null)

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    const silent = opts?.silent === true
    if (!silent) {
      setLoading(true)
      setListLoadFailed(false)
    }
    const res = await apiClient.getTprmVendorRequests(
      clientOrganizationIds?.length ? clientOrganizationIds : undefined,
    )
    if (!silent) setLoading(false)
    if (res.error) {
      toast.error(res.error, { id: 'tprm-vendor-requests-load' })
      setListLoadFailed(true)
      setRows([])
      return
    }
    setListLoadFailed(false)
    toast.dismiss('tprm-vendor-requests-load')
    setRows(Array.isArray(res.data) ? res.data : [])
  }, [clientOrganizationIds])

  useEffect(() => {
    if (!open) return
    load()
  }, [open, load])

  const handleApprove = async (id: number) => {
    setActionBusy(id)
    const res = await apiClient.approveTprmVendorRequest(id)
    setActionBusy(null)
    if (res.error) {
      toast.error(res.error)
      return
    }
    toast.success('Request approved', { id: 'tprm-vendor-request-approve' })
    await Promise.all([
      load({ silent: true }),
      Promise.resolve(onChanged?.()).then(() => undefined),
    ])
  }

  const submitReject = async () => {
    if (rejectForId == null) return
    const reason = rejectReason.trim()
    if (!reason) {
      toast.error('Rejection reason is required.')
      return
    }
    setActionBusy(rejectForId)
    const res = await apiClient.rejectTprmVendorRequest(rejectForId, { reason })
    setActionBusy(null)
    if (res.error) {
      toast.error(res.error)
      return
    }
    toast.success('Request rejected', { id: 'tprm-vendor-request-reject' })
    setRejectForId(null)
    setRejectReason('')
    await Promise.all([
      load({ silent: true }),
      Promise.resolve(onChanged?.()).then(() => undefined),
    ])
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className="flex max-h-[90vh] flex-col gap-4 overflow-hidden p-6 sm:p-8 sm:max-w-[min(1400px,calc(100vw-2rem))]"
          showCloseButton
        >
          <DialogHeader className="shrink-0 space-y-1.5">
            <DialogTitle className="text-xl">Vendor requests</DialogTitle>
            <DialogDescription className="text-pretty">
              {isInternalUser
                ? 'Review pending requests or see history for all organizations you can access.'
                : 'Track domains you submitted and their approval status.'}
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
            {loading && <VendorRequestsTableSkeleton showClientColumn={isInternalUser} />}
            {!loading && rows.length === 0 && !listLoadFailed && (
              <p className="text-sm text-muted-foreground">No requests found.</p>
            )}
            {!loading && listLoadFailed && (
              <p className="text-sm text-muted-foreground">Unable to load requests.</p>
            )}
            {rows.length > 0 && (
              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full min-w-[800px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40">
                      {isInternalUser && (
                        <th className="px-3 py-2 text-left font-medium text-muted-foreground">Client org</th>
                      )}
                      <th className="px-3 py-2 text-left font-medium text-muted-foreground">Domain</th>
                      <th className="px-3 py-2 text-left font-medium text-muted-foreground">Requested</th>
                      <th className="px-3 py-2 text-left font-medium text-muted-foreground">Status</th>
                      <th className="px-3 py-2 text-left font-medium text-muted-foreground">Rejection reason</th>
                      {canReviewRequests && (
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
                        <td className="max-w-xs min-w-[12rem] px-3 py-2 text-muted-foreground sm:max-w-md">
                          {r.status === 'rejected' && r.rejectionReason ? r.rejectionReason : '—'}
                        </td>
                        {canReviewRequests && (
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
        <DialogContent className="sm:max-w-lg" showCloseButton>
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
