"use client"

import { createContext, type ReactNode, useContext, useMemo, useState } from "react"

type ThreatHubUIContextValue = {
  selectedOrganizations: string[]
  setSelectedOrganizations: (ids: string[]) => void
}

const ThreatHubUIContext = createContext<ThreatHubUIContextValue | undefined>(undefined)

export function ThreatHubUIProvider({ children }: { children: ReactNode }) {
  const [selectedOrganizations, setSelectedOrganizations] = useState<string[]>([])

  const value = useMemo(
    () => ({
      selectedOrganizations,
      setSelectedOrganizations,
    }),
    [selectedOrganizations],
  )

  return <ThreatHubUIContext.Provider value={value}>{children}</ThreatHubUIContext.Provider>
}

export function useThreatHubUI() {
  const context = useContext(ThreatHubUIContext)
  if (!context) {
    throw new Error("useThreatHubUI must be used within a ThreatHubUIProvider")
  }
  return context
}
