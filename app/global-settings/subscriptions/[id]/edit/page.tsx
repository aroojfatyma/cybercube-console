"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter, useParams } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { ShieldCheck, Loader2 } from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { toast } from "sonner"

interface Subscription {
  id?: string | number
  subscriptionName?: string
  name?: string
  startDate?: string
  endDate?: string
  termStart?: string
  termEnd?: string
  platformAccess?: string[]
  numberOfUsers?: number
  status?: string
}

export default function EditSubscriptionPage() {
  const router = useRouter()
  const params = useParams()
  const id = params?.id as string
  const [isLoading, setIsLoading] = useState(false)
  const [isLoadingSub, setIsLoadingSub] = useState(true)
  const [subscriptionName, setSubscriptionName] = useState("")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [platformAccess, setPlatformAccess] = useState<string[]>([])
  const [numberOfUsers, setNumberOfUsers] = useState("")
  const [status, setStatus] = useState<string>("")

  useEffect(() => {
    if (!id) return
    const fetchSub = async () => {
      setIsLoadingSub(true)
      try {
        const response = await apiClient.get<Subscription>(`/subscriptions/${id}`)
        if (response.error || !response.data) {
          toast.error(response.error || "Failed to load subscription")
          router.push("/global-settings/subscriptions")
          return
        }
        const sub = response.data
        setSubscriptionName(sub.subscriptionName || sub.name || "")
        setStartDate(sub.startDate || sub.termStart || "")
        setEndDate(sub.endDate || sub.termEnd || "")
        setPlatformAccess(Array.isArray(sub.platformAccess) ? sub.platformAccess : [])
        setNumberOfUsers(sub.numberOfUsers?.toString() ?? "")
        setStatus(sub.status || "Draft")
      } catch (err: any) {
        toast.error(err.message || "Failed to load subscription")
        router.push("/global-settings/subscriptions")
      } finally {
        setIsLoadingSub(false)
      }
    }
    fetchSub()
  }, [id, router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!id) return
    if (!subscriptionName.trim() || !startDate || !endDate || platformAccess.length === 0 || !numberOfUsers) {
      toast.error("Please fill all required fields")
      return
    }
    if (new Date(startDate) >= new Date(endDate)) {
      toast.error("End date must be after start date")
      return
    }
    setIsLoading(true)
    try {
      const response = await apiClient.patch(`/subscriptions/${id}`, {
        subscriptionName: subscriptionName.trim(),
        startDate,
        endDate,
        platformAccess,
        numberOfUsers: Number(numberOfUsers),
      })
      if (response.error) {
        toast.error(response.error || "Failed to update subscription")
      } else {
        toast.success("Subscription updated successfully")
        router.push(`/global-settings/subscriptions/${id}`)
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to update subscription")
    } finally {
      setIsLoading(false)
    }
  }

  const togglePlatform = (platform: string) => {
    setPlatformAccess((prev) =>
      prev.includes(platform) ? prev.filter((p) => p !== platform) : [...prev, platform]
    )
  }

  if (isLoadingSub) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <ShieldCheck className="h-5 w-5" />
        <div>
          <h1 className="text-3xl font-bold">Edit Subscription</h1>
          <p className="text-sm text-muted-foreground">Update subscription details. Changes do not trigger activation.</p>
        </div>
        <Badge variant="secondary">{status}</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Subscription Details</CardTitle>
          <p className="text-sm text-muted-foreground">Same fields as the create flow; save updates the subscription without activating.</p>
        </CardHeader>
        <CardContent className="space-y-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="subscriptionName">Subscription Name *</Label>
              <Input
                id="subscriptionName"
                value={subscriptionName}
                onChange={(e) => setSubscriptionName(e.target.value)}
                placeholder="Enter subscription name"
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="startDate">Start Date *</Label>
                <Input
                  id="startDate"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="endDate">End Date *</Label>
                <Input
                  id="endDate"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Platform Access *</Label>
              <div className="space-y-2">
                {["EASM", "DRP", "CUBEINTEL"].map((platform) => (
                  <div key={platform} className="flex items-center space-x-2">
                    <Checkbox
                      id={`platform-${platform}`}
                      checked={platformAccess.includes(platform)}
                      onCheckedChange={() => togglePlatform(platform)}
                    />
                    <label
                      htmlFor={`platform-${platform}`}
                      className="text-sm font-medium leading-none cursor-pointer"
                    >
                      {platform === "EASM" ? "EASM (CubeSight)" : platform === "DRP" ? "DRP (CubeX)" : "CubeIntel"}
                    </label>
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="numberOfUsers">Number of Users *</Label>
              <Input
                id="numberOfUsers"
                type="number"
                min={1}
                value={numberOfUsers}
                onChange={(e) => setNumberOfUsers(e.target.value)}
                placeholder="Enter number of users"
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button asChild variant="outline" type="button">
                <Link href={`/global-settings/subscriptions/${id}`}>Cancel</Link>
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
        </CardContent>
      </Card>
    </div>
  )
}
