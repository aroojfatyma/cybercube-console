"use client"

import { createContext, useContext, type ReactNode } from "react"

/**
 * Options for API calls when used on the CubeX workspace page only.
 * When useNumericOrgIdInGet is true, workspace GET endpoints receive numeric organization ID in the path.
 * Other pages do not provide this context (default false), so they keep previous behavior (e.g. general endpoint + client filter).
 */
type WorkspaceApiOptions = {
  useNumericOrgIdInGet: boolean
}

const defaultOptions: WorkspaceApiOptions = {
  useNumericOrgIdInGet: false,
}

const WorkspaceApiOptionsContext = createContext<WorkspaceApiOptions>(defaultOptions)

export function WorkspaceApiOptionsProvider({
  useNumericOrgIdInGet = false,
  children,
}: {
  useNumericOrgIdInGet?: boolean
  children: ReactNode
}) {
  return (
    <WorkspaceApiOptionsContext.Provider value={{ useNumericOrgIdInGet }}>
      {children}
    </WorkspaceApiOptionsContext.Provider>
  )
}

export function useWorkspaceApiOptions(): WorkspaceApiOptions {
  return useContext(WorkspaceApiOptionsContext)
}
