"use client"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Switch } from "@/components/ui/switch"
import {
  INTERNAL_RBAC_CATEGORIES,
  displayRoleToRbacKey,
  getPermissionsByCategory,
  getPermissionDefault,
  isPermissionGranted,
  listConfigurablePermissionKeys,
  type InternalPermissionOverrides,
} from "@/lib/internal-rbac-matrix"

export type InternalPermissionsEditorProps = {
  displayRole: string
  overrides: InternalPermissionOverrides
  onChange?: (overrides: InternalPermissionOverrides) => void
  readOnly?: boolean
  className?: string
}

export function InternalPermissionsEditor({
  displayRole,
  overrides,
  onChange,
  readOnly = false,
  className,
}: InternalPermissionsEditorProps) {
  const roleKey = displayRoleToRbacKey(displayRole)
  const isSuperAdmin = roleKey === "super_admin"
  const editable = !readOnly && !isSuperAdmin && Boolean(onChange)

  const configurableKeys = listConfigurablePermissionKeys(displayRole)
  const grantedCount = configurableKeys.filter((key) =>
    isPermissionGranted(key, displayRole, overrides),
  ).length

  const setOverride = (key: string, granted: boolean) => {
    if (!editable || !onChange) return
    onChange({ ...overrides, [key]: granted })
  }

  const setAllConfigurable = (granted: boolean) => {
    if (!editable || !onChange) return
    const next = { ...overrides }
    for (const key of configurableKeys) {
      next[key] = granted
    }
    onChange(next)
  }

  const resetToRoleDefaults = () => {
    if (!editable || !onChange) return
    const next = { ...overrides }
    for (const key of configurableKeys) {
      next[key] = getPermissionDefault(key, roleKey) === "yes"
    }
    onChange(next)
  }

  if (isSuperAdmin) {
    return null
  }

  if (configurableKeys.length === 0) {
    return null
  }

  return (
    <div className={cn("space-y-4", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {grantedCount} of {configurableKeys.length} capabilities enabled
        </p>
        {editable ? (
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-muted-foreground"
              onClick={() => setAllConfigurable(true)}
            >
              Enable all
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-muted-foreground"
              onClick={() => setAllConfigurable(false)}
            >
              Disable all
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-muted-foreground"
              onClick={resetToRoleDefaults}
            >
              Reset to role defaults
            </Button>
          </div>
        ) : null}
      </div>

      <div className="space-y-5">
        {INTERNAL_RBAC_CATEGORIES.map((category) => {
          const configurable = getPermissionsByCategory(category).filter((p) => {
            const defaultForRole = getPermissionDefault(p.key, roleKey)
            return defaultForRole === "yes" || defaultForRole === "optional"
          })
          if (configurable.length === 0) return null

          return (
            <div key={category} className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {category}
              </p>
              <div className="grid gap-2">
                {configurable.map((perm) => {
                  const roleDefaultGranted = getPermissionDefault(perm.key, roleKey) === "yes"
                  const granted = isPermissionGranted(perm.key, displayRole, overrides)
                  return (
                    <label
                      key={perm.key}
                      className={cn(
                        "flex items-start justify-between gap-4 rounded-lg border border-border/70 bg-muted/10 px-4 py-3 text-sm",
                        editable && "cursor-pointer hover:bg-muted/20",
                      )}
                    >
                      <span className="min-w-0 flex-1 leading-snug text-foreground">
                        {perm.label}
                        {roleDefaultGranted ? (
                          <span className="mt-1 block text-xs text-muted-foreground">
                            Included in role by default
                          </span>
                        ) : null}
                      </span>
                      <Switch
                        checked={granted}
                        disabled={!editable}
                        onCheckedChange={(checked) => setOverride(perm.key, checked)}
                        aria-label={perm.label}
                      />
                    </label>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
