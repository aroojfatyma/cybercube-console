import type { LucideIcon } from "lucide-react"
import {
  BarChart3,
  Bell,
  FileText,
  Globe,
  LayoutDashboard,
  Layers,
  Network,
  Search,
  Settings,
  Shield,
  Sparkles,
} from "lucide-react"

function resolvePlaceholderIcon(slug?: string[]): LucideIcon {
  const key = slug?.join("/") ?? "dashboard"

  if (!slug || slug.length === 0 || key === "dashboard") return LayoutDashboard
  if (key === "collections" || key === "collections/new") return Layers
  if (slug[0] === "collections" && slug[2] === "org" && slug[3]) return Layers

  const iconMap: Record<string, LucideIcon> = {
    easm: Globe,
    brand: Shield,
    intel: Search,
    correlation: Network,
    alerts: Bell,
    kpis: BarChart3,
    reports: FileText,
    settings: Settings,
  }

  return iconMap[key] ?? Sparkles
}

export function CubeVisionPlaceholderPage({ slug }: { slug?: string[] }) {
  const Icon = resolvePlaceholderIcon(slug)

  return (
    <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center">
      <div className="flex flex-col items-center gap-5 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl border border-border bg-card/70 shadow-sm">
          <Icon className="h-9 w-9 text-primary" />
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">Coming soon</h1>
      </div>
    </div>
  )
}
