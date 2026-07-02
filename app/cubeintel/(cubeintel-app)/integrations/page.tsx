"use client"

import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
import { CubeIntelTaxiiUsageGuide } from "@/components/cubeintel-taxii-usage-guide"
import { CubeIntelManageIntegrationsGuard } from "@/components/cubeintel/cubeintel-permission-guard"

export default function IntegrationsPage() {
  return (
    <CubeIntelManageIntegrationsGuard>
    <div className="space-y-6">
      <CubeIntelPageHeader
        title="Integrations (TAXII / STIX)"
        description="Use a TAXII API key to connect external CTI collectors and SIEM tools."
      />

      <CubeIntelTaxiiUsageGuide />
    </div>
    </CubeIntelManageIntegrationsGuard>
  )
}
