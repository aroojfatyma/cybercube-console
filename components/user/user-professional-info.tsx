"use client"

import type { ElementType, ReactNode } from "react"
import { Briefcase, Phone } from "lucide-react"
import { formatPhoneDisplay } from "@/lib/user-management-utils"

export type UserProfessionalFields = {
  position?: string | null
  phone?: string | null
  phoneCountryCode?: string | null
  phoneNumber?: string | null
}

export function getUserPhoneDisplay(user: UserProfessionalFields): string {
  return formatPhoneDisplay(
    user.phoneCountryCode?.trim() ?? "",
    user.phoneNumber?.trim() ?? "",
    user.phone,
  )
}

export function getUserPositionDisplay(user: UserProfessionalFields): string {
  const position = user.position?.trim()
  return position || "—"
}

type UserProfessionalInfoGridProps = {
  user: UserProfessionalFields
  /** When true, uses compact label/value rows (dialog). When false, uses profile field cards. */
  variant?: "grid" | "fields"
  FieldComponent?: React.ComponentType<{
    icon: ElementType
    label: string
    value: ReactNode
  }>
}

function DefaultRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="text-sm font-medium text-foreground">{value}</p>
    </div>
  )
}

export function UserProfessionalInfoGrid({
  user,
  variant = "grid",
  FieldComponent,
}: UserProfessionalInfoGridProps) {
  const position = getUserPositionDisplay(user)
  const phone = getUserPhoneDisplay(user)

  if (variant === "fields" && FieldComponent) {
    return (
      <>
        <FieldComponent icon={Briefcase} label="Position / job title" value={position} />
        <FieldComponent icon={Phone} label="Phone number" value={phone} />
      </>
    )
  }

  return (
    <>
      <DefaultRow label="Position / job title" value={position} />
      <DefaultRow label="Phone number" value={phone} />
    </>
  )
}
