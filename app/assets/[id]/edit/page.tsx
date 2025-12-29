import Link from "next/link"
import { ArrowLeft, Save, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export default async function EditAssetPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  // Mock data - would fetch from API in production
  const asset = {
    id,
    name: "Corporate Website",
    type: "Web Application",
    identifier: "corporate.example.com",
    description: "Main corporate website serving marketing content and product information",
    criticality: "High",
    status: "Active",
    tags: "production, public-facing, marketing",
    owner: "Platform Team",
    ip: "192.168.1.100",
    location: "US-East-1",
    technologies: "Nginx, React, Node.js, AWS",
    ports: "80, 443",
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b border-border bg-card/50">
        <div className="flex items-center justify-between px-8 py-4">
          <div className="flex items-center gap-4">
            <Link href={`/assets/${id}`}>
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-semibold text-foreground">Edit Asset</h1>
              <p className="text-sm text-muted-foreground">{asset.name}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" className="text-destructive hover:bg-destructive/10 bg-transparent">
              <Trash2 className="mr-2 h-4 w-4" />
              Delete Asset
            </Button>
            <Link href={`/assets/${id}`}>
              <Button variant="outline">Cancel</Button>
            </Link>
            <Button className="bg-primary hover:bg-primary/90">
              <Save className="mr-2 h-4 w-4" />
              Save Changes
            </Button>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-4xl p-8">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
              <CardDescription>Primary details about the asset</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="name">Asset Name *</Label>
                  <Input id="name" defaultValue={asset.name} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="type">Asset Type *</Label>
                  <select
                    id="type"
                    defaultValue={asset.type}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="Domain">Domain</option>
                    <option value="Subdomain">Subdomain</option>
                    <option value="IP Address">IP Address</option>
                    <option value="API Endpoint">API Endpoint</option>
                    <option value="Web Application">Web Application</option>
                    <option value="Mobile App">Mobile App</option>
                    <option value="Cloud Resource">Cloud Resource</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="identifier">Identifier/URL *</Label>
                <Input id="identifier" defaultValue={asset.identifier} />
                <p className="text-xs text-muted-foreground">Domain, IP address, or URL</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea id="description" defaultValue={asset.description} rows={3} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Classification</CardTitle>
              <CardDescription>Categorize and prioritize this asset</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="criticality">Criticality *</Label>
                  <select
                    id="criticality"
                    defaultValue={asset.criticality}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="status">Status *</Label>
                  <select
                    id="status"
                    defaultValue={asset.status}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                    <option value="Pending">Pending Review</option>
                    <option value="Decommissioned">Decommissioned</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="tags">Tags</Label>
                <Input id="tags" defaultValue={asset.tags} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="owner">Owner/Team</Label>
                <Input id="owner" defaultValue={asset.owner} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Technical Details</CardTitle>
              <CardDescription>Optional technical information</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="ip">IP Address</Label>
                  <Input id="ip" defaultValue={asset.ip} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="location">Location</Label>
                  <Input id="location" defaultValue={asset.location} />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="technologies">Technologies Detected</Label>
                <Input id="technologies" defaultValue={asset.technologies} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="ports">Open Ports</Label>
                <Input id="ports" defaultValue={asset.ports} />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
