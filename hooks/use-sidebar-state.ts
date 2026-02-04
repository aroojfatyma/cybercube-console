"use client"

import { useLayoutEffect, useRef, useState } from "react"

const STORAGE_KEY = "cc_sidebar_open"

type SidebarStateOptions = {
  expandedWidth?: string
  collapsedWidth?: string
}

function applySidebarToDom(open: boolean, expandedWidth: string, collapsedWidth: string) {
  document.documentElement.dataset.sidebar = open ? "expanded" : "collapsed"
  document.documentElement.style.setProperty("--sidebar-offset", open ? expandedWidth : collapsedWidth)
}

export function useSidebarState(options: SidebarStateOptions = {}) {
  const { expandedWidth = "16rem", collapsedWidth = "4rem" } = options
  const [open, setOpen] = useState(true)
  const isInitialMount = useRef(true)

  // 1) On mount: read global persisted state and apply before paint (so CubeX/CubeIntel match CubeSight)
  useLayoutEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (stored !== null) {
      const value = stored === "true"
      setOpen(value)
      applySidebarToDom(value, expandedWidth, collapsedWidth)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps -- only on mount

  // 2) When user toggles: persist and apply so all products share the same state (skip first run to avoid overwriting with default true)
  useLayoutEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false
      return
    }
    applySidebarToDom(open, expandedWidth, collapsedWidth)
    window.localStorage.setItem(STORAGE_KEY, String(open))
  }, [collapsedWidth, expandedWidth, open])

  return {
    open,
    setOpen,
    toggle: () => setOpen((current) => !current),
  }
}
