import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { ArrowLeft, CheckCircle2, ClipboardList, Clock } from "lucide-react"
import Link from "next/link"

const riskPlan = {
  title: "Vendor Risk Remediation Plan",
  progress: 58,
  owner: "Third Party Risk Team",
  dueDate: "2024-06-30",
  tasks: [
    { id: "T-1", title: "Finalize key rotation policy", status: "In progress" },
    { id: "T-2", title: "Encrypt backups at rest", status: "Not started" },
    { id: "T-3", title: "Disable legacy TLS endpoints", status: "In progress" },
    { id: "T-4", title: "Expand MFA coverage", status: "Done" },
  ],
}

const statusBadge = (status: string) => {
  if (status === "Done") return "secondary"
  if (status === "In progress") return "default"
  return "outline"
}

export default function VendorRiskRiskPlanPage({ params }: { params: { id: string } }) {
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
              <Link href={`/cubesight/vendor-risk/${params.id}/report`}>View report</Link>
            </Button>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardList className="h-5 w-5" />
                {riskPlan.title}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                <span>Owner: {riskPlan.owner}</span>
                <span className="flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  Due {new Date(riskPlan.dueDate).toLocaleDateString()}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-2xl font-semibold">{riskPlan.progress}%</div>
                <Progress value={riskPlan.progress} className="h-2 flex-1" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5" />
                Action Items
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {riskPlan.tasks.map((task) => (
                <div key={task.id} className="rounded-lg border border-border p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">{task.title}</p>
                    <Badge variant={statusBadge(task.status)}>{task.status}</Badge>
                  </div>
                  <Separator className="my-2" />
                  <p className="text-xs text-muted-foreground">Task ID: {task.id}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  )
}
