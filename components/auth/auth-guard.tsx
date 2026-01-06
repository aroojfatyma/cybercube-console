"use client"

import { ProtectedRoute } from "./protected-route"

interface AuthGuardProps {
  children: React.ReactNode
}

export function AuthGuard({ children }: AuthGuardProps) {
  return <ProtectedRoute>{children}</ProtectedRoute>
}

