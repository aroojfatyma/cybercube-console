"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
import { Badge } from "@/components/ui/badge"

const cveDetails = {
  "CVE-2025-21901": {
    title: "RCE in enterprise file transfer appliance",
    severity: "Critical",
    epss: "0.82",
    published: "2025-02-14",
    description:
      "Unauthenticated remote code execution via crafted payloads targeting file upload parsing in legacy deployments.",
    references: [
      { label: "NVD", href: "https://nvd.nist.gov/" },
      { label: "Vendor Advisory", href: "https://example.com/advisory" },
    ],
  },
  "CVE-2025-21888": {
    title: "Privilege escalation in identity provider",
    severity: "High",
    epss: "0.64",
    published: "2025-02-12",
    description: "Improper access controls allow privilege escalation via misconfigured OAuth scopes.",
    references: [{ label: "NVD", href: "https://nvd.nist.gov/" }],
  },
} as const

export default function CveDetailPage({ params }: { params: { id: string } }) {
  const details = cveDetails[params.id as keyof typeof cveDetails]

  if (!details) {
    return (
      <div className="space-y-6">
        <CubeIntelPageHeader title="CVE Detail" description="CVE record not found." />
        <Button asChild variant="outline" className="bg-transparent">
          <Link href="/cubeintel/cve">Back to CVEs</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <CubeIntelPageHeader
        title={params.id}
        description={details.title}
        actions={
          <Button asChild size="sm" variant="outline" className="bg-transparent">
            <Link href="/cubeintel/cve">Back to CVEs</Link>
          </Button>
        }
      />

      <Card>
        <CardContent className="space-y-4 pt-6 text-sm text-muted-foreground">
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">{details.severity}</Badge>
            <Badge variant="outline">EPSS {details.epss}</Badge>
            <Badge variant="outline">Published {details.published}</Badge>
          </div>
          <p>{details.description}</p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2 pt-6">
          <h2 className="text-sm font-semibold">References</h2>
          <div className="space-y-2 text-sm text-muted-foreground">
            {details.references.map((ref) => (
              <a key={ref.href} href={ref.href} target="_blank" rel="noreferrer" className="block text-primary">
                {ref.label}
              </a>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
