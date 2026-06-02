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
  const canToggleStatus = canManageUsers && !Number.isNaN(userId) && userId > 0

  return (
    <div className="flex items-center gap-1">
      <Button size="sm" variant="outline" className="bg-transparent" onClick={onView}>
        View
      </Button>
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
        <DropdownMenuContent align="end" className="min-w-[8.5rem]">
          <DropdownMenuItem onClick={onEdit}>
            <Pencil className="h-4 w-4" />
            Edit
          </DropdownMenuItem>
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
          {canToggleStatus ? (
            <DropdownMenuItem variant="destructive" onClick={onToggleDisable}>
              {isDeactivated ? "Enable" : "Disable"}
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
