"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter, useParams } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Building2, Loader2 } from "lucide-react"
import { usePermissions } from "@/hooks/use-permissions"
import { useSettingsRbac } from "@/hooks/use-settings-rbac"
import { SettingsAccessGuard } from "@/components/global-settings/settings-access-guard"
import { useOrganizations } from "@/hooks/use-organizations"
import { useAppDispatch } from "@/store/hooks"
import { clearDashboardCache } from "@/store/slices/dashboardSlice"
import { clearCacheByPattern } from "@/store/slices/apiCacheSlice"
import { apiClient } from "@/lib/api-client"
import { toast } from "sonner"
import { Label } from "@/components/ui/label"
import { CountryMultiSelect } from "@/components/organization/country-multi-select"
import { RegionMultiSelect } from "@/components/organization/region-multi-select"
import { SubRegionMultiSelect } from "@/components/organization/subregion-multi-select"
import { IndustryMultiSelect } from "@/components/organization/industry-multi-select"
import { OrganizationLogoUpload } from "@/components/organization/organization-logo-upload"
import { getOrganizationLogoUrl } from "@/lib/organization-brand"
import {
  getOrgCountries,
  getOrgIndustries,
  getOrgRegions,
  getOrgSubRegions,
} from "@/lib/organization-geo-filters"

interface Organization {
  id?: number
  org_id?: string | number
  brandName?: string
  brand_name?: string
  name?: string
  domain?: string
  country?: string | string[]
  countries?: string[]
  region?: string
  regions?: string[]
  subRegions?: string[]
  industry?: string | string[]
  industries?: string[]
  logoUrl?: string | null
  logo_url?: string | null
}

