"use client"

import { useEffect, useId, useRef, useState } from "react"
import { ImagePlus, Loader2, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import { uploadOrganizationLogo, validateOrganizationLogoFile } from "@/lib/organization-brand"
import { OrganizationAvatar } from "@/components/organization/organization-avatar"
import { toast } from "sonner"

type OrganizationLogoUploadProps = {
  brandName: string
  logoUrl: string | null
  onLogoUrlChange: (url: string | null) => void
  disabled?: boolean
  className?: string
}

export function OrganizationLogoUpload({
  brandName,
  logoUrl,
  onLogoUrlChange,
  disabled = false,
  className,
}: OrganizationLogoUploadProps) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)

  useEffect(() => {
    return () => {
      if (previewUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  const displayOrg = {
    brandName: brandName || "Organization",
    logoUrl: previewUrl ?? logoUrl,
  }

  const handleFile = async (file: File) => {
    const validation = validateOrganizationLogoFile(file)
    if (validation) {
      toast.error(validation)
      return
    }

    const blobPreview = URL.createObjectURL(file)
    setPreviewUrl((prev) => {
      if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev)
      return blobPreview
    })

    setIsUploading(true)
    const result = await uploadOrganizationLogo(file)
    setIsUploading(false)

    if ("error" in result) {
      toast.error(result.error)
      setPreviewUrl((prev) => {
        if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev)
        return null
      })
      return
    }

    if (blobPreview.startsWith("blob:")) {
      URL.revokeObjectURL(blobPreview)
    }
    setPreviewUrl(null)
    onLogoUrlChange(result.url)
    toast.success("Logo uploaded")
  }

  const handleRemove = () => {
    if (previewUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl)
    }
    setPreviewUrl(null)
    onLogoUrlChange(null)
    if (inputRef.current) inputRef.current.value = ""
  }

  const hasLogo = Boolean(previewUrl ?? logoUrl)

  return (
    <div
      className={cn(
        "flex flex-col gap-4 rounded-lg border border-border bg-muted/20 p-4 sm:flex-row sm:items-center",
        className,
      )}
    >
      <OrganizationAvatar organization={displayOrg} size="xl" />
      <div className="min-w-0 flex-1 space-y-3">
        <div>
          <Label htmlFor={inputId} className="text-sm font-medium text-foreground">
            Organization logo
          </Label>
          <p className="mt-1 text-xs text-muted-foreground">
            Shown on the organizations list and organization profile. PNG, JPEG, WebP, GIF, or SVG up to 2 MB.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept="image/png,image/jpeg,image/jpg,image/webp,image/gif,image/svg+xml"
            className="sr-only"
            disabled={disabled || isUploading}
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void handleFile(file)
              e.target.value = ""
            }}
          />
          <Button
            type="button"
            size="sm"
            disabled={disabled || isUploading}
            onClick={() => inputRef.current?.click()}
          >
            {isUploading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Uploading…
              </>
            ) : (
              <>
                <ImagePlus className="mr-2 h-4 w-4" />
                {hasLogo ? "Change logo" : "Upload logo"}
              </>
            )}
          </Button>
          {hasLogo && !disabled ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="bg-transparent"
              disabled={isUploading}
              onClick={handleRemove}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Remove
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
