import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { ArrowLeft, Calendar, FileText, ShieldAlert } from "lucide-react"
import Link from "next/link"

const vendorData = {
  "VEN-102": {
    name: "Cloud Harbor",
    category: "Cloud Hosting",
    score: 92,
    status: "Monitored",
    lastReview: "2024-05-12",
    owner: "Infrastructure",
    findings: [
      { id: "F-1021", severity: "High", title: "Legacy TLS configuration" },
      { id: "F-1022", severity: "Medium", title: "Missing CSP headers" },
    ],
  },
  "VEN-204": {
    name: "SignalPay",
    category: "Payments",
    score: 84,
    status: "Monitored",
    lastReview: "2024-05-04",
    owner: "Finance",
    findings: [
      { id: "F-2041", severity: "Critical", title: "Key rotation overdue" },
      { id: "F-2042", severity: "High", title: "S3 bucket access misconfig" },
    ],
  },
  "VEN-318": {
    name: "Nimbus HR",
    category: "HR Platform",
    score: 76,
    status: "Onboarding",
    lastReview: "2024-04-21",
    owner: "People Ops",
    findings: [
      { id: "F-3181", severity: "High", title: "MFA coverage gaps" },
      { id: "F-3182", severity: "Medium", title: "Incomplete audit logs" },
    ],
  },
  "VEN-410": {
    name: "Pulse CRM",
    category: "Customer Data",
    score: 69,
    status: "Monitored",
    lastReview: "2024-04-13",
    owner: "Revenue",
    findings: [
      { id: "F-4101", severity: "Critical", title: "PII access controls weak" },
      { id: "F-4102", severity: "High", title: "Encryption gaps in backups" },
    ],
  },
  "VEN-522": {
    name: "Logbridge",
    category: "Observability",
    score: 88,
    status: "Monitored",
    lastReview: "2024-05-18",
    owner: "Security",
    findings: [
      { id: "F-5221", severity: "High", title: "Token lifetime too long" },
      { id: "F-5222", severity: "Medium", title: "Stale inactive users" },
    ],
  },
} as const

const getSeverityBadge = (severity: string) => {
  if (severity === "Critical") return "destructive"
  if (severity === "High") return "default"
  return "secondary"
}

export default function TprmVendorPage({ params }: { params: { id: string } }) {
  const vendor = vendorData[params.id as keyof typeof vendorData]

  if (!vendor) {
    return (
      <div className="flex min-h-screen">
        <NavSidebar />
        <div className="md:ml-64 flex-1 w-full">
          <TopHeader />
          <main className="p-4 sm:p-6">
            <Card>
              <CardHeader>
                <CardTitle>Vendor not found</CardTitle>
              </CardHeader>
              <CardContent>
                <Button asChild variant="outline" className="bg-transparent">
                  <Link href="/tprm">Back to TPRM</Link>
                </Button>
              </CardContent>
            </Card>
          </main>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="space-y-4 sm:space-y-6 p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <Button asChild variant="ghost">
              <Link href="/tprm" className="flex items-center gap-2">
                <ArrowLeft className="h-4 w-4" />
                Back to TPRM
              </Link>
            </Button>
            <div className="flex gap-2">
              <Button asChild variant="outline" className="bg-transparent">
                <Link href={`/tprm/${params.id}/report`}>View report</Link>
              </Button>
              <Button asChild>
                <Link href={`/tprm/${params.id}/risk-plan`}>Open risk plan</Link>
              </Button>
            </div>
          </div>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-2xl">{vendor.name}</CardTitle>
                <Badge variant="secondary">{vendor.category}</Badge>
                <Badge variant="outline" className="capitalize">
                  {vendor.status}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">Owner: {vendor.owner}</p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="text-3xl font-bold">{vendor.score}</div>
                <Progress value={vendor.score} className="h-2 flex-1" />
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="h-4 w-4" />
                Last review: {new Date(vendor.lastReview).toLocaleDateString()}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldAlert className="h-5 w-5" />
                Key Findings
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {vendor.findings.map((finding) => (
                <div key={finding.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div>
                    <p className="text-sm font-medium">{finding.title}</p>
                    <p className="text-xs text-muted-foreground">Finding ID: {finding.id}</p>
                  </div>
                  <Badge variant={getSeverityBadge(finding.severity)}>{finding.severity}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Documents
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>Security questionnaire (latest)</p>
              <Separator />
              <p>Penetration test summary</p>
              <Separator />
              <p>Business continuity attestation</p>
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  )
}
