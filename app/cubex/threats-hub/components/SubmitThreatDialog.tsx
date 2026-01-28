"use client"

import { useMemo, useState } from "react"
import { Loader2, Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { apiClient } from "@/lib/api-client"
import { isValidEmail, isValidUrl } from "@/app/cubex/workspace/utils/finding-validators"

export type OrganizationOption = { id: string; name: string }

function normalizeThreatIndicatorInput(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null

  // Allow submitting email, domain, or URL.
  // - Emails are kept as-is
  // - Domains/URLs without protocol are defaulted to https://
  if (isValidEmail(trimmed)) return trimmed
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed
  return `https://${trimmed}`
}

function isValidIndicator(raw: string): boolean {
  const trimmed = raw.trim()
  if (!trimmed) return false
  return isValidEmail(trimmed) || isValidUrl(trimmed)
}

export function SubmitThreatDialog({ organizationOptions }: { organizationOptions: OrganizationOption[] }) {
  const { selectedOrganizations } = useThreatHubUI()

  const selectedOrgIdFromContext = selectedOrganizations.length === 1 ? selectedOrganizations[0] : null
  const selectedOrgNameFromContext = useMemo(() => {
    if (!selectedOrgIdFromContext) return null
    return organizationOptions.find((o) => o.id === selectedOrgIdFromContext)?.name ?? null
  }, [organizationOptions, selectedOrgIdFromContext])

  const [open, setOpen] = useState(false)
  const [url, setUrl] = useState("")
  const [notes, setNotes] = useState("")
  const [orgId, setOrgId] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [urlTouched, setUrlTouched] = useState(false)
  const [urlError, setUrlError] = useState<string | null>(null)
  const [orgTouched, setOrgTouched] = useState(false)
  const [orgError, setOrgError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  const resetForm = () => {
    setUrl("")
    setNotes("")
    setOrgId("")
    setUrlTouched(false)
    setUrlError(null)
    setOrgTouched(false)
    setOrgError(null)
    setFormError(null)
  }

  const validate = (): { normalized: string | null; resolvedOrgId: string | null } => {
    setFormError(null)

    const normalized = normalizeThreatIndicatorInput(url)

    if (!normalized) {
      setUrlError("This field is required")
    } else if (!isValidIndicator(url)) {
      setUrlError("Please enter a valid URL/domain or email address (e.g., example.com or user@example.com)")
    } else {
      setUrlError(null)
    }

    const resolvedOrgId = selectedOrgIdFromContext ?? orgId
    if (!resolvedOrgId) {
      setOrgError("This field is required")
    } else {
      setOrgError(null)
    }

    return {
      normalized: normalized && isValidIndicator(url) ? normalized : null,
      resolvedOrgId: resolvedOrgId || null,
    }
  }

  const handleSubmit = async () => {
    if (isSubmitting) return

    setUrlTouched(true)
    setOrgTouched(true)

    const { normalized, resolvedOrgId } = validate()
    if (!normalized || !resolvedOrgId) return

    setIsSubmitting(true)
    try {
      const response = await apiClient.post(
        "/submitted-threats",
        {
          url: normalized,
          organizationId: resolvedOrgId,
          description: notes.trim() || "",
          threatStatus: "awaiting feedback",
          reportedBy: "Member submitted",
        },
        undefined,
        true, // skipOrgId = true since organizationId is in payload
      )

      if (response.error) {
        setFormError(response.error || "Failed to submit threat")
        return
      }

      setOpen(false)
      resetForm()
    } catch (err: any) {
      console.error("Error submitting threat:", err)
      setFormError(err?.message || "Failed to submit threat")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (isSubmitting) return
        setOpen(next)
        if (next) resetForm()
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Submit Threat
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Submit Threat</DialogTitle>
          <DialogDescription>Provide a URL, domain, or email for client-driven review.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">URL / Domain / Email</p>
            <Input
              value={url}
              onChange={(event) => {
                setUrl(event.target.value)
                if (urlError) setUrlError(null)
                if (formError) setFormError(null)
              }}
              onBlur={() => {
                setUrlTouched(true)
                validate()
              }}
              placeholder="example.com, https://example.com, or user@example.com"
              className={urlTouched && urlError ? "border-red-500 focus-visible:ring-red-500" : ""}
            />
            {urlTouched && urlError && <p className="text-xs text-red-500">{urlError}</p>}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Organization</p>
            {selectedOrgIdFromContext ? (
              <div className="rounded-md border border-border bg-muted/20 px-3 py-2 text-sm font-semibold text-foreground">
                {selectedOrgNameFromContext ?? "Selected organization"}
              </div>
            ) : (
              <>
                <Select
                  value={orgId}
                  onValueChange={(value) => {
                    setOrgId(value)
                    if (orgError) setOrgError(null)
                    if (formError) setFormError(null)
                  }}
                >
                  <SelectTrigger
                    className={`h-9 w-full ${orgTouched && orgError ? "border-red-500 focus-visible:ring-red-500" : ""}`}
                  >
                    <SelectValue placeholder="Select organization" />
                  </SelectTrigger>
                  <SelectContent>
                    {organizationOptions.map((org) => (
                      <SelectItem key={`submit-org-${org.id}`} value={org.id}>
                        {org.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {orgTouched && orgError && <p className="text-xs text-red-500">{orgError}</p>}
              </>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Notes / Evidence</p>
            <Textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Add context, evidence, or supporting notes (optional)."
              rows={4}
            />
          </div>

          {formError && (
            <div className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
              {formError}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" className="bg-transparent" onClick={() => setOpen(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Submitting...
              </>
            ) : (
              "Submit"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

