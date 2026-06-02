"use client"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { getUserDisplayName, getUserInitials, type UserDisplayFields } from "@/lib/user-display"
import { getUserPhoneDisplay } from "@/components/user/user-professional-info"
import { cn } from "@/lib/utils"

type UserIdentityCellProps = {
  user: UserDisplayFields & {
    position?: string | null
    phone?: string | null
    phoneCountryCode?: string | null
    phoneNumber?: string | null
  }
  className?: string
}

export function UserIdentityCell({ user, className }: UserIdentityCellProps) {
  const userName = getUserDisplayName(user)
  const initials = getUserInitials(user)

  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      <Avatar className="h-10 w-10 shrink-0 border-0">
        <AvatarFallback className="rounded-full bg-primary text-sm font-semibold text-primary-foreground">
          {initials}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-foreground">{userName}</p>
        {user.position?.trim() ? (
          <p className="truncate text-xs text-muted-foreground">{user.position.trim()}</p>
        ) : null}
        <p className="truncate text-xs text-muted-foreground">{user.email?.trim() || "N/A"}</p>
        {getUserPhoneDisplay(user) !== "—" ? (
          <p className="truncate text-[11px] text-muted-foreground/80">{getUserPhoneDisplay(user)}</p>
        ) : null}
      </div>
    </div>
  )
}
