import { NavSidebar } from '@/components/nav-sidebar'
import { TopHeader } from '@/components/top-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Calendar, Plus } from 'lucide-react'
import Link from 'next/link'

export default function VendorRiskSchedulePage() {
  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="space-y-4 sm:space-y-6 p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <Button asChild variant="ghost">
              <Link href="/cubesight/vendor-risk" className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Back to Vendor Risk
              </Link>
            </Button>
            <Button type="button" disabled>
              <Plus className="mr-2 h-4 w-4" />
              Create review
            </Button>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Upcoming vendor reviews</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="py-8 text-center text-sm text-muted-foreground">
                No scheduled reviews. Scheduling is not connected to live data yet.
              </p>
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  )
}
