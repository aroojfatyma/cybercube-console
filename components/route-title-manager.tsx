"use client"

import { useLayoutEffect, useEffect } from "react"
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
  const title = getTitleForPath(pathname)

  // Run synchronously before paint so we beat the first paint with the wrong title when possible.
  useLayoutEffect(() => {
    document.title = title
  }, [title])

  // Next.js may re-apply root layout metadata title after layout effects; correct again after paint.
  useEffect(() => {
    document.title = title
    const id = requestAnimationFrame(() => {
      document.title = title
    })
    return () => cancelAnimationFrame(id)
  }, [title])

  // If something (e.g. root metadata sync) resets <title> to the home string while the URL is still
  // a module route, put the correct title back. Segment metadata should prevent this; this is a safety net.
  useEffect(() => {
    if (title === DEFAULT_TITLE) return

    const titleNode = document.querySelector("title")
    if (!titleNode) return

    const fixIfWrong = () => {
      if (document.title === DEFAULT_TITLE) {
        document.title = title
      }
    }

    const observer = new MutationObserver(fixIfWrong)
    observer.observe(titleNode, { childList: true, characterData: true, subtree: true })
    fixIfWrong()

    return () => observer.disconnect()
  }, [title])

  return null
}
