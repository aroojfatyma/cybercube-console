"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PhoneNumberField } from "@/components/phone-country-code-input"
import {
  DEFAULT_PHONE_COUNTRY_CODE,
  createWizardUserDraft,
  type WizardUserDraft,
} from "@/lib/user-management-utils"
import type { PhoneCountryOption } from "@/lib/phone-utils"
import { cn } from "@/lib/utils"
import { Trash2, UserPlus } from "lucide-react"

interface UserDraftRowsEditorProps {
  rows: WizardUserDraft[]
  onChange: (rows: WizardUserDraft[]) => void
  phoneCountryOptions: PhoneCountryOption[]
  /** When true, phone fields are optional (admin invite). */
  phoneOptional?: boolean
  minRows?: number
  /** When set, caps how many user rows can be added (e.g. subscription seat limit). */
  maxRows?: number
  audience?: "internal" | "client"
  /** Optional content rendered inside each user row box (e.g. Email OTP toggle). */
  rowFooter?: (row: WizardUserDraft, index: number) => React.ReactNode
}

export function UserDraftRowsEditor({
  rows,
  onChange,
  phoneCountryOptions,
  phoneOptional = true,
  minRows = 1,
  maxRows,
  audience = "internal",
  rowFooter,
}: UserDraftRowsEditorProps) {
  const atRowCap = maxRows != null && rows.length >= maxRows
  const updateRow = (id: string, patch: Partial<WizardUserDraft>) => {
    onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)))
  }

  const removeRow = (id: string) => {
    if (rows.length <= minRows) return
    onChange(rows.filter((row) => row.id !== id))
  }

  const addRow = () => {
    if (atRowCap) return
    const template = rows[rows.length - 1]
    const defaultRole = template?.role ?? (audience === "client" ? "View-Only" : "Security Analyst")
    onChange([...rows, createWizardUserDraft(defaultRole, audience)])
  }

  return (
    <div className="space-y-3">
      {rows.map((row, index) => (
        <div
          key={row.id}
          className="space-y-3 rounded-lg border border-border/80 bg-muted/10 p-3"
        >
          {rows.length > 1 ? (
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                User {index + 1}
              </p>
              {rows.length > minRows ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground hover:text-destructive"
                  onClick={() => removeRow(row.id)}
                  aria-label="Remove user row"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              ) : null}
            </div>
          ) : null}
          <div className="grid gap-3 md:grid-cols-2">
            <Input
              value={row.fullName}
              onChange={(e) => updateRow(row.id, { fullName: e.target.value })}
              placeholder="Full name"
            />
            <Input
              value={row.email}
              onChange={(e) => updateRow(row.id, { email: e.target.value })}
              placeholder="Email"
              type="email"
            />
            <div className="space-y-1 md:col-span-2">
              <p className="text-xs text-muted-foreground">
                Phone {phoneOptional ? '(optional)' : <span className="text-destructive">*</span>}
              </p>
              <PhoneNumberField
                className="max-w-none"
                countryCode={row.phoneCountryCode}
                phoneNumber={row.phoneNumber}
                onCountryCodeChange={(value) => updateRow(row.id, { phoneCountryCode: value })}
                onPhoneNumberChange={(value) => updateRow(row.id, { phoneNumber: value })}
                options={phoneCountryOptions}
                phonePlaceholder="555 012 1000"
              />
            </div>
            <Input
              value={row.position}
              onChange={(e) => updateRow(row.id, { position: e.target.value })}
              placeholder="Position / job title (optional)"
              className="md:col-span-2"
            />
            {rowFooter ? rowFooter(row, index) : null}
          </div>
        </div>
      ))}
      <button
        type="button"
        onClick={addRow}
        disabled={atRowCap}
        className={cn(
          "group flex w-full items-center gap-3 rounded-lg border border-dashed border-border",
          "bg-muted/15 px-4 py-3 text-left transition-colors",
          "hover:border-primary/50 hover:bg-primary/5",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          atRowCap && "cursor-not-allowed opacity-60 hover:border-border hover:bg-muted/15",
        )}
      >
        <span
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border",
            "bg-background text-muted-foreground transition-colors",
            "group-hover:border-primary/40 group-hover:bg-primary/10 group-hover:text-primary",
          )}
        >
          <UserPlus className="h-4 w-4" strokeWidth={2} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-foreground">Add another user</span>
          <span className="block text-xs text-muted-foreground">
            {atRowCap
              ? maxRows === 1
                ? "Only 1 seat available for this subscription"
                : `Seat limit reached (${maxRows} users max)`
              : rows.length === 1
                ? "Invite more than one user at a time"
                : `${rows.length} users added — tap to add another`}
          </span>
        </span>
      </button>
    </div>
  )
}
