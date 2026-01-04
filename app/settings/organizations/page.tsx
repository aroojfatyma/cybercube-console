"use client"

import Link from "next/link"
import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ArrowRight } from "lucide-react"

export default function OrganizationSettingsPage() {
  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="p-4 sm:p-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">Organization Settings Moved</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <p>
                Organization management is now centralized in Global Settings. Whitelists, exclusions, and policy
                controls are applied across all platforms.
              </p>
              <Badge variant="secondary">Global enforcement enabled</Badge>
              <Button asChild className="mt-2 w-fit">
                <Link href="/global-settings/organizations">
                  Go to Organization Management
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  )
}
