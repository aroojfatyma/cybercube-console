import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Calendar, Clock, Plus } from "lucide-react"
import Link from "next/link"

const schedule = [
  { id: "REV-1001", vendor: "Cloud Harbor", date: "2024-06-12", time: "10:00 AM", cadence: "Quarterly" },
  { id: "REV-1002", vendor: "SignalPay", date: "2024-06-18", time: "02:00 PM", cadence: "Quarterly" },
  { id: "REV-1003", vendor: "Pulse CRM", date: "2024-06-22", time: "09:00 AM", cadence: "Monthly" },
]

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
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Create review
            </Button>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Upcoming vendor reviews</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {schedule.map((item) => (
                <div key={item.id} className="rounded-lg border border-border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">{item.vendor}</p>
                      <p className="text-xs text-muted-foreground">Review ID: {item.id}</p>
                    </div>
                    <div className="flex items-center gap-3 text-sm text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4" />
                        {new Date(item.date).toLocaleDateString()}
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4" />
                        {item.time}
                      </div>
                    </div>
                    <Badge variant="outline">{item.cadence}</Badge>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  )
}
