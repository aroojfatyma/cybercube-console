"use client"

import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Building2, FileCheck2 } from "lucide-react"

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
              <Input placeholder="Acme Security" />
            </div>
            <div className="space-y-2 md:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Brand Domain</p>
              <Input placeholder="acme-security.com" />
              <p className="text-xs text-muted-foreground">Required for organization creation.</p>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Country</p>
              <Select>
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
              <Select>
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
                <Checkbox />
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

      <div className="flex flex-wrap justify-end gap-2">
        <Button asChild variant="outline" className="bg-transparent">
          <Link href="/global-settings/organizations">Cancel</Link>
        </Button>
        <Button>Save & Apply</Button>
      </div>
    </div>
  )
}
