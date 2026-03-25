"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"

const DEFAULT_TITLE = "CyberCube - Home Page"

const ROUTE_TITLE_MAP: Array<{ prefix: string; title: string }> = [
  { prefix: "/cubesight", title: "CyberCube | External Attack Surface Management" },
  { prefix: "/cubex", title: "CyberCube | Digital Risk Protection" },
  { prefix: "/cubeintel", title: "CyberCube | Cyber Threat Intelligence" },
]

function getTitleForPath(pathname: string | null): string {
  if (!pathname || pathname === "/") {
    return DEFAULT_TITLE
  }

  const normalizedPath = pathname.toLowerCase()

  for (const routeConfig of ROUTE_TITLE_MAP) {
    if (
      normalizedPath === routeConfig.prefix ||
      normalizedPath.startsWith(`${routeConfig.prefix}/`)
    ) {
      return routeConfig.title
    }
  }

  return DEFAULT_TITLE
}

export function RouteTitleManager() {
  const pathname = usePathname()

  useEffect(() => {
    document.title = getTitleForPath(pathname)
  }, [pathname])

  return null
}
