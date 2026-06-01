export type UserDisplayFields = {
  name?: string
  firstname?: string
  lastname?: string
  username?: string
  email?: string
}

export function joinUserNameParts(
  firstname?: string | null,
  lastname?: string | null,
): string {
  const first = firstname?.trim() ?? ""
  const last = lastname?.trim() ?? ""
  if (!first && !last) return ""
  if (first && last && first.toLowerCase() === last.toLowerCase()) return first
  return [first, last].filter(Boolean).join(" ")
}

export function getUserDisplayName(user: UserDisplayFields): string {
  if (user.name?.trim()) {
    const trimmed = user.name.trim()
    const parts = trimmed.split(/\s+/).filter(Boolean)
    if (parts.length === 2 && parts[0].toLowerCase() === parts[1].toLowerCase()) {
      return parts[0]
    }
    return trimmed
  }
  const joined = joinUserNameParts(user.firstname, user.lastname)
  if (joined) return joined
  return user.username?.trim() || user.email?.trim() || "Unknown"
}

export function getUserInitials(user: UserDisplayFields): string {
  const name = getUserDisplayName(user)
  const parts = name.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase()
  }
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return "?"
}
