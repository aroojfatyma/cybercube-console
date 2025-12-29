import type React from "react"

type CubeIntelPageHeaderProps = {
  title: string
  description?: string
  actions?: React.ReactNode
}

export function CubeIntelPageHeader({ title, description, actions }: CubeIntelPageHeaderProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/70 pb-4">
      <div>
        <h1 className="text-2xl font-semibold">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
