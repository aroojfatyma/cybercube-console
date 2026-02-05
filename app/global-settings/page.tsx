"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Separator } from "@/components/ui/separator"
import {
  Mail,
  AtSign,
  Shield,
  Phone,
  Linkedin,
  Calendar,
  KeyRound,
  Lock,
  AlertCircle,
} from "lucide-react"
import { fetchWithAuth } from "@/lib/utils"

interface ProfileData {
  id: number
  firstname: string
  lastname: string
  username: string
  email: string
  userType: string
  status?: string
  phone?: string | null
  linkedin?: string | null
  mfaEnforced?: boolean
  isTotpEnabled?: boolean
  ssoOnly?: boolean
  firstLoginAt?: string | null
  roleInternal?: string | null
  inviteAccepted?: boolean
  createdAt?: string
  updatedAt?: string
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "—"
  try {
    const d = new Date(value)
    return d.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  } catch {
    return "—"
  }
}

function formatUserType(value: string): string {
  if (!value) return "—"
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
}

function getInitials(firstname: string, lastname: string, username: string): string {
  if (firstname && lastname) {
    return `${firstname[0]}${lastname[0]}`.toUpperCase()
  }
  if (firstname) return firstname.slice(0, 2).toUpperCase()
  if (username) return username.slice(0, 2).toUpperCase()
  return "?"
}

function ProfileField({
  icon: Icon,
  label,
  value,
  href,
}: {
  icon: React.ElementType
  label: string
  value: React.ReactNode
  href?: string
}) {
  return (
    <div className="flex gap-4 py-3 first:pt-0 last:pb-0">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted/60">
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        {href ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-medium text-primary hover:underline break-all"
          >
            {value}
          </a>
        ) : (
          <p className="text-sm font-medium text-foreground break-words">{value}</p>
        )}
      </div>
    </div>
  )
}

