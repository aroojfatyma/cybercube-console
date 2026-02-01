"use client"

import { useEffect, useLayoutEffect, useState } from "react"

const STORAGE_KEY = "cc_sidebar_open"

type SidebarStateOptions = {
  expandedWidth?: string
  collapsedWidth?: string
}

export function useSidebarState(options: SidebarStateOptions = {}) {
  const { expandedWidth = "16rem", collapsedWidth = "4rem" } = options
  const [open, setOpen] = useState(true)

  // Read persisted state after mount (avoids hydration mismatch)
  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (stored !== null) {
      setOpen(stored === "true")
    }
  }, [])

  // Sync CSS variable and storage before paint so layout updates immediately
  useLayoutEffect(() => {
    document.documentElement.dataset.sidebar = open ? "expanded" : "collapsed"
    document.documentElement.style.setProperty("--sidebar-offset", open ? expandedWidth : collapsedWidth)
    window.localStorage.setItem(STORAGE_KEY, String(open))
  }, [collapsedWidth, expandedWidth, open])

  return {
    open,
    setOpen,
    toggle: () => setOpen((current) => !current),
  }
}
