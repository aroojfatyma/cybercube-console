"use client"

import { useEffect, useState } from "react"
import { useTheme } from "next-themes"
import Link from "next/link"
import { ChevronDown, LogOut, Settings, SlidersHorizontal, SunMoon } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

const themeOptions = [
  { value: "dark", label: "Dark" },
  { value: "cyber-light", label: "Light" },
  { value: "cyber-cube", label: "CUBE Theme" },
]

// Utility function to calculate user initials
function getUserInitials(user: any | null): string {
  if (!user) return "U"
  
  // Try first_name and last_name first (may exist in stored user data even if not in type)
  const firstName = user.first_name
  const lastName = user.last_name
  
  if (firstName && lastName) {
    return `${firstName[0]}${lastName[0]}`.toUpperCase()
  }
  if (firstName) {
    return firstName.substring(0, 2).toUpperCase()
  }
  if (lastName) {
    return lastName.substring(0, 2).toUpperCase()
  }
  
  // Fallback to username or email
  const name = user.username || user.email || ""
  if (name.includes("@")) {
    // Email: use first letter before @
    return name[0].toUpperCase()
  }
  if (name.length >= 2) {
    return name.substring(0, 2).toUpperCase()
  }
  return name.toUpperCase() || "U"
}

// Display name for header (first + last name, or username, or email)
function getDisplayName(user: any | null): string {
  if (!user) return "User"
  const firstName = user.first_name
  const lastName = user.last_name
  if (firstName && lastName) return `${firstName} ${lastName}`
  if (firstName) return firstName
  if (lastName) return lastName
  if (user.username) return user.username
  if (user.email) return user.email.split("@")[0] || user.email
  return "User"
}

// Human-readable role label
function getRoleLabel(role: string | undefined): string {
  if (!role) return "User"
  const normalized = role.toLowerCase()
  if (normalized.includes("admin")) return "Security Admin"
  if (normalized.includes("user")) return "User"
  return role
}

type ProfileMenuProps = {
  initials?: string
  /** Show avatar + name + role in trigger (for home page header) */
  triggerVariant?: "avatar" | "full"
  /** Hide Settings link (e.g. on home page where it's in the header) */
  hideGlobalSettings?: boolean
}

export function ProfileMenu({ initials: propInitials, triggerVariant = "avatar", hideGlobalSettings = false }: ProfileMenuProps) {
  const { theme, setTheme } = useTheme()
  const { logout, user } = useAuth()
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])

  // Initialize userInitials synchronously from localStorage to avoid hydration errors
  const getInitialUserInitials = (): string => {
    if (propInitials) return propInitials
    if (typeof window === 'undefined') return "U"
    try {
      const savedUser = localStorage.getItem('cybercube_user')
      if (savedUser) {
        const userData = JSON.parse(savedUser)
        return getUserInitials(userData)
      }
    } catch (error) {
      // Ignore errors
    }
    return "U"
  }

  const [userInitials, setUserInitials] = useState(getInitialUserInitials)

  // Update userInitials when user or propInitials changes
  useEffect(() => {
    if (propInitials) {
      setUserInitials(propInitials)
    } else {
      setUserInitials(getUserInitials(user))
    }
  }, [propInitials, user])

  const displayName = getDisplayName(user)
  const roleLabel = getRoleLabel(user?.role)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={
            triggerVariant === "full"
              ? "flex min-w-[132px] sm:min-w-[160px] items-center justify-between gap-2.5 rounded-full border border-border/50 bg-secondary py-0.5 pl-4 pr-2.5 sm:pr-3.5 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              : "rounded-full border border-border bg-card/90 ring-1 ring-border/60 transition-colors hover:bg-accent/50 hover:ring-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          }
          aria-label="Open profile menu"
        >
          <Avatar className={triggerVariant === "full" ? "size-7 shrink-0" : "size-8"}>
            <AvatarFallback
              className={triggerVariant === "full" ? "bg-primary text-primary-foreground text-xs font-bold" : "bg-primary/20 text-primary text-xs font-semibold"}
              suppressHydrationWarning
            >
              {userInitials}
            </AvatarFallback>
          </Avatar>
          {triggerVariant === "full" && (
            <div className="hidden min-w-0 flex-1 flex flex-col justify-center text-left sm:flex">
              <p className="truncate w-full text-sm font-semibold text-foreground">{displayName}</p>
              <p className="truncate w-full text-xs text-muted-foreground">{roleLabel}</p>
            </div>
          )}
          {triggerVariant === "full" && <ChevronDown className="h-4 w-4 shrink-0 text-foreground/80" />}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel>Profile</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
          <SunMoon className="h-3.5 w-3.5" />
          Theme
        </DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={mounted ? theme : undefined}
          onValueChange={(value) => setTheme(value)}
        >
          {themeOptions.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem>
          <Settings className="h-4 w-4" />
          Account settings
        </DropdownMenuItem>
        {!hideGlobalSettings && (
          <DropdownMenuItem asChild>
            <Link href="/global-settings" className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4" />
              Settings
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={logout}>
          <LogOut className="h-4 w-4" />
          Logout
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
