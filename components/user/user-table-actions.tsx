"use client"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { getUserDisplayName, type UserDisplayFields } from "@/lib/user-display"
import { Loader2, MoreVertical, Pencil } from "lucide-react"

type UserTableActionsProps = {
  user: UserDisplayFields & { id?: number | string; status?: string }
  canManageUsers: boolean
  canEditUsers?: boolean
  canToggleDisable?: boolean
  isDeactivated: boolean
  onView: () => void
  onEdit: () => void
  onToggleDisable: () => void
  showResendInvite?: boolean
  onResendInvite?: () => void
  resendInviteLoading?: boolean
}

export function UserTableActions({
  user,
  canManageUsers,
  canEditUsers,
  canToggleDisable,
  isDeactivated,
  onView,
  onEdit,
  onToggleDisable,
  showResendInvite = false,
  onResendInvite,
  resendInviteLoading = false,
}: UserTableActionsProps) {
  const userLabel = getUserDisplayName(user)
  const userId = user.id != null ? Number(user.id) : NaN
  const canEdit = canEditUsers ?? canManageUsers
  const canDisable =
    (canToggleDisable ?? canManageUsers) && !Number.isNaN(userId) && userId > 0
  const hasMenuItems = canEdit || showResendInvite || canDisable

  return (
    <div className="flex items-center justify-center gap-0.5">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-7 rounded-full border border-border/70 bg-muted/40 px-3.5 text-xs font-medium text-white shadow-none transition-colors duration-200 hover:!border-white/50 hover:!bg-white/15 hover:!text-white"
        onClick={onView}
        aria-label={`View ${userLabel}`}
      >
        View
      </Button>
      {hasMenuItems ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
              aria-label={`More actions for ${userLabel}`}
            >
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-[9.5rem]">
            {canEdit ? (
              <DropdownMenuItem onClick={onEdit}>
                <Pencil className="h-4 w-4" />
                Edit
              </DropdownMenuItem>
            ) : null}
            {showResendInvite && onResendInvite ? (
              <DropdownMenuItem onClick={onResendInvite} disabled={resendInviteLoading}>
                {resendInviteLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Sending…
                  </>
                ) : (
                  "Resend invitation"
                )}
              </DropdownMenuItem>
            ) : null}
            {canDisable ? (
              <DropdownMenuItem variant="destructive" onClick={onToggleDisable}>
                {isDeactivated ? "Enable" : "Disable"}
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  )
}
