"use client"

import { useState, useEffect, useMemo } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, Plus, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { useAssets } from "@/hooks/use-assets"
import { useOrganizations } from "@/hooks/use-organizations"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { toast } from "sonner"
import { apiClient } from "@/lib/api-client"

type AssetType =
  | "domains"
  | "hosts"
  | "ips"
  | "portsServices"
  | "certificates"
  | "webAssets"
  | "technologies"
  | "dns"
  | "bins"
  | "executives"
  | "thirdPartyWebsites"
  | "social"

const assetTypes: { id: AssetType; label: string }[] = [
  { id: "domains", label: "Domains" },
  { id: "hosts", label: "Hostnames" },
  { id: "ips", label: "IPs" },
  { id: "portsServices", label: "Open Ports" },
  { id: "certificates", label: "Certificates" },
  { id: "webAssets", label: "Websites" },
  { id: "technologies", label: "Technologies" },
  { id: "dns", label: "DNS" },
  { id: "bins", label: "Card BINs" },
  { id: "executives", label: "Executives" },
  { id: "thirdPartyWebsites", label: "ThirdParty Websites" },
  { id: "social", label: "Social Media" },
]

export default function NewAssetPage() {
  const router = useRouter()
  const { selectedOrganization, selectedOrganizationId, organizations } = useOrganizations()
  const { selectedOrganizations: selectedOrgIds } = useCubeSightUI()
  const [assetType, setAssetType] = useState<AssetType>("domains")
  const [formData, setFormData] = useState<Record<string, any>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [selectedOrgForAsset, setSelectedOrgForAsset] = useState<string>("")
  
  // Check if "All" is selected
  // "All organizations" is selected when selectedOrgIds is empty array (from OrganizationMultiSelect)
  // When "All" is selected in OrganizationMultiSelect, it sets selectedIds to [] (empty array)
  // When specific orgs are selected, selectedOrgIds = [id1, id2, ...]
  const isAllSelected = selectedOrgIds.length === 0 && organizations.length > 0
  
  // Get organizations to show in dropdown
  // If "All" is selected, show all organizations (excluding "All organizations" option)
  // Otherwise, show only the selected organizations
  const organizationsForDropdown = useMemo(() => {
    if (isAllSelected) {
      // If "All" is selected, show all organizations
      return organizations
    } else if (selectedOrgIds.length > 0) {
      // If specific organizations are selected via multi-select, filter by IDs
      return organizations.filter((org) => selectedOrgIds.includes(org.id))
    } else if (selectedOrganization) {
      // If single organization is selected via the old method
      return [selectedOrganization]
    }
    return []
  }, [organizations, selectedOrgIds, selectedOrganization, isAllSelected])
  
  // Show dropdown if "All" is selected OR if multiple specific organizations are selected
  const shouldShowOrgDropdown = isAllSelected || organizationsForDropdown.length > 1
  
  // Determine which organization ID to use for the asset
  const orgIdForAsset = useMemo(() => {
    if (shouldShowOrgDropdown && selectedOrgForAsset) {
      return selectedOrgForAsset
    } else if (selectedOrganization) {
      return selectedOrganization.id
    } else if (organizationsForDropdown.length === 1) {
      return organizationsForDropdown[0].id
    }
    return undefined
  }, [shouldShowOrgDropdown, selectedOrgForAsset, selectedOrganization, organizationsForDropdown])
  
  // Set default organization when organizationsForDropdown changes
  useEffect(() => {
    if (shouldShowOrgDropdown && organizationsForDropdown.length > 0 && !selectedOrgForAsset) {
      // Set first organization as default
      setSelectedOrgForAsset(organizationsForDropdown[0].id)
    } else if (!shouldShowOrgDropdown && selectedOrganization) {
      // Single organization selected, use it
      setSelectedOrgForAsset(selectedOrganization.id)
    } else if (organizationsForDropdown.length === 1) {
      // Only one organization available
      setSelectedOrgForAsset(organizationsForDropdown[0].id)
    }
  }, [shouldShowOrgDropdown, organizationsForDropdown, selectedOrganization, selectedOrgForAsset])

  const { create } = useAssets({
    assetType,
    enabled: false, // Don't auto-fetch, only use create method
    orgId: orgIdForAsset,
  })

  const handleInputChange = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleArrayInput = (field: string, value: string) => {
    const array = value.split(",").map((item) => item.trim()).filter(Boolean)
    setFormData((prev) => ({ ...prev, [field]: array.length > 0 ? array : null }))
  }

  // Helper function to poll scan job status
  const pollScanJobStatus = async (
    jobId: string,
    endpoint: string,
    assetName: string,
    assetType: string
  ) => {
    let pollAttempts = 0
    const maxPollAttempts = 60 // 10 minutes max (60 * 10 seconds)
    let jobStatus = 'pending'
    let lastShownStatus: string | null = null

    while (pollAttempts < maxPollAttempts) {
      await new Promise(resolve => setTimeout(resolve, 10000)) // Wait 10 seconds

      try {
        // Use fetch directly with Cache-Control headers to bypass API client cache
        const apiUrl = `/api/proxy/${endpoint}/scan/job/${jobId}`
        const token = localStorage.getItem('cybercube_token') || localStorage.getItem('cyber_cube_auth_token')

        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0',
        }

        if (token) {
          headers['Authorization'] = `Bearer ${token}`
        }

        const pollResponse = await fetch(apiUrl, {
          method: 'GET',
          headers,
          cache: 'no-store',
        })

        if (!pollResponse.ok) {
          const errorData = await pollResponse.json().catch(() => ({}))
          throw new Error(errorData.message || errorData.error || `HTTP ${pollResponse.status}`)
        }

        const pollData = await pollResponse.json()
        const jobStatusResponse = {
          data: pollData,
          error: undefined,
          status: pollResponse.status,
        }

        // Extract status from response
        jobStatus = jobStatusResponse.data?.job?.status ||
                   jobStatusResponse.data?.status ||
                   jobStatusResponse.data?.state ||
                   'pending'

        pollAttempts++

        // Normalize status to lowercase for comparison
        const normalizedStatus = jobStatus?.toLowerCase() || 'pending'

        // Show toast message when scan is running (or similar intermediate states)
        if (normalizedStatus === 'running' || normalizedStatus === 'inprogress' || normalizedStatus === 'processing') {
          if (lastShownStatus !== normalizedStatus) {
            toast.info(`Scan running: Scan for "${assetName}" is in progress. This may take a few minutes.`)
            lastShownStatus = normalizedStatus
          }
        }

        // If status is success or completed, break the loop
        if (normalizedStatus === 'success' || normalizedStatus === 'completed') {
          const responseMessage = jobStatusResponse.data?.message ||
                                 jobStatusResponse.data?.job?.message ||
                                 `Scan completed successfully for "${assetName}".`
          toast.success(responseMessage)
          break
        }

        // If status is failed or error, also break to show error message
        if (normalizedStatus === 'failed' || normalizedStatus === 'error') {
          const responseMessage = jobStatusResponse.data?.message ||
                                 jobStatusResponse.data?.job?.message ||
                                 `Scan failed for ${assetName}`
          toast.error(responseMessage)
          break
        }
      } catch (err: any) {
        console.warn(`Error polling job status for ${assetType} ${assetName}:`, err)
        pollAttempts++
        // Continue polling on error
      }
    }

    // If still pending after max attempts
    if (jobStatus === 'pending' && pollAttempts >= maxPollAttempts) {
      toast.warning(`Scan for "${assetName}" is still pending after ${maxPollAttempts * 10} seconds`)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Validate that an organization is selected
    if (!orgIdForAsset) {
      toast.error("Please select an organization")
      return
    }
    
    setIsSubmitting(true)

    try {
      // Ensure org_id is included in the form data
      const dataWithOrg = {
        ...formData,
        org_id: orgIdForAsset,
      }
      
      const result = await create(dataWithOrg)
      if (result) {
        toast.success("Asset created successfully")

        const orgIdString = typeof orgIdForAsset === 'string' ? orgIdForAsset : String(orgIdForAsset)

        // Trigger scan based on asset type
        try {
          let scanResponse: any = null
          let scanIdentifier: string = ''
          let endpoint: string = ''

          if (assetType === "hosts" && formData.hostname) {
            scanIdentifier = formData.hostname
            endpoint = 'cs-hostnames'
            scanResponse = await apiClient.scanHostname(scanIdentifier, orgIdString)
          } else if (assetType === "certificates" && formData.subject_cn) {
            // For certificates, use subject_cn as domain
            scanIdentifier = formData.subject_cn
            endpoint = 'cs-certificates'
            scanResponse = await apiClient.scanCertificate(scanIdentifier, orgIdString)
          } else if (assetType === "ips" && formData.ip_address) {
            scanIdentifier = formData.ip_address
            endpoint = 'cs-ips'
            scanResponse = await apiClient.scanIp(scanIdentifier, orgIdString)
          } else if (assetType === "portsServices" && (formData.resolved_ip || formData.ip_address)) {
            // For open ports, use resolved_ip if available, otherwise use ip_address
            scanIdentifier = formData.resolved_ip || formData.ip_address || ''
            if (scanIdentifier) {
              endpoint = 'cs-open-ports'
              scanResponse = await apiClient.scanOpenPort(scanIdentifier, orgIdString)
            }
          } else if ((assetType === "webAssets" || assetType === "thirdPartyWebsites") && (formData.url || formData.website)) {
            // For websites, attempt to extract domain from URL and call website discovery endpoint.
            const rawUrl = formData.url || formData.website
            try {
              const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`)
              const domain = parsed.hostname
              scanIdentifier = domain
              endpoint = 'cs-domains' // discover endpoint lives under cs-domains
              // This endpoint returns results immediately (not job-based)
              const discoverResponse = await apiClient.discoverWebsites(domain, orgIdString)
              if (!discoverResponse.error) {
                const websites = Array.isArray(discoverResponse.data?.websites) ? discoverResponse.data.websites : []
                ;(toast as any)({
                  title: "Website Discovery",
                  description: `Found ${websites.length} website(s) for ${domain}`,
                })
              } else {
                console.warn(`Website discovery failed for ${domain}:`, discoverResponse.error)
              }
            } catch (err: any) {
              console.warn('Failed to parse website URL for discovery:', err)
            }
          } else if (assetType === "technologies") {
            // No dedicated scan endpoint for technologies in backend.
            // Best-effort: if a URL or hostname is available, run website discovery to surface related data.
            const rawTarget = formData.url || formData.hostname || formData.domain || ''
            if (rawTarget) {
              try {
                const parsed = new URL(rawTarget.startsWith('http') ? rawTarget : `https://${rawTarget}`)
                const domain = parsed.hostname
                const discoverResponse = await apiClient.discoverWebsites(domain, orgIdString)
                if (!discoverResponse.error) {
                  const websites = Array.isArray(discoverResponse.data?.websites) ? discoverResponse.data.websites : []
                  ;(toast as any)({
                    title: "Technology Discovery (best-effort)",
                    description: `Website discovery returned ${websites.length} site(s) for ${domain}. Technologies may be populated from website data.`,
                  })
                } else {
                  console.warn(`Technology discovery (via website discovery) failed for ${rawTarget}:`, discoverResponse.error)
                }
              } catch (err: any) {
                console.warn('Failed to parse target for technology discovery:', err)
              }
            } else {
              console.warn('No target available to attempt technology discovery')
            }
          }

          if (scanResponse && !scanResponse.error && scanResponse.data?.jobId) {
            const jobId = scanResponse.data.jobId
            // Show toast when scan is triggered
            const assetLabel = assetType === "hosts" ? "Hostname" : assetType === "certificates" ? "Certificate" : assetType === "ips" ? "IP" : "Open port"
            toast.info(`Scan started: ${assetLabel} scan for "${scanIdentifier}" has been triggered. You'll be notified when it completes.`)
            // Poll job status in background (don't await to avoid blocking navigation)
            pollScanJobStatus(jobId, endpoint, scanIdentifier, assetType).catch((err) => {
              console.warn(`Error polling scan job for ${assetType}:`, err)
            })
          } else if (scanResponse?.error) {
            console.warn(`Failed to trigger scan for ${assetType} ${scanIdentifier}:`, scanResponse.error)
          }
        } catch (err: any) {
          console.warn(`Failed to scan ${assetType}:`, err)
          // Don't show error toast for scan failures, just log
        }

        router.push("/assets")
      } else {
        toast.error("Failed to create asset")
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to create asset")
    } finally {
      setIsSubmitting(false)
    }
  }

  const renderDomainFields = () => (
    <>
      <div className="space-y-2">
        <Label htmlFor="domain_name">Domain Name *</Label>
        <Input
          id="domain_name"
          value={formData.domain_name || ""}
          onChange={(e) => handleInputChange("domain_name", e.target.value)}
          placeholder="example.com"
          required
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="registrar">Registrar</Label>
          <Input
            id="registrar"
            value={formData.registrar || ""}
            onChange={(e) => handleInputChange("registrar", e.target.value)}
            placeholder="GoDaddy, Namecheap, etc."
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="domain_status">Domain Status</Label>
          <Select value={formData.domain_status || ""} onValueChange={(value) => handleInputChange("domain_status", value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="expired">Expired</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="creation_date">Creation Date</Label>
          <Input
            id="creation_date"
            type="date"
            value={formData.creation_date || ""}
            onChange={(e) => handleInputChange("creation_date", e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="expiration_date">Expiration Date</Label>
          <Input
            id="expiration_date"
            type="date"
            value={formData.expiration_date || ""}
            onChange={(e) => handleInputChange("expiration_date", e.target.value)}
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="nameservers">Nameservers</Label>
        <Input
          id="nameservers"
          value={formData.nameservers || ""}
          onChange={(e) => handleArrayInput("nameservers", e.target.value)}
          placeholder="ns1.example.com, ns2.example.com (comma separated)"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="associated_ips">Associated IPs</Label>
        <Input
          id="associated_ips"
          value={formData.associated_ips || ""}
          onChange={(e) => handleArrayInput("associated_ips", e.target.value)}
          placeholder="192.168.1.1, 10.0.0.1 (comma separated)"
        />
      </div>
    </>
  )

  const renderHostnameFields = () => (
    <>
      <div className="space-y-2">
        <Label htmlFor="hostname">Hostname *</Label>
        <Input
          id="hostname"
          value={formData.hostname || ""}
          onChange={(e) => handleInputChange("hostname", e.target.value)}
          placeholder="api.example.com"
          required
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="resolved_ip">Resolved IP Address</Label>
          <Input
            id="resolved_ip"
            value={formData.resolved_ip || ""}
            onChange={(e) => handleInputChange("resolved_ip", e.target.value)}
            placeholder="192.168.1.1"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="status">Status</Label>
          <Select value={formData.status || ""} onValueChange={(value) => handleInputChange("status", value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Active">Active</SelectItem>
              <SelectItem value="Inactive">Inactive</SelectItem>
              <SelectItem value="Monitoring">Monitoring</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="discovery_source">Discovery Source</Label>
        <Input
          id="discovery_source"
          value={formData.discovery_source || ""}
          onChange={(e) => handleArrayInput("discovery_source", e.target.value)}
          placeholder="PassiveDNS, Certificate Logs (comma separated)"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="http_status">HTTP Status</Label>
        <Input
          id="http_status"
          value={formData.http_status || ""}
          onChange={(e) => handleInputChange("http_status", e.target.value)}
          placeholder="200, 301, etc."
        />
      </div>
    </>
  )

  const renderIpFields = () => (
    <>
      <div className="space-y-2">
        <Label htmlFor="ip_address">IP Address *</Label>
        <Input
          id="ip_address"
          value={formData.ip_address || ""}
          onChange={(e) => handleInputChange("ip_address", e.target.value)}
          placeholder="192.168.1.1"
          required
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="asn_number">ASN Number</Label>
          <Input
            id="asn_number"
            type="number"
            value={formData.asn_number || ""}
            onChange={(e) => handleInputChange("asn_number", e.target.value ? parseInt(e.target.value) : null)}
            placeholder="13335"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="asn_org">ASN Organization</Label>
          <Input
            id="asn_org"
            value={formData.asn_org || ""}
            onChange={(e) => handleInputChange("asn_org", e.target.value)}
            placeholder="Cloudflare"
          />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="country">Country</Label>
          <Input
            id="country"
            value={formData.country || ""}
            onChange={(e) => handleInputChange("country", e.target.value)}
            placeholder="US"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="cloud_provider">Cloud Provider</Label>
          <Select value={formData.cloud_provider || ""} onValueChange={(value) => handleInputChange("cloud_provider", value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select provider" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="AWS">AWS</SelectItem>
              <SelectItem value="Azure">Azure</SelectItem>
              <SelectItem value="GCP">GCP</SelectItem>
              <SelectItem value="On-Prem">On-Prem</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="region">Region</Label>
        <Input
          id="region"
          value={formData.region || ""}
          onChange={(e) => handleInputChange("region", e.target.value)}
          placeholder="US-East, EU-West"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="ptr_record">PTR Record</Label>
        <Input
          id="ptr_record"
          value={formData.ptr_record || ""}
          onChange={(e) => handleInputChange("ptr_record", e.target.value)}
          placeholder="host.example.com"
        />
      </div>
    </>
  )

  const renderOpenPortFields = () => (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="port">Port Number *</Label>
          <Input
            id="port"
            type="number"
            value={formData.port || ""}
            onChange={(e) => handleInputChange("port", e.target.value ? parseInt(e.target.value) : null)}
            placeholder="80, 443, 8080"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="protocol">Protocol</Label>
          <Select value={formData.protocol || ""} onValueChange={(value) => handleInputChange("protocol", value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select protocol" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="tcp">TCP</SelectItem>
              <SelectItem value="udp">UDP</SelectItem>
              <SelectItem value="http">HTTP</SelectItem>
              <SelectItem value="https">HTTPS</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="service_name">Service Name</Label>
          <Input
            id="service_name"
            value={formData.service_name || ""}
            onChange={(e) => handleInputChange("service_name", e.target.value)}
            placeholder="http, ssh, ftp"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="state">Port State</Label>
          <Select value={formData.state || ""} onValueChange={(value) => handleInputChange("state", value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select state" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="open">Open</SelectItem>
              <SelectItem value="closed">Closed</SelectItem>
              <SelectItem value="filtered">Filtered</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="banner">Banner Information</Label>
        <Textarea
          id="banner"
          value={formData.banner || ""}
          onChange={(e) => handleInputChange("banner", e.target.value)}
          placeholder="Service banner information"
          rows={2}
        />
      </div>
    </>
  )

  const renderCertificateFields = () => (
    <>
      <div className="space-y-2">
        <Label htmlFor="subject_cn">Subject CN</Label>
        <Input
          id="subject_cn"
          value={formData.subject_cn || ""}
          onChange={(e) => handleInputChange("subject_cn", e.target.value)}
          placeholder="example.com"
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="issuer_cn">Issuer CN</Label>
          <Input
            id="issuer_cn"
            value={formData.issuer_cn || ""}
            onChange={(e) => handleInputChange("issuer_cn", e.target.value)}
            placeholder="Let's Encrypt, DigiCert"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="fingerprint_sha256">SHA256 Fingerprint</Label>
          <Input
            id="fingerprint_sha256"
            value={formData.fingerprint_sha256 || ""}
            onChange={(e) => handleInputChange("fingerprint_sha256", e.target.value)}
            placeholder="Certificate fingerprint"
          />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="valid_from">Valid From</Label>
          <Input
            id="valid_from"
            type="date"
            value={formData.valid_from || ""}
            onChange={(e) => handleInputChange("valid_from", e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="valid_to">Valid To</Label>
          <Input
            id="valid_to"
            type="date"
            value={formData.valid_to || ""}
            onChange={(e) => handleInputChange("valid_to", e.target.value)}
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="san_dns">SAN DNS Names</Label>
        <Input
          id="san_dns"
          value={formData.san_dns || ""}
          onChange={(e) => handleArrayInput("san_dns", e.target.value)}
          placeholder="example.com, www.example.com (comma separated)"
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="signature_algorithm">Signature Algorithm</Label>
          <Input
            id="signature_algorithm"
            value={formData.signature_algorithm || ""}
            onChange={(e) => handleInputChange("signature_algorithm", e.target.value)}
            placeholder="SHA256withRSA"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="serial_number">Serial Number</Label>
          <Input
            id="serial_number"
            value={formData.serial_number || ""}
            onChange={(e) => handleInputChange("serial_number", e.target.value)}
            placeholder="Certificate serial number"
          />
        </div>
      </div>
    </>
  )

  const renderWebsiteFields = () => (
    <>
      <div className="space-y-2">
        <Label htmlFor="url">URL *</Label>
        <Input
          id="url"
          value={formData.url || ""}
          onChange={(e) => handleInputChange("url", e.target.value)}
          placeholder="www.example.com or https://example.com"
          required
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="ip_address">Resolved IP Address</Label>
          <Input
            id="ip_address"
            value={formData.ip_address || ""}
            onChange={(e) => handleInputChange("ip_address", e.target.value)}
            placeholder="192.168.1.1"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="status">Status</Label>
          <Select value={formData.status || ""} onValueChange={(value) => handleInputChange("status", value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="online">Online</SelectItem>
              <SelectItem value="offline">Offline</SelectItem>
              <SelectItem value="unknown">Unknown</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="tech_stack">Tech Stack</Label>
        <Input
          id="tech_stack"
          value={formData.tech_stack || ""}
          onChange={(e) => handleInputChange("tech_stack", e.target.value)}
          placeholder="Nginx, React, AWS (comma separated)"
        />
      </div>
    </>
  )

  const renderDnsFields = () => (
    <>
      <div className="space-y-2">
        <Label htmlFor="name">Record Name/Host</Label>
        <Input
          id="name"
          value={formData.name || ""}
          onChange={(e) => handleInputChange("name", e.target.value)}
          placeholder="example.com or www.example.com"
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="record_type">Record Type</Label>
          <Select value={formData.record_type || ""} onValueChange={(value) => handleInputChange("record_type", value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="A">A</SelectItem>
              <SelectItem value="AAAA">AAAA</SelectItem>
              <SelectItem value="CNAME">CNAME</SelectItem>
              <SelectItem value="MX">MX</SelectItem>
              <SelectItem value="TXT">TXT</SelectItem>
              <SelectItem value="NS">NS</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="ttl">TTL</Label>
          <Input
            id="ttl"
            type="number"
            value={formData.ttl || ""}
            onChange={(e) => handleInputChange("ttl", e.target.value ? parseInt(e.target.value) : null)}
            placeholder="3600"
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="priority">Priority (for MX records)</Label>
        <Input
          id="priority"
          type="number"
          value={formData.priority || ""}
          onChange={(e) => handleInputChange("priority", e.target.value ? parseInt(e.target.value) : null)}
          placeholder="10"
        />
      </div>
    </>
  )

  const renderCardBinFields = () => (
    <>
      <div className="space-y-2">
        <Label htmlFor="bin_number">BIN Number *</Label>
        <Input
          id="bin_number"
          value={formData.bin_number || ""}
          onChange={(e) => handleInputChange("bin_number", e.target.value)}
          placeholder="411111 (first 6-8 digits of card)"
          required
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="brand">Card Brand</Label>
          <Select value={formData.brand || ""} onValueChange={(value) => handleInputChange("brand", value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select brand" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Visa">Visa</SelectItem>
              <SelectItem value="Mastercard">Mastercard</SelectItem>
              <SelectItem value="American Express">American Express</SelectItem>
              <SelectItem value="Discover">Discover</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="issuer_bank">Issuer Bank</Label>
          <Input
            id="issuer_bank"
            value={formData.issuer_bank || ""}
            onChange={(e) => handleInputChange("issuer_bank", e.target.value)}
            placeholder="Bank Name"
          />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="country">Country</Label>
          <Input
            id="country"
            value={formData.country || ""}
            onChange={(e) => handleInputChange("country", e.target.value)}
            placeholder="US"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="card_type">Card Type</Label>
          <Select value={formData.card_type || ""} onValueChange={(value) => handleInputChange("card_type", value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="debit">Debit</SelectItem>
              <SelectItem value="credit">Credit</SelectItem>
              <SelectItem value="prepaid">Prepaid</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="level">Card Level</Label>
          <Select value={formData.level || ""} onValueChange={(value) => handleInputChange("level", value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select level" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="classic">Classic</SelectItem>
              <SelectItem value="gold">Gold</SelectItem>
              <SelectItem value="platinum">Platinum</SelectItem>
              <SelectItem value="black">Black</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </>
  )

  const renderExecutiveFields = () => (
    <>
      <div className="space-y-2">
        <Label htmlFor="name">Executive Name *</Label>
        <Input
          id="name"
          value={formData.name || ""}
          onChange={(e) => handleInputChange("name", e.target.value)}
          placeholder="John Doe"
          required
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="position">Position/Role</Label>
          <Input
            id="position"
            value={formData.position || ""}
            onChange={(e) => handleInputChange("position", e.target.value)}
            placeholder="CEO, CTO, CISO"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="currently_working">Currently Working</Label>
          <Select
            value={formData.currently_working?.toString() || ""}
            onValueChange={(value) => handleInputChange("currently_working", value === "true")}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="true">Yes</SelectItem>
              <SelectItem value="false">No</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="social_media_profiles">Social Media Profile URL</Label>
        <Input
          id="social_media_profiles"
          value={formData.social_media_profiles || ""}
          onChange={(e) => handleInputChange("social_media_profiles", e.target.value)}
          placeholder="https://linkedin.com/in/johndoe"
        />
      </div>
    </>
  )

  const renderSocialMediaFields = () => (
    <>
      <div className="space-y-2">
        <Label htmlFor="profile_url">Profile URL *</Label>
        <Input
          id="profile_url"
          value={formData.profile_url || ""}
          onChange={(e) => handleInputChange("profile_url", e.target.value)}
          placeholder="https://facebook.com/username or https://linkedin.com/in/username"
          required
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="platform">Platform *</Label>
          <Select value={formData.platform || ""} onValueChange={(value) => handleInputChange("platform", value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select platform" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="facebook">Facebook</SelectItem>
              <SelectItem value="linkedin">LinkedIn</SelectItem>
              <SelectItem value="twitter">Twitter/X</SelectItem>
              <SelectItem value="instagram">Instagram</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="first_name">First Name</Label>
          <Input
            id="first_name"
            value={formData.first_name || ""}
            onChange={(e) => handleInputChange("first_name", e.target.value)}
            placeholder="John"
          />
        </div>
      </div>
    </>
  )

  const renderTechnologyFields = () => (
    <>
      <div className="space-y-2">
        <Label htmlFor="product_name">Product Name *</Label>
        <Input
          id="product_name"
          value={formData.product_name || ""}
          onChange={(e) => handleInputChange("product_name", e.target.value)}
          placeholder="Apache, Nginx, React, Node.js"
          required
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="product_version">Product Version</Label>
          <Input
            id="product_version"
            value={formData.product_version || ""}
            onChange={(e) => handleInputChange("product_version", e.target.value)}
            placeholder="1.24.0"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="category">Category</Label>
          <Select value={formData.category || ""} onValueChange={(value) => handleInputChange("category", value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="web-server">Web Server</SelectItem>
              <SelectItem value="framework">Framework</SelectItem>
              <SelectItem value="database">Database</SelectItem>
              <SelectItem value="runtime">Runtime</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="vendor">Vendor</Label>
          <Input
            id="vendor"
            value={formData.vendor || ""}
            onChange={(e) => handleInputChange("vendor", e.target.value)}
            placeholder="Apache Foundation, Nginx Inc."
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="cpe">CPE</Label>
          <Input
            id="cpe"
            value={formData.cpe || ""}
            onChange={(e) => handleInputChange("cpe", e.target.value)}
            placeholder="cpe:2.3:a:nginx:nginx:1.24.0"
          />
        </div>
      </div>
    </>
  )

  const renderFields = () => {
    switch (assetType) {
      case "domains":
        return renderDomainFields()
      case "hosts":
        return renderHostnameFields()
      case "ips":
        return renderIpFields()
      case "portsServices":
        return renderOpenPortFields()
      case "certificates":
        return renderCertificateFields()
      case "webAssets":
      case "thirdPartyWebsites":
        return renderWebsiteFields()
      case "technologies":
        return renderTechnologyFields()
      case "dns":
        return renderDnsFields()
      case "bins":
        return renderCardBinFields()
      case "executives":
        return renderExecutiveFields()
      case "social":
        return renderSocialMediaFields()
      default:
        return renderDomainFields()
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b border-border bg-card/50">
        <div className="flex items-center justify-between px-8 py-4">
          <div className="flex items-center gap-4">
            <Link href="/assets">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-semibold text-foreground">Add New Asset</h1>
              <p className="text-sm text-muted-foreground">Manually add an asset to your attack surface</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/assets">
              <Button variant="outline">Cancel</Button>
            </Link>
            <Button
              type="submit"
              form="asset-form"
              className="bg-primary hover:bg-primary/90"
              disabled={isSubmitting}
            >
              <Plus className="mr-2 h-4 w-4" />
              {isSubmitting ? "Creating..." : "Add Asset"}
            </Button>
          </div>
        </div>
      </div>

      <form id="asset-form" onSubmit={handleSubmit} className="mx-auto max-w-4xl p-8">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Asset Type</CardTitle>
              <CardDescription>Select the type of asset you want to add</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="asset-type">Asset Type *</Label>
                  <Select value={assetType} onValueChange={(value) => {
                    setAssetType(value as AssetType)
                    setFormData({}) // Reset form when type changes
                  }}>
                    <SelectTrigger id="asset-type">
                      <SelectValue placeholder="Select asset type" />
                    </SelectTrigger>
                    <SelectContent>
                      {assetTypes.map((type) => (
                        <SelectItem key={type.id} value={type.id}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {shouldShowOrgDropdown && organizationsForDropdown.length > 0 && (
                <div className="space-y-2">
                    <Label htmlFor="selected-org">Select Organization *</Label>
                    <Select 
                      value={selectedOrgForAsset} 
                      onValueChange={setSelectedOrgForAsset}
                    >
                      <SelectTrigger id="selected-org">
                        <SelectValue placeholder="Select an organization" />
                      </SelectTrigger>
                      <SelectContent>
                        {organizationsForDropdown.map((org) => (
                          <SelectItem key={org.id} value={org.id}>
                            {org.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                </div>
                )}
              </div>
              {shouldShowOrgDropdown && organizationsForDropdown.length > 0 && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Select which organization this asset will be added to.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
              <CardDescription>Primary details about the asset</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">{renderFields()}</CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Additional Information</CardTitle>
              <CardDescription>Optional metadata and classification</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="tags">Tags</Label>
                <Input
                  id="tags"
                  value={formData.tags || ""}
                  onChange={(e) => handleArrayInput("tags", e.target.value)}
                  placeholder="production, public-facing, customer-data (comma separated)"
                />
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="first_seen">First Seen</Label>
                  <Input
                    id="first_seen"
                    type="date"
                    value={formData.first_seen || ""}
                    onChange={(e) => handleInputChange("first_seen", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="last_seen">Last Seen</Label>
                  <Input
                    id="last_seen"
                    type="date"
                    value={formData.last_seen || ""}
                    onChange={(e) => handleInputChange("last_seen", e.target.value)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-yellow-500/20 bg-yellow-500/5">
            <CardContent className="pt-6">
              <div className="flex gap-3">
                <AlertCircle className="h-5 w-5 text-yellow-500 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-medium text-foreground">Automatic Discovery</p>
                  <p className="text-sm text-muted-foreground">
                    Once added, this asset will be automatically scanned for vulnerabilities, open ports, technologies,
                    and other security-related information according to your scan settings.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  )
}
