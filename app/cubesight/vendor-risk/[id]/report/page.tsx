import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { ArrowLeft, FileBarChart, ShieldCheck, ShieldAlert } from "lucide-react"
import Link from "next/link"

const reportData = {
  executiveSummary:
    "Security posture remains stable with targeted improvements needed across identity governance and encryption hygiene.",
  domains: [
    { name: "Identity & Access", score: 78, risk: "Medium" },
    { name: "Data Protection", score: 82, risk: "Medium" },
    { name: "Infrastructure", score: 91, risk: "Low" },
    { name: "App Security", score: 74, risk: "Medium" },
  ],
  highlights: [
    "Implemented MFA for 92% of privileged users",
    "Reduced exposed endpoints by 35% since last review",
    "Pending: formalize key rotation SLA",
  ],
  findings: [
    { id: "R-1001", severity: "Critical", title: "Key rotation SLA missing", status: "Open" },
    { id: "R-1002", severity: "High", title: "Backup encryption gaps", status: "In progress" },
    { id: "R-1003", severity: "Medium", title: "Legacy TLS endpoints", status: "Open" },
  ],
}

const getRiskBadge = (risk: string) => {
  if (risk === "Low") return "secondary"
  if (risk === "Medium") return "default"
  return "destructive"
}

const getSeverityBadge = (severity: string) => {
  if (severity === "Critical") return "destructive"
  if (severity === "High") return "default"
  return "secondary"
}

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
                Vendor Security Report
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">{reportData.executiveSummary}</p>
              <div className="grid gap-4 md:grid-cols-2">
                {reportData.domains.map((domain) => (
                  <div key={domain.name} className="rounded-lg border border-border p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium">{domain.name}</p>
                      <Badge variant={getRiskBadge(domain.risk)}>{domain.risk}</Badge>
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="text-xl font-semibold">{domain.score}</div>
                      <Progress value={domain.score} className="h-2 flex-1" />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5" />
                  Highlights
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                {reportData.highlights.map((item) => (
                  <div key={item} className="rounded-md border border-border p-3">
                    {item}
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5" />
                  Findings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {reportData.findings.map((finding) => (
                  <div key={finding.id} className="rounded-md border border-border p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium">{finding.title}</p>
                      <Badge variant={getSeverityBadge(finding.severity)}>{finding.severity}</Badge>
                    </div>
                    <Separator className="my-2" />
                    <p className="text-xs text-muted-foreground">Status: {finding.status}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    </div>
  )
}
