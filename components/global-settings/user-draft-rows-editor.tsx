"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { WizardUserDraft } from "@/lib/user-management-utils"
import { Plus, Trash2 } from "lucide-react"

interface UserDraftRowsEditorProps {
  rows: WizardUserDraft[]
  onChange: (rows: WizardUserDraft[]) => void
  phoneCountryOptions: { countryCode: string; value: string; label: string }[]
  /** When true, phone fields are optional (admin invite). */
  phoneOptional?: boolean
  minRows?: number
}

export function UserDraftRowsEditor({
  rows,
  onChange,
  phoneCountryOptions,
  phoneOptional = true,
  minRows = 1,
}: UserDraftRowsEditorProps) {
  const updateRow = (id: string, patch: Partial<WizardUserDraft>) => {
    onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)))
  }

  const removeRow = (id: string) => {
    if (rows.length <= minRows) return
    onChange(rows.filter((row) => row.id !== id))
  }

  const addRow = () => {
    const template = rows[rows.length - 1]
    onChange([
      ...rows,
      {
        id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `row-${Date.now()}`,
        fullName: '',
        email: '',
        phoneCountryCode: template?.phoneCountryCode ?? '+1',
        phoneNumber: '',
        position: '',
        role: template?.role ?? 'View-Only',
      },
    ])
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
              <div className="flex gap-2">
                <Select
                  value={row.phoneCountryCode}
                  onValueChange={(value) => updateRow(row.id, { phoneCountryCode: value })}
                >
                  <SelectTrigger className="w-[140px]">
                    <SelectValue placeholder="Code" />
                  </SelectTrigger>
                  <SelectContent className="max-h-[280px]">
                    {phoneCountryOptions.map((opt) => (
                      <SelectItem key={opt.countryCode} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  className="flex-1"
                  value={row.phoneNumber}
                  onChange={(e) => updateRow(row.id, { phoneNumber: e.target.value })}
                  placeholder="555 012 1000"
                />
              </div>
            </div>
            <Input
              value={row.position}
              onChange={(e) => updateRow(row.id, { position: e.target.value })}
              placeholder="Position / job title (optional)"
              className="md:col-span-2"
            />
          </div>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-9 w-9 bg-transparent"
        onClick={addRow}
        aria-label="Add row"
      >
        <Plus className="h-4 w-4" />
      </Button>
    </div>
  )
}
