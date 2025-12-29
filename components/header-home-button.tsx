"use client"

import Link from "next/link"
import { Home } from "lucide-react"
import { Button } from "@/components/ui/button"

const resolveHomeRoute = () => "/"

export function HeaderHomeButton() {
  const href = resolveHomeRoute()

  return (
    <Button
      asChild
      variant="outline"
      size="sm"
      className="h-8 rounded-full bg-transparent text-[11px] font-semibold uppercase tracking-wide"
    >
      <Link href={href} className="flex items-center gap-2 px-3">
        <Home className="h-3.5 w-3.5" />
        Home
      </Link>
    </Button>
  )
}
