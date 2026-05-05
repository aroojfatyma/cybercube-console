"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Copy, KeyRound, RefreshCw, ShieldCheck } from "lucide-react"
import { useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import { fetchWithAuth } from "@/lib/utils"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"

type TaxiiCollectionOption = {
  id: string
  collectionId: string
  title: string
  description: string | null
}

type TaxiiKey = {
  id: string
  clientName: string
  subscriptionId: number
  keyPrefix: string | null
  status: string
  rateLimit: number | null
  createdAt: string
  revokedAt: string | null
  disabledReason: string | null
  lastUsedAt: string | null
  collections: TaxiiCollectionOption[]
}

type TaxiiKeysResponse = {
  subscriptionHasAccess: boolean
  availableCollections: TaxiiCollectionOption[]
  keys: TaxiiKey[]
}

type TaxiiEnabledSubscription = {
  id: number
  name: string
  publicId: string | null
}

type TaxiiSubscriptionsResponse = {
  subscriptions: TaxiiEnabledSubscription[]
}

type CreateKeyResponse = {
  apiKey: string
  key: TaxiiKey
}

async function readJsonResponse<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const message = typeof data?.error === "string" ? data.error : "Request failed"
    throw new Error(message)
  }
  return data as T
}

function formatDate(value: string | null): string {
  if (!value) return "Never"
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "Unknown" : date.toLocaleString()
}

