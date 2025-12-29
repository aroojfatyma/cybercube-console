"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ShieldCheck } from "lucide-react"

export default function AccessReviewsPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-5 w-5" />
        <h1 className="text-3xl font-bold">Access Reviews</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Quarterly Access Review</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Schedule and track subscription-level access reviews. This is a frontend-only placeholder for the access
          review workflow.
        </CardContent>
      </Card>
    </div>
  )
}
