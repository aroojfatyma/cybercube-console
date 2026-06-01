"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Building2, Loader2, Plus, X } from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { toast } from "sonner"
import { useAuth } from "@/contexts/auth-context"
import { usePermissions } from "@/hooks/use-permissions"
import { useOrganizations } from "@/hooks/use-organizations"
import { useAppDispatch } from "@/store/hooks"
import { clearDashboardCache } from "@/store/slices/dashboardSlice"
import { clearCacheByPattern } from "@/store/slices/apiCacheSlice"
import { Label } from "@/components/ui/label"
import { CountryMultiSelect } from "@/components/organization/country-multi-select"
import { RegionMultiSelect } from "@/components/organization/region-multi-select"
import { SubRegionMultiSelect } from "@/components/organization/subregion-multi-select"
import { IndustryMultiSelect } from "@/components/organization/industry-multi-select"

export default function NewOrganizationPage() {
  const router = useRouter()
  const { user } = useAuth()
  const { canCreateOrganization } = usePermissions()
  const { refetchOrganizations } = useOrganizations()
  const dispatch = useAppDispatch()
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    if (!canCreateOrganization) {
      router.replace("/global-settings/organizations")
    }
  }, [canCreateOrganization, router])
  const [formData, setFormData] = useState({
    brandName: "",
    domains: [""] as string[],
    countries: [] as string[],
    industries: [] as string[],
    regions: [] as string[],
    subRegions: [] as string[],
  })

  if (!canCreateOrganization) {
    return null
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const domainList = formData.domains.map((d) => d.trim()).filter(Boolean)
    if (!formData.brandName) {
      toast.error("Brand name is required")
      return
    }
    if (domainList.length === 0) {
      toast.error("At least one domain is required")
      return
    }

    setIsLoading(true)
    try {
      const createdBy = user?.id ? Number(user.id) : 1

      const orgData = {
        brandName: formData.brandName,
        domains: domainList,
        country: Array.isArray(formData.countries) ? formData.countries.map(String) : [],
        region: Array.isArray(formData.regions) ? formData.regions.map(String) : [],
        subRegions: Array.isArray(formData.subRegions) ? formData.subRegions.map(String) : [],
        industry: Array.isArray(formData.industries) ? formData.industries.map(String) : [],
        createdBy,
      }

      const response = await apiClient.post("/organizations", orgData)
      
      if (response.error) {
        toast.error(response.error || 'Failed to create organization')
      } else {
        toast.success('Organization created successfully')
        dispatch(clearCacheByPattern({ pattern: "/api/organizations" }))
        refetchOrganizations()
        dispatch(clearDashboardCache())
        const newId = response.data?.id ?? response.data?.data?.id
        if (newId != null) {
          router.push(`/global-settings/organizations/${newId}`)
        } else {
          router.push('/global-settings/organizations')
        }
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to create organization')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Building2 className="h-5 w-5" />
        <div>
          <h1 className="text-3xl font-bold">Create Organization</h1>
          <p className="text-sm text-muted-foreground">Create and manage organization profiles.</p>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardHeader>
            <CardTitle>Organization Profile</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Brand ID</p>
              <Input value="Auto-generated on save" disabled />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Brand Name</p>
              <Input 
                placeholder="Acme Security" 
                value={formData.brandName}
                onChange={(e) => setFormData(prev => ({ ...prev, brandName: e.target.value }))}
                required
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Domains</p>
              <p className="text-xs text-muted-foreground">At least one domain is required. Add more if needed.</p>
              <div className="space-y-2">
                {formData.domains.map((domain, index) => (
                  <div key={index} className="flex gap-2">
                    <Input
                      placeholder="acme-security.com"
                      value={domain}
                      onChange={(e) => {
                        const next = [...formData.domains]
                        next[index] = e.target.value
                        setFormData((prev) => ({ ...prev, domains: next }))
                      }}
                    />
                    {formData.domains.length > 1 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Remove domain"
                        onClick={() => {
                          const next = formData.domains.filter((_, i) => i !== index)
                          setFormData((prev) => ({ ...prev, domains: next }))
                        }}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    ) : null}
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setFormData((prev) => ({ ...prev, domains: [...prev.domains, ""] }))}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Add domain
                </Button>
              </div>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="countries">Countries</Label>
              <CountryMultiSelect
                selectedCountries={formData.countries}
                onChange={(countries) => setFormData(prev => ({ ...prev, countries }))}
                placeholder="Select countries..."
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="industries">Industries</Label>
              <IndustryMultiSelect
                selectedIndustries={formData.industries}
                onChange={(industries) => setFormData(prev => ({ ...prev, industries }))}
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
                onChange={(regions) => setFormData(prev => ({ ...prev, regions }))}
                placeholder="Select regions..."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="subRegions">Sub-Regions</Label>
              <SubRegionMultiSelect
                selectedSubRegions={formData.subRegions}
                onChange={(subRegions) => setFormData(prev => ({ ...prev, subRegions }))}
                placeholder="Select sub-regions..."
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Whitelisted Social Media Profiles</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          {[
            "Facebook",
            "Instagram",
            "X (Twitter)",
            "LinkedIn",
            "TikTok",
            "YouTube",
          ].map((platform) => (
            <div key={platform} className="space-y-1">
              <p className="text-xs text-muted-foreground">{platform}</p>
              <Input placeholder={`Official ${platform} URL`} />
            </div>
          ))}
        </CardContent>
      </Card>

      <form onSubmit={handleSubmit}>
        <div className="flex flex-wrap justify-end gap-2">
          <Button asChild variant="outline" className="bg-transparent" type="button">
            <Link href="/global-settings/organizations">Cancel</Link>
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creating...
              </>
            ) : (
              'Save & Apply'
            )}
          </Button>
        </div>
      </form>
    </div>
  )
}
