"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Building2, FileCheck2, Loader2 } from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { toast } from "sonner"
import { useAuth } from "@/contexts/auth-context"

const industries = [
  "Technology",
  "Finance",
  "Healthcare",
  "Retail",
  "Energy",
  "Telecom",
  "Manufacturing",
  "Government",
  "Education",
  "Hospitality",
]

const regionOptions = [
  "Global",
  "North America",
  "South America",
  "Europe",
  "Middle East",
  "Africa",
  "APAC",
  "ANZ",
  "South Asia",
  "Southeast Asia",
]

export default function NewOrganizationPage() {
  const router = useRouter()
  const { user } = useAuth()
  const [isLoading, setIsLoading] = useState(false)
  const [formData, setFormData] = useState({
    brandName: "",
    domain: "",
    country: "",
    industry: "",
    region: "",
    regions: [] as string[],
  })

  const handleRegionToggle = (region: string) => {
    setFormData(prev => ({
      ...prev,
      regions: prev.regions.includes(region)
        ? prev.regions.filter(r => r !== region)
        : [...prev.regions, region]
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.brandName || !formData.domain) {
      toast.error('Brand name and domain are required')
      return
    }

    setIsLoading(true)
    try {
      // Get createdBy from user context or default to 1
      const createdBy = user?.id ? Number(user.id) : 1
      
      // API expects region as a single string, not array
      const region = formData.region || (formData.regions.length > 0 ? formData.regions[0] : undefined)
      
      const orgData = {
        brandName: formData.brandName,
        domain: formData.domain,
        country: formData.country || undefined,
        industry: formData.industry || undefined,
        region: region,
        createdBy: createdBy
      }
      
      const response = await apiClient.post('/organizations', orgData)
      
      if (response.error) {
        toast.error(response.error || 'Failed to create organization')
      } else {
        toast.success('Organization created successfully')
        router.push('/global-settings/organizations')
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
          <p className="text-sm text-muted-foreground">Profiles apply globally across all products.</p>
        </div>
        <Badge variant="secondary">Applies globally</Badge>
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
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Brand Domain</p>
              <Input 
                placeholder="acme-security.com" 
                value={formData.domain}
                onChange={(e) => setFormData(prev => ({ ...prev, domain: e.target.value }))}
                required
              />
              <p className="text-xs text-muted-foreground">Required for organization creation.</p>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Country</p>
              <Select value={formData.country} onValueChange={(value) => setFormData(prev => ({ ...prev, country: value }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Select country" />
                </SelectTrigger>
                <SelectContent>
                  {[
                    "United States",
                    "United Kingdom",
                    "Germany",
                    "UAE",
                    "Singapore",
                    "Canada",
                    "Australia",
                  ].map((country) => (
                    <SelectItem key={country} value={country}>
                      {country}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Industry</p>
              <Select value={formData.industry} onValueChange={(value) => setFormData(prev => ({ ...prev, industry: value }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Select industry" />
                </SelectTrigger>
                <SelectContent>
                  {industries.map((industry) => (
                    <SelectItem key={industry} value={industry}>
                      {industry}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Regions</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2">
            {regionOptions.map((region) => (
              <label key={region} className="flex items-center gap-2 text-sm">
                <Checkbox 
                  checked={formData.regions.includes(region)}
                  onCheckedChange={() => handleRegionToggle(region)}
                />
                <span>{region}</span>
              </label>
            ))}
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

      <Card className="border border-border bg-muted/20">
        <CardContent className="flex items-center gap-3 p-4 text-sm text-muted-foreground">
          <FileCheck2 className="h-4 w-4" />
          Changes apply across CubeSight + CubeX + CubeIntel immediately.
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
