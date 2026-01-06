"use client"

import { useEffect, useState, useMemo } from "react"
import { useTheme } from "next-themes"
import Link from "next/link"
import { LogOut, Settings, SlidersHorizontal, SunMoon } from "lucide-react"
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

type ProfileMenuProps = {
  initials?: string
}

export function ProfileMenu({ initials: propInitials }: ProfileMenuProps) {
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

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="rounded-full ring-1 ring-border/60 transition hover:ring-border"
          aria-label="Open profile menu"
        >
          <Avatar className="size-8">
            <AvatarFallback className="text-xs font-semibold" suppressHydrationWarning>{userInitials}</AvatarFallback>
          </Avatar>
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
        <DropdownMenuItem asChild>
          <Link href="/global-settings" className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4" />
            Global Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={logout}>
          <LogOut className="h-4 w-4" />
          Logout
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
