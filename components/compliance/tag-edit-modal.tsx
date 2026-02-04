'use client'

import { useState, useEffect } from 'react'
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

interface ComplianceTagEditModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  vendorName?: string
  onSave: (tagsInput: string) => void
}

export function ComplianceTagEditModal({ open, onOpenChange, vendorName, onSave }: ComplianceTagEditModalProps) {
  const [tagsInput, setTagsInput] = useState('')

  useEffect(() => {
    if (!open) setTagsInput('')
  }, [open])

  const handleSave = () => {
    onSave(tagsInput)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px]" showCloseButton>
        <DialogHeader>
          <DialogTitle>Add Tags for {vendorName ?? 'Vendor'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="tags">Enter Tags (one per line)</Label>
            <Textarea
              id="tags"
              placeholder={`e.g.\nSaaS\nCritical\nPending Review`}
              rows={5}
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              className="resize-y"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave}>Add Tags</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
