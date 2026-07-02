import { NextResponse } from "next/server"
import { fetchActorProfileFromRequest } from "@/lib/server/actor-profile"
import { getAuthTokenFromRequest } from "@/lib/auth-utils"

export async function requireAuthenticatedProfile(
  request: Request,
): Promise<{ profile: Awaited<ReturnType<typeof fetchActorProfileFromRequest>>; error: NextResponse | null }> {
  if (!getAuthTokenFromRequest(request as import("next/server").NextRequest)) {
    return {
      profile: null,
      error: NextResponse.json({ error: "Unauthorized. Please authenticate first." }, { status: 401 }),
    }
  }
  const profile = await fetchActorProfileFromRequest(request)
  if (!profile) {
    return {
      profile: null,
      error: NextResponse.json({ error: "Unauthorized. Please authenticate first." }, { status: 401 }),
    }
  }
  return { profile, error: null }
}

export async function requireInternalPermission(
  request: Request,
  permissionKeys: string[],
): Promise<NextResponse | null> {
  const { profile, error } = await requireAuthenticatedProfile(request)
  if (error) return error
  if (profile!.userType !== "internal") {
    return NextResponse.json(
      { error: "Forbidden. This action is restricted to internal users." },
      { status: 403 },
    )
  }
  const granted = new Set(profile!.internalPermissions)
  if (!permissionKeys.some((key) => granted.has(key))) {
    return NextResponse.json({ error: "You do not have permission to perform this action." }, { status: 403 })
  }
  return null
}

/** Require at least one permission key for the actor's user type. */
export async function requireActorPermission(
  request: Request,
  permissionKeys: { internal?: string[]; client?: string[] },
): Promise<NextResponse | null> {
  const { profile, error } = await requireAuthenticatedProfile(request)
  if (error) return error

  const granted = new Set(
    profile!.userType === "internal" ? profile!.internalPermissions : profile!.clientPermissions,
  )
  const keys =
    profile!.userType === "internal"
      ? permissionKeys.internal ?? []
      : permissionKeys.client ?? []

  if (!keys.some((key) => granted.has(key))) {
    return NextResponse.json({ error: "You do not have permission to perform this action." }, { status: 403 })
  }
  return null
}