export default function EditOrganizationPage() {
  const router = useRouter()
  const params = useParams()
  const { canEditOrganization } = usePermissions()
  const { isLoading: settingsRbacLoading } = useSettingsRbac()
  const { refetchOrganizations } = useOrganizations()
  const dispatch = useAppDispatch()
  const id = params?.id as string
  const [isLoading, setIsLoading] = useState(false)
  const [isLoadingOrg, setIsLoadingOrg] = useState(true)
  const [logoUrl, setLogoUrl] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    brandName: "",
    domain: "",
    countries: [] as string[],
    industries: [] as string[],
    regions: [] as string[],
    subRegions: [] as string[],
  })

  useEffect(() => {
    if (settingsRbacLoading || !canEditOrganization) return
    if (!id) {
      router.push("/global-settings/organizations")
      return
    }
    const numId = Number(id)
    if (Number.isNaN(numId) || numId <= 0) {
      toast.error("Invalid organization")
      router.push("/global-settings/organizations")
      return
    }
    const fetchOrg = async () => {
      setIsLoadingOrg(true)
      try {
        const response = await apiClient.get<Organization>(`/organizations/${id}`)
        if (response.error || !response.data) {
          toast.error(response.error || "Failed to load organization")
          router.push("/global-settings/organizations")
          return
        }
        const org = response.data
        const countries = getOrgCountries(org)
        const industries = getOrgIndustries(org)
        const regions = getOrgRegions(org)
        const subRegions = getOrgSubRegions(org)
        setLogoUrl(getOrganizationLogoUrl(org))
        setFormData({
          brandName: org.brandName || org.brand_name || org.name || "",
          domain: org.domain || "",
          countries,
          industries,
          regions,
          subRegions: Array.isArray(subRegions) ? subRegions : [],
        })
      } catch (err: any) {
        toast.error(err.message || "Failed to load organization")
        router.push("/global-settings/organizations")
      } finally {
        setIsLoadingOrg(false)
      }
    }
    fetchOrg()
  }, [canEditOrganization, id, router, settingsRbacLoading])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!id) return
    if (!formData.brandName || !formData.domain) {
      toast.error("Brand name and domain are required")
      return
    }
    const numId = Number(id)
    if (Number.isNaN(numId) || numId <= 0) return
    setIsLoading(true)
    try {
      const response = await apiClient.patch(`/organizations/${numId}`, {
        brandName: formData.brandName,
        domain: formData.domain,
        logoUrl,
        country: formData.countries.length > 0 ? formData.countries.map(String) : [],
        industry: formData.industries.length > 0 ? formData.industries.map(String) : [],
        region: formData.regions.length > 0 ? formData.regions.map(String) : [],
        subRegions: formData.subRegions.length > 0 ? formData.subRegions.map(String) : [],
      })
      if (response.error) {
        toast.error(response.error || "Failed to update organization")
      } else {
        toast.success("Organization updated successfully")
        dispatch(clearCacheByPattern({ pattern: "/api/organizations" }))
        dispatch(clearCacheByPattern({ pattern: `/api/organizations/${id}` }))
        dispatch(clearCacheByPattern({ pattern: `/api/organizations/${id}/domains` }))
        refetchOrganizations()
        dispatch(clearDashboardCache())
        router.push(`/global-settings/organizations/${id}?updated=1`)
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to update organization")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <SettingsAccessGuard
      allowed={canEditOrganization}
      isLoading={settingsRbacLoading}
      redirectTo="/global-settings/organizations"
    >
    {isLoadingOrg ? (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    ) : (
    <div className="space-y-6">
      <div className="min-w-0 space-y-1">
        <div className="flex items-start gap-2.5 sm:gap-3">
          <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-primary sm:mt-1 sm:h-6 sm:w-6" strokeWidth={1.75} />
          <h1 className="text-3xl font-bold">Edit Organization</h1>
        </div>
        <p className="text-sm text-muted-foreground">Update organization profile.</p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardHeader>
            <CardTitle>Organization Profile</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <OrganizationLogoUpload
                brandName={formData.brandName}
                logoUrl={logoUrl}
                onLogoUrlChange={setLogoUrl}
              />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Brand ID</p>
              <Input value={id} disabled />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Brand Name</p>
              <Input
                placeholder="Acme Security"
                value={formData.brandName}
                onChange={(e) => setFormData((prev) => ({ ...prev, brandName: e.target.value }))}
                required
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Brand Domain (primary)</p>
              <Input
                placeholder="acme-security.com"
                value={formData.domain}
                onChange={(e) => setFormData((prev) => ({ ...prev, domain: e.target.value }))}
                required
              />
              <p className="text-xs text-muted-foreground">
                Primary domain for this organization. You can add more domains on the organization page under{" "}
                <Link href={`/global-settings/organizations/${id}?tab=domains`} className="underline hover:no-underline">
                  Domains & Brand Names
                </Link>
                .
              </p>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="countries">Countries</Label>
              <CountryMultiSelect
                selectedCountries={formData.countries}
                onChange={(countries) => setFormData((prev) => ({ ...prev, countries }))}
                placeholder="Select countries..."
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="industries">Industries</Label>
              <IndustryMultiSelect
                selectedIndustries={formData.industries}
                onChange={(industries) => setFormData((prev) => ({ ...prev, industries }))}
                placeholder="Select industries..."
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Regions & Sub-Regions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="regions">Regions</Label>
              <RegionMultiSelect
                selectedRegions={formData.regions}
                onChange={(regions) => setFormData((prev) => ({ ...prev, regions }))}
                placeholder="Select regions..."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="subRegions">Sub-Regions</Label>
              <SubRegionMultiSelect
                selectedSubRegions={formData.subRegions}
                onChange={(subRegions) => setFormData((prev) => ({ ...prev, subRegions }))}
                placeholder="Select sub-regions..."
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="flex flex-wrap justify-end gap-2">
          <Button asChild variant="outline" className="bg-transparent" type="button">
            <Link href={`/global-settings/organizations/${id}`}>Cancel</Link>
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              "Save Changes"
            )}
          </Button>
        </div>
      </form>
    </div>
    )}
    </SettingsAccessGuard>
  )
}
