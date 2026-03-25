"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

export default function CubeSightRootPage() {
  const router = useRouter()

  useEffect(() => {
    router.replace("/cubesight/dashboard")
  }, [router])

  return null
}