export default function GlobalSettingsProfilePage() {
  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        setError(null)
        const res = await fetchWithAuth("/api/proxy/auth/profile")
        if (!res.ok) {
          const text = await res.text()
          let msg = `Failed to load profile (${res.status})`
          try {
            const json = JSON.parse(text)
            if (json.message) msg = json.message
            else if (json.error) msg = json.error
          } catch {
            if (text) msg = text
          }
          throw new Error(msg)
        }
        const data = await res.json()
        if (!cancelled) setProfile(data)
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load profile")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [])

  if (loading) {
    return (
      <div className="space-y-6 min-w-0 w-full">
        <div>
          <Skeleton className="h-8 w-32 mb-2" />
          <Skeleton className="h-4 w-48" />
        </div>
        <Card className="overflow-hidden">
          <div className="bg-muted/30 px-6 py-8">
            <div className="flex items-center gap-4">
              <Skeleton className="h-20 w-20 rounded-full" />
              <div className="space-y-2">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-4 w-36" />
              </div>
            </div>
          </div>
          <CardContent className="p-6 space-y-6">
            <div>
              <Skeleton className="h-4 w-40 mb-4" />
              <div className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            </div>
            <Separator />
            <div>
              <Skeleton className="h-4 w-32 mb-4" />
              <div className="space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-6 min-w-0 w-full">
        <h1 className="text-xl font-semibold tracking-tight">Profile</h1>
        <Card className="border-amber-500/40 bg-amber-500/5">
          <CardContent className="flex gap-4 p-6">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500/20">
              <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">Could not load profile</p>
              <p className="text-sm text-muted-foreground">{error}</p>
              <p className="text-xs text-muted-foreground mt-2">
                Ensure you are logged in and your session is valid, then try again.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!profile) return null

  const fullName = [profile.firstname, profile.lastname].filter(Boolean).join(" ") || profile.username || "—"
  const initials = getInitials(profile.firstname, profile.lastname, profile.username)
  const linkedinUrl =
    profile.linkedin && profile.linkedin !== ""
      ? profile.linkedin.startsWith("http")
        ? profile.linkedin
        : `https://${profile.linkedin}`
      : undefined

  return (
    <div className="space-y-6 min-w-0 w-full">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Profile</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Your account details and security settings
        </p>
      </div>

      <Card className="overflow-hidden">
        {/* Profile header */}
        <div className="bg-gradient-to-b from-muted/50 to-muted/20 px-6 py-8 sm:px-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-8">
            <Avatar className="h-20 w-20 border-4 border-background shadow-sm">
              <AvatarFallback className="bg-primary/10 text-primary text-xl font-semibold">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="space-y-2 min-w-0">
              <h2 className="text-lg font-semibold truncate">{fullName}</h2>
              <p className="text-sm text-muted-foreground">
                {formatUserType(profile.userType)}
                {profile.roleInternal && (
                  <span className="text-muted-foreground/80">
                    {" · "}
                    {formatUserType(profile.roleInternal)}
                  </span>
                )}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {profile.status && (
                  <Badge variant="secondary" className="font-normal">
                    {formatUserType(profile.status)}
                  </Badge>
                )}
                <Badge
                  variant={profile.isTotpEnabled ? "default" : "outline"}
                  className="font-normal"
                >
                  {profile.isTotpEnabled ? "TOTP enabled" : "TOTP off"}
                </Badge>
                {profile.mfaEnforced && (
                  <Badge variant="outline" className="font-normal">
                    MFA enforced
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </div>

        <CardContent className="p-6 sm:p-8 space-y-0">
          {/* Personal information */}
          <section className="space-y-4">
            <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
              Personal information
            </h3>
            <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
              <div className="rounded-lg border bg-muted/10 p-4">
                <ProfileField icon={Mail} label="Email" value={profile.email || "—"} />
              </div>
              <div className="rounded-lg border bg-muted/10 p-4">
                <ProfileField icon={AtSign} label="Username" value={profile.username || "—"} />
              </div>
              {(profile.phone != null && profile.phone !== "") && (
                <div className="rounded-lg border bg-muted/10 p-4">
                  <ProfileField icon={Phone} label="Phone" value={profile.phone} />
                </div>
              )}
              {linkedinUrl && (
                <div className="rounded-lg border bg-muted/10 p-4">
                  <ProfileField
                    icon={Linkedin}
                    label="LinkedIn"
                    value={profile.linkedin!}
                    href={linkedinUrl}
                  />
                </div>
              )}
            </div>
          </section>

          <Separator className="my-8" />

          {/* Security */}
          <section className="space-y-4">
            <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
              Security
            </h3>
            <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
              <div className="rounded-lg border bg-muted/10 p-4">
                <ProfileField
                  icon={KeyRound}
                  label="Two-factor authentication (TOTP)"
                  value={profile.isTotpEnabled ? "Enabled" : "Not enabled"}
                />
              </div>
              <div className="rounded-lg border bg-muted/10 p-4">
                <ProfileField
                  icon={Lock}
                  label="MFA enforced"
                  value={profile.mfaEnforced ? "Yes" : "No"}
                />
              </div>
              {profile.ssoOnly && (
                <div className="rounded-lg border bg-muted/10 p-4">
                  <ProfileField icon={Shield} label="SSO only" value="Yes" />
                </div>
              )}
            </div>
          </section>

          {(profile.firstLoginAt != null || profile.createdAt != null || profile.updatedAt != null) && (
            <>
              <Separator className="my-8" />
              <section className="space-y-4">
                <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                  Activity
                </h3>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {profile.firstLoginAt != null && (
                    <div className="flex gap-3 rounded-lg border bg-muted/20 p-4">
                      <Calendar className="h-4 w-4 shrink-0 text-muted-foreground mt-0.5" />
                      <div>
                        <p className="text-xs font-medium text-muted-foreground">First login</p>
                        <p className="text-sm font-medium">{formatDate(profile.firstLoginAt)}</p>
                      </div>
                    </div>
                  )}
                  {profile.createdAt && (
                    <div className="flex gap-3 rounded-lg border bg-muted/20 p-4">
                      <Calendar className="h-4 w-4 shrink-0 text-muted-foreground mt-0.5" />
                      <div>
                        <p className="text-xs font-medium text-muted-foreground">Account created</p>
                        <p className="text-sm font-medium">{formatDate(profile.createdAt)}</p>
                      </div>
                    </div>
                  )}
                  {profile.updatedAt && (
                    <div className="flex gap-3 rounded-lg border bg-muted/20 p-4">
                      <Calendar className="h-4 w-4 shrink-0 text-muted-foreground mt-0.5" />
                      <div>
                        <p className="text-xs font-medium text-muted-foreground">Last updated</p>
                        <p className="text-sm font-medium">{formatDate(profile.updatedAt)}</p>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
