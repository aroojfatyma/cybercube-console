"use client"

import { useEffect, useState } from "react"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Mail,
  AtSign,
  Shield,
  ShieldCheck,
  Phone,
  Linkedin,
  Calendar,
  KeyRound,
  Lock,
  AlertCircle,
  User,
  Clock,
  Briefcase,
} from "lucide-react"
import { fetchWithAuth } from "@/lib/utils"
import { getUserPhoneDisplay, getUserPositionDisplay } from "@/components/user/user-professional-info"

interface ProfileData {
  id: number
  firstname: string
  lastname: string
  username: string
  email: string
  userType: string
  status?: string
  phone?: string | null
  phoneCountryCode?: string | null
  phoneNumber?: string | null
  position?: string | null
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
    <div className="flex items-start gap-3 rounded-xl border border-border/70 bg-secondary/30 p-4">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/10">
        <Icon className="h-4 w-4 text-primary" />
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        {href ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-medium text-foreground hover:text-primary hover:underline break-all"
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

function ProfileSection({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="space-y-4">
      <h3 className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
        {title}
      </h3>
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">{children}</div>
    </section>
  )
}

function PageHeader() {
  return (
    <header className="flex items-start gap-4">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-transparent">
        <User className="h-5 w-5 text-foreground/90 stroke-[1.5]" />
      </div>
      <div className="min-w-0 pt-0.5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Profile</h1>
        <p className="text-sm text-muted-foreground mt-1 max-w-xl">
        Your account details and security settings
        </p>
      </div>
    </header>
  )
}

function StatusIndicatorBox({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-primary/35 bg-secondary/60 px-3.5 py-2">
      {children}
      <span className="text-sm text-muted-foreground whitespace-nowrap">{label}</span>
    </div>
  )
}

function SecurityStatusBox({
  icon: Icon,
  label,
}: {
  icon: React.ElementType
  label: string
}) {
  return (
    <StatusIndicatorBox label={label}>
      <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden />
    </StatusIndicatorBox>
  )
}

function ProfileSummaryCard({
  fullName,
  initials,
  roleLine,
  positionLine,
  status,
  isActiveStatus,
  isTotpEnabled,
  mfaEnforced,
}: {
  fullName: string
  initials: string
  roleLine: string
  positionLine?: string
  status?: string
  isActiveStatus: boolean
  isTotpEnabled?: boolean
  mfaEnforced?: boolean
}) {
  const showStatus = Boolean(status)
  const showTotp = Boolean(isTotpEnabled)
  const showMfa = Boolean(mfaEnforced)
  const hasIndicators = showStatus || showTotp || showMfa

  return (
    <div className="relative overflow-hidden rounded-xl border border-primary/25 bg-card px-5 py-5 sm:px-6 sm:py-6">
      <span
        className="pointer-events-none absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full bg-primary shadow-[0_0_12px_hsl(var(--primary)/0.45)]"
        aria-hidden
      />
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div className="flex min-w-0 items-center gap-4 sm:gap-5">
          <div
            className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full border-2 border-primary/50 bg-secondary/80 text-xl font-bold text-foreground"
            aria-hidden
          >
            {initials}
          </div>
          <div className="min-w-0 space-y-1">
            <h2 className="text-lg font-semibold text-foreground truncate sm:text-xl">
              {fullName}
            </h2>
            {positionLine ? (
              <p className="text-sm text-foreground/90 truncate">{positionLine}</p>
            ) : null}
            <p className="text-sm text-muted-foreground truncate">{roleLine}</p>
          </div>
        </div>

        {hasIndicators && (
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 sm:shrink-0 sm:justify-end">
            {showStatus && (
              <StatusIndicatorBox label={formatUserType(status!)}>
                {isActiveStatus ? (
                  <span
                    className="h-2 w-2 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]"
                    aria-hidden
                  />
                ) : (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-muted-foreground/50" aria-hidden />
                )}
              </StatusIndicatorBox>
            )}
            {showTotp && <SecurityStatusBox icon={ShieldCheck} label="TOTP" />}
            {showMfa && <SecurityStatusBox icon={Lock} label="MFA" />}
          </div>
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
    return () => {
      cancelled = true
    }
  }, [])

  if (loading) {
    return (
      <div className="space-y-6 min-w-0 w-full">
        <div className="flex items-start gap-4">
          <Skeleton className="h-11 w-11 rounded-full shrink-0" />
          <div className="space-y-2 flex-1 pt-0.5">
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-4 w-full max-w-lg" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-xl border border-primary/20 bg-card px-5 py-5 sm:px-6 sm:py-6">
          <span
            className="pointer-events-none absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full bg-primary/60"
            aria-hidden
          />
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <Skeleton className="h-[72px] w-[72px] rounded-full shrink-0" />
              <div className="space-y-2">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-4 w-36" />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Skeleton className="h-9 w-[76px] rounded-lg" />
              <Skeleton className="h-9 w-[72px] rounded-lg" />
              <Skeleton className="h-9 w-[68px] rounded-lg" />
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-primary/20 bg-card p-6 sm:p-8 space-y-10">
          {[1, 2, 3].map((section) => (
            <div key={section} className="space-y-4">
              <Skeleton className="h-3 w-40" />
              <div className="grid gap-4 sm:grid-cols-2">
                <Skeleton className="h-[72px] rounded-xl" />
                <Skeleton className="h-[72px] rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-6 min-w-0 w-full">
        <PageHeader />
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-6">
          <div className="flex gap-4">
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
          </div>
        </div>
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
  const isActiveStatus =
    profile.status != null && profile.status.toLowerCase() === "active"

  const roleParts = [formatUserType(profile.userType)]
  if (profile.roleInternal) roleParts.push(formatUserType(profile.roleInternal))
  const roleLine = roleParts.join(" · ")
  const positionLine = profile.position?.trim() || undefined
  const phoneDisplay = getUserPhoneDisplay(profile)
  const positionDisplay = getUserPositionDisplay(profile)

  return (
    <div className="space-y-6 min-w-0 w-full">
      <PageHeader />

      <ProfileSummaryCard
        fullName={fullName}
        initials={initials}
        roleLine={roleLine}
        positionLine={positionLine}
        status={profile.status}
        isActiveStatus={isActiveStatus}
        isTotpEnabled={profile.isTotpEnabled}
        mfaEnforced={profile.mfaEnforced}
      />

      <div className="rounded-xl border border-primary/25 bg-card p-6 sm:p-8 space-y-10">
        <ProfileSection title="Personal information">
          <ProfileField icon={Mail} label="Email" value={profile.email || "—"} />
          <ProfileField icon={AtSign} label="Username" value={profile.username || "—"} />
          {linkedinUrl && (
            <ProfileField
              icon={Linkedin}
              label="LinkedIn"
              value={profile.linkedin!}
              href={linkedinUrl}
            />
          )}
        </ProfileSection>

        <ProfileSection title="Professional information">
          <ProfileField icon={Briefcase} label="Position / job title" value={positionDisplay} />
          <ProfileField icon={Phone} label="Phone number" value={phoneDisplay} />
        </ProfileSection>

        <ProfileSection title="Security">
          <ProfileField
            icon={KeyRound}
            label="Two-factor authentication (TOTP)"
            value={profile.isTotpEnabled ? "Enabled" : "Not enabled"}
          />
          <ProfileField
            icon={Shield}
            label="MFA enforced"
            value={profile.mfaEnforced ? "Yes" : "No"}
          />
          {profile.ssoOnly && (
            <ProfileField icon={Shield} label="SSO only" value="Yes" />
          )}
        </ProfileSection>

        {(profile.firstLoginAt != null || profile.createdAt != null || profile.updatedAt != null) && (
          <ProfileSection title="Activity">
            {profile.firstLoginAt != null && (
              <ProfileField
                icon={Calendar}
                label="First login"
                value={formatDate(profile.firstLoginAt)}
              />
            )}
            {profile.createdAt && (
              <ProfileField
                icon={Clock}
                label="Account created"
                value={formatDate(profile.createdAt)}
              />
            )}
            {profile.updatedAt && (
              <ProfileField
                icon={Calendar}
                label="Last updated"
                value={formatDate(profile.updatedAt)}
              />
            )}
          </ProfileSection>
        )}
      </div>
    </div>
  )
}
