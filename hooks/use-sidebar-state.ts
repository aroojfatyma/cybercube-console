"use client"

import { useEffect, useState } from "react"

const STORAGE_KEY = "cc_sidebar_open"

type SidebarStateOptions = {
  expandedWidth?: string
  collapsedWidth?: string
}

export function useSidebarState(options: SidebarStateOptions = {}) {
  const { expandedWidth = "16rem", collapsedWidth = "4rem" } = options
  const [open, setOpen] = useState(true)

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (stored !== null) {
      setOpen(stored === "true")
    }
  }, [])

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, String(open))
    document.documentElement.dataset.sidebar = open ? "expanded" : "collapsed"
    document.documentElement.style.setProperty("--sidebar-offset", open ? expandedWidth : collapsedWidth)
  }, [collapsedWidth, expandedWidth, open])

  return {
    open,
    setOpen,
    toggle: () => setOpen((current) => !current),
  }
}
