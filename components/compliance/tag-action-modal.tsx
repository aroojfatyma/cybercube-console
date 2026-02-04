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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export interface TagData {
  vendorId: number
  index: number
  text: string
}

interface ComplianceTagActionModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tagData: TagData | null
  onUpdate: (tagData: TagData, newText: string) => void
  onDelete: (tagData: TagData) => void
}

export function ComplianceTagActionModal({
  open,
  onOpenChange,
  tagData,
  onUpdate,
  onDelete,
}: ComplianceTagActionModalProps) {
  const [tagText, setTagText] = useState('')

  useEffect(() => {
    if (tagData) setTagText(tagData.text)
  }, [tagData])

  if (!tagData) return null

  const handleUpdate = () => {
    if (!tagText.trim()) return
    onUpdate(tagData, tagText.trim())
    onOpenChange(false)
  }

  const handleDelete = () => {
    onDelete(tagData)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[350px]" showCloseButton>
        <DialogHeader>
          <DialogTitle>Edit Tag</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="tag-name">Tag Name</Label>
            <Input
              id="tag-name"
              value={tagText}
              onChange={(e) => setTagText(e.target.value)}
              autoFocus
            />
          </div>
        </div>
        <DialogFooter className="flex justify-between sm:justify-between">
          <Button variant="destructive" onClick={handleDelete}>
            Delete
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={handleUpdate}>Update</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
