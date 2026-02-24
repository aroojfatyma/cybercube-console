"use client"

import { useMemo } from "react"
import { usePathname, useRouter } from "next/navigation"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"

const leaksTabs = [
  { label: "Infostealer", value: "Infostealer", href: "/cubex/leaks" },
  { label: "Breached Credentials", value: "Breached Credentials", href: "/cubex/leaks/breached-credentials" },
  { label: "Card Leaks", value: "Card Leaks", href: "/cubex/leaks/card-leaks" },
]

export function CubeXLeaksTabs() {
  const pathname = usePathname()
  const router = useRouter()

  // Map pathname to tab value - use exact match, recalculate when pathname changes
  const activeTab = useMemo(() => {
    // Normalize pathname (remove trailing slash) for comparison
    const normalizedPathname = pathname?.replace(/\/$/, "") || ""
    
    return leaksTabs.find((tab) => {
      const normalizedHref = tab.href.replace(/\/$/, "")
      return normalizedPathname === normalizedHref
    })?.value || leaksTabs[0].value
  }, [pathname])

  const handleValueChange = (value: string) => {
    const tab = leaksTabs.find((t) => t.value === value)
    if (tab) {
      router.push(tab.href)
    }
  }

  return (
    <div className="flex items-center gap-2">
      <Tabs value={activeTab} onValueChange={handleValueChange} className="cubex-section-tabs">
        <TabsList className="flex flex-wrap">
          {leaksTabs.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </div>
  )
}
