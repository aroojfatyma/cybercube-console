import { NextResponse } from "next/server"
import { actorCanPlatformAction, fetchActorProfileFromRequest } from "@/lib/server/actor-profile"

export async function requireScanRoutePermission(
  request: Request,
  platform: string,
  module: string,
  action: string,
): Promise<NextResponse | null> {
  const profile = await fetchActorProfileFromRequest(request)
  if (!profile) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 })
  }
  if (!actorCanPlatformAction(profile, platform, module, action)) {
    return NextResponse.json({ error: "You do not have permission to perform this action." }, { status: 403 })
  }
  return null
}

/** True only when actor may receive internal scan fields (manual source, etc.). */
export async function resolveIncludeInternalScanFields(request: Request): Promise<boolean> {
  const profile = await fetchActorProfileFromRequest(request)
  if (!profile || profile.userType !== "internal") return false
  return actorCanPlatformAction(profile, "CubeSight", "Issues", "View issues")
}
