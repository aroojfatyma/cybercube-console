"use client"

import { useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { CubeIntelManageClaimsGuard } from "@/components/cubeintel/cubeintel-permission-guard"

/** Manual claim edits are handled on the adversary claims list; redirect to the live detail view. */
export default function EditClaimPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const claimId = Array.isArray(params?.id) ? params.id[0] : params?.id

  useEffect(() => {
    if (claimId) {
      router.replace(`/cubeintel/adversary-claims/${encodeURIComponent(claimId)}`)
      return
    }
    router.replace("/cubeintel/adversary-claims")
  }, [claimId, router])

  return (
    <CubeIntelManageClaimsGuard>
      <div className="flex min-h-[240px] items-center justify-center text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Redirecting...
      </div>
    </CubeIntelManageClaimsGuard>
  )
}
