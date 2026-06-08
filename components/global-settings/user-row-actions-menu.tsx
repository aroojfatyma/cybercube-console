"use client"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Loader2, MoreHorizontal } from "lucide-react"

export interface UserRowActionsMenuProps {
  onView: () => void
  onEdit: () => void
  onResendInvite?: () => void
  showResendInvite?: boolean
  resendInviteLoading?: boolean
  onDisable?: () => void
  disableLabel?: string
  showDisable?: boolean
}

export function UserRowActionsMenu({
  onView,
  onEdit,
  onResendInvite,
  showResendInvite = false,
  resendInviteLoading = false,
  onDisable,
  disableLabel = "Disable",
  showDisable = false,
}: UserRowActionsMenuProps) {
  const hasDestructiveSection = showResendInvite || showDisable

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="User actions">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onClick={onView}>View</DropdownMenuItem>
        <DropdownMenuItem onClick={onEdit}>Edit</DropdownMenuItem>
        {hasDestructiveSection ? (
          <>
            <DropdownMenuSeparator />
            {showResendInvite && onResendInvite ? (
              <DropdownMenuItem
                onClick={onResendInvite}
                disabled={resendInviteLoading}
              >
                {resendInviteLoading ? (
                  <>
                    <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                    Sending…
                  </>
                ) : (
                  "Resend invitation"
                )}
              </DropdownMenuItem>
            ) : null}
            {showDisable && onDisable ? (
              <DropdownMenuItem
                onClick={onDisable}
                className="text-destructive focus:text-destructive"
              >
                {disableLabel}
              </DropdownMenuItem>
            ) : null}
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
