"use client"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { AlertTriangle, Loader2, Mail } from "lucide-react"
import { cn } from "@/lib/utils"

interface DeleteConfirmationModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => Promise<void> | void
  title?: string
  description?: string
  itemName?: string
  isLoading?: boolean
  error?: string | null
  confirmLabel?: string
  loadingLabel?: string
  /** Destructive (default) for delete/disable; default for neutral confirmations like resend invite. */
  confirmVariant?: "destructive" | "default"
}

export function DeleteConfirmationModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  itemName,
  isLoading = false,
  error = null,
  confirmLabel = "Delete",
  loadingLabel = "Deleting...",
  confirmVariant = "destructive",
}: DeleteConfirmationModalProps) {
  const isDestructive = confirmVariant === "destructive"
  const handleConfirm = async () => {
    try {
      await onConfirm()
    } catch (error) {
      // Error handling is done in the parent component
      console.error('Delete confirmation error:', error)
    }
  }

  const defaultTitle = title || "Are you sure?"
  const defaultDescription = description || `This action cannot be undone. This will permanently delete ${itemName ? `"${itemName}"` : "this item"} and remove all associated data.`

  return (
    <AlertDialog open={isOpen} onOpenChange={onClose}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="flex items-center gap-3">
            <div
              className={cn(
                "flex h-10 w-10 items-center justify-center rounded-full",
                isDestructive ? "bg-destructive/10" : "bg-primary/10",
              )}
            >
              {isDestructive ? (
                <AlertTriangle className="h-5 w-5 text-destructive" />
              ) : (
                <Mail className="h-5 w-5 text-primary" />
              )}
            </div>
            <AlertDialogTitle>{defaultTitle}</AlertDialogTitle>
          </div>
          <AlertDialogDescription className="pt-2">
            {defaultDescription}
          </AlertDialogDescription>
        </AlertDialogHeader>
        
        {error && (
          <div className="mt-4 p-3 bg-destructive/10 border border-destructive/20 rounded-md">
            <p className="text-sm text-destructive">{error}</p>
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading} onClick={onClose}>
            Cancel
          </AlertDialogCancel>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={isLoading}
            variant={isDestructive ? "destructive" : "default"}
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {loadingLabel}
              </>
            ) : (
              confirmLabel
            )}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

