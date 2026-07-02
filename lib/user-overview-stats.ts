export type UserOverviewStatsInput = {
  userType?: string
  type?: string
  mfa?: boolean
  isTotpEnabled?: boolean
}

export type UserOverviewStats = {
  totalUsers: number
  internalUsers: number
  clientUsers: number
  mfaEnforcedPercent: number
}

function isInternalUserType(user: UserOverviewStatsInput): boolean {
  const ut = String(user.userType ?? user.type ?? "").toLowerCase()
  return ut === "internal" || ut.includes("internal")
}

function isClientUserType(user: UserOverviewStatsInput): boolean {
  const ut = String(user.userType ?? user.type ?? "").toLowerCase()
  if (ut === "client") return true
  return ut !== "" && !ut.includes("internal")
}

function isMfaEnforced(user: UserOverviewStatsInput): boolean {
  return Boolean(user.mfa ?? user.isTotpEnabled)
}

export function computeUserOverviewStats(users: UserOverviewStatsInput[]): UserOverviewStats {
  let internalUsers = 0
  let clientUsers = 0
  let mfaEnforced = 0

  for (const user of users) {
    if (isInternalUserType(user)) internalUsers += 1
    else if (isClientUserType(user)) clientUsers += 1
    if (isMfaEnforced(user)) mfaEnforced += 1
  }

  const totalUsers = users.length
  const mfaEnforcedPercent =
    totalUsers > 0 ? Math.round((mfaEnforced / totalUsers) * 100) : 0

  return {
    totalUsers,
    internalUsers,
    clientUsers,
    mfaEnforcedPercent,
  }
}
