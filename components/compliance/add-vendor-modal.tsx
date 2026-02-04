'use client'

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

interface ComplianceAddVendorModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ComplianceAddVendorModal({ open, onOpenChange }: ComplianceAddVendorModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]" showCloseButton>
        <DialogHeader>
          <DialogTitle>Add New Vendor</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="domains">
              Domains / Company URLs <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="domains"
              placeholder="e.g. example.com&#10;openai.com"
              rows={5}
              className="resize-y min-h-[100px]"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button>Request</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