export default function ApiKeysPage() {
  const searchParams = useSearchParams()
  const { profile, isLoading: profileLoading, isInternalUser } = useCurrentUserProfile()
  const subscriptionIdFromQuery = searchParams.get("subscriptionId")
  const defaultSubscriptionId = useMemo(() => {
    if (profile?.subscriptionId) return String(profile.subscriptionId)
    return subscriptionIdFromQuery ?? ""
  }, [profile?.subscriptionId, subscriptionIdFromQuery])

  const [subscriptionIdInput, setSubscriptionIdInput] = useState(defaultSubscriptionId)
  const [eligibleSubscriptions, setEligibleSubscriptions] = useState<TaxiiEnabledSubscription[]>([])
  const [isLoadingSubscriptions, setIsLoadingSubscriptions] = useState(false)
  const [data, setData] = useState<TaxiiKeysResponse | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [isRevokingId, setIsRevokingId] = useState<string | null>(null)
  const [keyPendingRevoke, setKeyPendingRevoke] = useState<TaxiiKey | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [clientName, setClientName] = useState("")
  const [selectedCollections, setSelectedCollections] = useState<string[]>([])
  const [newKey, setNewKey] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [appOrigin, setAppOrigin] = useState("")

  useEffect(() => {
    if (!isInternalUser && defaultSubscriptionId) {
      setSubscriptionIdInput(defaultSubscriptionId)
    }
  }, [defaultSubscriptionId, isInternalUser])

  useEffect(() => {
    setAppOrigin(window.location.origin)
  }, [])

  const loadEligibleSubscriptions = useCallback(async () => {
    if (!isInternalUser) return

    setIsLoadingSubscriptions(true)
    setError(null)
    try {
      const response = await fetchWithAuth("/api/cubeintel/taxii/subscriptions")
      const body = await readJsonResponse<TaxiiSubscriptionsResponse>(response)
      setEligibleSubscriptions(body.subscriptions)

      const querySubscriptionId = subscriptionIdFromQuery ?? ""
      const savedSubscriptionId =
        typeof window === "undefined" ? "" : window.localStorage.getItem("cubeintel.taxii.subscriptionId") ?? ""
      const currentIsEligible = body.subscriptions.some((subscription) => String(subscription.id) === subscriptionIdInput)
      const queryIsEligible = body.subscriptions.some((subscription) => String(subscription.id) === querySubscriptionId)
      const savedIsEligible = body.subscriptions.some((subscription) => String(subscription.id) === savedSubscriptionId)

      if (currentIsEligible) return
      if (queryIsEligible) {
        setSubscriptionIdInput(querySubscriptionId)
        return
      }
      if (savedIsEligible) {
        setSubscriptionIdInput(savedSubscriptionId)
        return
      }
      if (body.subscriptions.length === 1) {
        setSubscriptionIdInput(String(body.subscriptions[0].id))
        return
      }

      setSubscriptionIdInput("")
      setData(null)
    } catch (err) {
      setEligibleSubscriptions([])
      setData(null)
      setError(err instanceof Error ? err.message : "Failed to load TAXII-enabled subscriptions")
    } finally {
      setIsLoadingSubscriptions(false)
    }
  }, [isInternalUser, subscriptionIdFromQuery, subscriptionIdInput])

  const subscriptionId = Number(subscriptionIdInput)
  const hasValidSubscriptionId = Number.isInteger(subscriptionId) && subscriptionId > 0

  useEffect(() => {
    if (!profileLoading) {
      void loadEligibleSubscriptions()
    }
  }, [profileLoading, loadEligibleSubscriptions])

  useEffect(() => {
    if (hasValidSubscriptionId && typeof window !== "undefined") {
      window.localStorage.setItem("cubeintel.taxii.subscriptionId", String(subscriptionId))
    }
  }, [hasValidSubscriptionId, subscriptionId])

  const loadKeys = useCallback(async () => {
    if (!hasValidSubscriptionId) {
      setData(null)
      return
    }

    setIsLoading(true)
    setError(null)
    try {
      const response = await fetchWithAuth(`/api/cubeintel/taxii/keys?subscriptionId=${subscriptionId}`)
      const body = await readJsonResponse<TaxiiKeysResponse>(response)
      setData(body)
      setSelectedCollections((current) => {
        if (current.length > 0) return current
        const allIocs = body.availableCollections.find((collection) => collection.collectionId === "all-iocs")
        return allIocs ? [allIocs.collectionId] : body.availableCollections.slice(0, 1).map((c) => c.collectionId)
      })
    } catch (err) {
      setData(null)
      setError(err instanceof Error ? err.message : "Failed to load TAXII keys")
    } finally {
      setIsLoading(false)
    }
  }, [hasValidSubscriptionId, subscriptionId])

  useEffect(() => {
    if (!profileLoading && (!isInternalUser || eligibleSubscriptions.length > 0)) {
      void loadKeys()
    }
  }, [profileLoading, isInternalUser, eligibleSubscriptions.length, loadKeys])

  const toggleCollection = (collectionId: string, checked: boolean) => {
    setSelectedCollections((current) => {
      if (checked) return Array.from(new Set([...current, collectionId]))
      return current.filter((id) => id !== collectionId)
    })
  }

  const createKey = async () => {
    if (!hasValidSubscriptionId || !clientName.trim()) return

    setIsCreating(true)
    setError(null)
    try {
      const response = await fetchWithAuth("/api/cubeintel/taxii/keys", {
        method: "POST",
        body: JSON.stringify({
          subscriptionId,
          clientName: clientName.trim(),
          collectionIds: selectedCollections,
        }),
      })
      const body = await readJsonResponse<CreateKeyResponse>(response)
      setNewKey(body.apiKey)
      setClientName("")
      await loadKeys()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create TAXII key")
    } finally {
      setIsCreating(false)
    }
  }

  const revokeKey = async (key: TaxiiKey) => {
    if (!hasValidSubscriptionId || key.status !== "active") return

    setIsRevokingId(key.id)
    setError(null)
    try {
      const response = await fetchWithAuth(`/api/cubeintel/taxii/keys/${key.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          subscriptionId,
          revoke: true,
          disabledReason: "Revoked from CubeIntel API Keys UI",
        }),
      })
      await readJsonResponse<{ key: TaxiiKey }>(response)
      setKeyPendingRevoke(null)
      await loadKeys()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to revoke TAXII key")
    } finally {
      setIsRevokingId(null)
    }
  }

  const copyNewKey = async () => {
    if (!newKey) return
    await navigator.clipboard.writeText(newKey)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const closeModal = () => {
    setOpen(false)
    setNewKey(null)
    setCopied(false)
    setClientName("")
  }

  const handleCreateDialogOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setOpen(true)
      return
    }

    if (isCreating) return
    closeModal()
  }

  const usageBaseUrl = appOrigin || "https://<your-console-domain>"

  return (
    <div className="space-y-6">
      <CubeIntelPageHeader
        title="TAXII API Keys"
        description="Manage subscription-scoped TAXII/STIX API keys for external CTI tools."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={loadKeys} disabled={isLoading || !hasValidSubscriptionId}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Refresh
            </Button>
            <Dialog open={open} onOpenChange={handleCreateDialogOpenChange}>
            <DialogTrigger asChild>
              <Button size="sm" disabled={!data?.subscriptionHasAccess || data.availableCollections.length === 0}>
                <KeyRound className="mr-2 h-4 w-4" />
                Create TAXII Key
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Create TAXII API Key</DialogTitle>
                <DialogDescription>
                  The secret key is shown once. Store it securely before closing this dialog.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 text-sm">
                <div className="space-y-2">
                  <label className="text-sm font-medium" htmlFor="taxii-client-name">
                    Key name
                  </label>
                  <Input
                    id="taxii-client-name"
                    value={clientName}
                    onChange={(event) => setClientName(event.target.value)}
                    placeholder="SOC integration"
                    disabled={Boolean(newKey)}
                  />
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium">Allowed collections</p>
                  <div className="space-y-2 rounded-lg border border-border p-3">
                    {(data?.availableCollections ?? []).map((collection) => (
                      <label key={collection.collectionId} className="flex items-start gap-3 text-sm">
                        <Checkbox
                          checked={selectedCollections.includes(collection.collectionId)}
                          disabled={Boolean(newKey)}
                          onCheckedChange={(checked) => toggleCollection(collection.collectionId, checked === true)}
                        />
                        <span>
                          <span className="font-medium">{collection.title}</span>
                          <span className="ml-2 font-mono text-xs text-muted-foreground">{collection.collectionId}</span>
                          {collection.description ? (
                            <span className="block text-xs text-muted-foreground">{collection.description}</span>
                          ) : null}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
                {!newKey ? (
                  <Button
                    onClick={createKey}
                    disabled={isCreating || !clientName.trim() || selectedCollections.length === 0}
                  >
                    {isCreating ? "Creating..." : "Generate Key"}
                  </Button>
                ) : null}
                {newKey && (
                  <div className="space-y-3 rounded-lg border border-border bg-muted/20 p-3">
                    <div>
                      <p className="text-xs text-muted-foreground">Your new key</p>
                      <p className="break-all font-mono text-xs text-foreground">{newKey}</p>
                    </div>
                    <Button size="sm" variant="outline" onClick={copyNewKey}>
                      <Copy className="mr-2 h-4 w-4" />
                      {copied ? "Copied" : "Copy Key"}
                    </Button>
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  Warning: this key will not be shown again after closing.
                </p>
              </div>
              <DialogFooter>
                <Button variant="outline" className="bg-transparent" onClick={closeModal}>
                  Close
                </Button>
              </DialogFooter>
            </DialogContent>
            </Dialog>
          </div>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Subscription Scope</CardTitle>
          <CardDescription>
            TAXII keys belong to one subscription and only work while that subscription has TAXII/STIX API access.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isInternalUser ? (
            <div className="max-w-md space-y-2">
              <label className="text-sm font-medium">TAXII-enabled subscription</label>
              <Select
                value={subscriptionIdInput}
                onValueChange={(value) => {
                  setSubscriptionIdInput(value)
                  setData(null)
                }}
                disabled={isLoadingSubscriptions || eligibleSubscriptions.length === 0}
              >
                <SelectTrigger className="w-full">
                  <SelectValue
                    placeholder={
                      isLoadingSubscriptions
                        ? "Loading TAXII-enabled subscriptions..."
                        : "Select a TAXII-enabled subscription"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {eligibleSubscriptions.map((subscription) => (
                    <SelectItem key={subscription.id} value={String(subscription.id)}>
                      {subscription.name} #{subscription.id}
                      {subscription.publicId ? ` (${subscription.publicId})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {eligibleSubscriptions.length === 0 && !isLoadingSubscriptions ? (
                <p className="text-xs text-muted-foreground">
                  No active subscriptions currently have TAXII/STIX API enabled.
                </p>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Current subscription: <span className="font-mono text-foreground">{subscriptionIdInput || "Not resolved"}</span>
            </p>
          )}

          {error ? (
            <Alert variant="destructive">
              <AlertTitle>Unable to manage TAXII keys</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          {data ? (
            <Alert>
              <ShieldCheck className="h-4 w-4" />
              <AlertTitle>{data.subscriptionHasAccess ? "TAXII/STIX API Enabled" : "TAXII/STIX API Not Enabled"}</AlertTitle>
              <AlertDescription>
                {data.subscriptionHasAccess
                  ? `${data.availableCollections.length} collection(s) are available for key assignment.`
                  : "Enable the TAXII/STIX API module on this subscription before creating keys."}
              </AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {(data?.keys ?? []).map((key) => (
          <Card key={key.id}>
            <CardHeader className="space-y-2">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <CardTitle className="text-base">{key.clientName}</CardTitle>
                  <CardDescription className="font-mono text-xs">
                    {key.keyPrefix ? `${key.keyPrefix}...` : "No prefix stored"}
                  </CardDescription>
                </div>
                <Badge variant={key.status === "active" ? "default" : "secondary"}>{key.status}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="grid gap-2 text-xs text-muted-foreground">
                <p>Created: {formatDate(key.createdAt)}</p>
                <p>Last used: {formatDate(key.lastUsedAt)}</p>
                {key.revokedAt ? <p>Revoked: {formatDate(key.revokedAt)}</p> : null}
                {key.disabledReason ? <p>Reason: {key.disabledReason}</p> : null}
              </div>
              <Separator />
              <div>
                <p className="mb-2 text-xs font-medium uppercase text-muted-foreground">Collections</p>
                <div className="flex flex-wrap gap-2">
                  {key.collections.length > 0 ? (
                    key.collections.map((collection) => (
                      <Badge key={collection.collectionId} variant="outline">
                        {collection.collectionId}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-xs text-muted-foreground">No collections assigned</span>
                  )}
                </div>
              </div>
              {key.status === "active" ? (
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => setKeyPendingRevoke(key)}
                  disabled={isRevokingId === key.id}
                >
                  {isRevokingId === key.id ? "Revoking..." : "Revoke Key"}
                </Button>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>

      {data && data.keys.length === 0 && !isLoading ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No TAXII keys exist for this subscription yet.
          </CardContent>
        </Card>
      ) : null}

      {isLoading ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">Loading TAXII keys...</CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Usage</CardTitle>
          <CardDescription>Use the generated key as a bearer token with TAXII 2.1 clients.</CardDescription>
        </CardHeader>
        <CardContent>
          <pre className="overflow-x-auto rounded-lg border border-border bg-muted/20 p-4 text-xs text-foreground">{`GET ${usageBaseUrl}/taxii2/
GET ${usageBaseUrl}/taxii2/collections/
GET ${usageBaseUrl}/taxii2/collections/<collection-id>/objects/?limit=100
Authorization: Bearer <YOUR_TAXII_KEY>
Accept: application/taxii+json;version=2.1`}</pre>
        </CardContent>
      </Card>

      <AlertDialog open={Boolean(keyPendingRevoke)} onOpenChange={(nextOpen) => !nextOpen && setKeyPendingRevoke(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke TAXII key?</AlertDialogTitle>
            <AlertDialogDescription>
              This will immediately disable{" "}
              <span className="font-medium text-foreground">{keyPendingRevoke?.clientName ?? "this key"}</span>.
              Existing TAXII clients using it will stop working.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={Boolean(isRevokingId)}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={Boolean(isRevokingId) || !keyPendingRevoke}
              onClick={(event) => {
                event.preventDefault()
                if (keyPendingRevoke) {
                  void revokeKey(keyPendingRevoke)
                }
              }}
            >
              {isRevokingId ? "Revoking..." : "Revoke key"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
