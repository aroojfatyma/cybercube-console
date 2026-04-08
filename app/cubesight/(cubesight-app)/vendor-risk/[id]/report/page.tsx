import { NavSidebar } from '@/components/nav-sidebar'
import { TopHeader } from '@/components/top-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ArrowLeft, FileBarChart } from 'lucide-react'
import Link from 'next/link'

export default function VendorRiskReportPage({ params }: { params: { id: string } }) {
  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="space-y-4 sm:space-y-6 p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <Button asChild variant="ghost">
              <Link href={`/cubesight/vendor-risk/${params.id}`} className="flex items-center gap-2">
                <ArrowLeft className="h-4 w-4" />
                Back to vendor
              </Link>
            </Button>
            <Button asChild variant="outline" className="bg-transparent">
              <Link href={`/cubesight/vendor-risk/${params.id}/risk-plan`}>Open risk plan</Link>
            </Button>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileBarChart className="h-5 w-5" />
                Vendor security report
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                No generated report is available for this vendor yet. Summary, domain scores, and findings will
                appear here once report data is provided by the API.
              </p>
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  )
}
