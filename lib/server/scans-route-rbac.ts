import { NextResponse } from "next/server"
import { actorCanPlatformAction, fetchActorProfileFromRequest } from "@/lib/server/actor-profile"
import { internalHasFullProductAccess } from "@/lib/platform-rbac"

/** Global Settings initial scans (assets/findings/CVE/port issues) — internal only, no subscription billing. */
export async function requireInitialScanRoutePermission(
  request: Request,
): Promise<NextResponse | null> {
  const profile = await fetchActorProfileFromRequest(request)
  if (!profile) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 })
  }
  if (profile.userType !== "internal") {
    return NextResponse.json({ error: "You do not have permission to perform this action." }, { status: 403 })
  }
  const internal = new Set(profile.internalPermissions)
  if (internalHasFullProductAccess(internal) || internal.has("manage_easm_initial_scan")) {
    return null
  }
  return NextResponse.json({ error: "You do not have permission to perform this action." }, { status: 403 })
}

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
