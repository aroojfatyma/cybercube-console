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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { CubeIntelTaxiiUsageGuide } from "@/components/cubeintel-taxii-usage-guide"
import { fetchWithAuth } from "@/lib/utils"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { useCubeIntelRbac } from "@/hooks/use-cubeintel-rbac"
import { CubeIntelManageIntegrationsGuard } from "@/components/cubeintel/cubeintel-permission-guard"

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

type TaxiiAccessResponse = {
  subscriptionId: number
  subscriptionName: string | null
  publicId: string | null
  subscriptionHasAccess: boolean
  availableCollections: TaxiiCollectionOption[]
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

function formatKeyPrefix(value: string | null): string {
  if (!value) return "No prefix stored"
  return `${value}****`
}

const CODE_FONT_STACK = `"JetBrains Mono", "Fira Code", "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace`

export default function ApiKeysPage() {
  const searchParams = useSearchParams()
  const { profile, isLoading: profileLoading } = useCurrentUserProfile()
  const { canManageIntegrations, isInternalActor } = useCubeIntelRbac()
  const subscriptionIdFromQuery = searchParams.get("subscriptionId")
  const defaultSubscriptionId = useMemo(() => {
    if (profile?.subscriptionId) return String(profile.subscriptionId)
    return subscriptionIdFromQuery ?? ""
  }, [profile?.subscriptionId, subscriptionIdFromQuery])

  const [subscriptionIdInput, setSubscriptionIdInput] = useState(defaultSubscriptionId)
  const [eligibleSubscriptions, setEligibleSubscriptions] = useState<TaxiiEnabledSubscription[]>([])
  const [isLoadingSubscriptions, setIsLoadingSubscriptions] = useState(false)
  const [access, setAccess] = useState<TaxiiAccessResponse | null>(null)
  const [isLoadingAccess, setIsLoadingAccess] = useState(false)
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

  useEffect(() => {
    if (!isInternalActor && defaultSubscriptionId) {
      setSubscriptionIdInput(defaultSubscriptionId)
    }
  }, [defaultSubscriptionId, isInternalActor])

  const loadEligibleSubscriptions = useCallback(async () => {
    if (!isInternalActor || !canManageIntegrations) return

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
  }, [canManageIntegrations, isInternalActor, subscriptionIdFromQuery, subscriptionIdInput])

  const subscriptionId = Number(subscriptionIdInput)
  const hasValidSubscriptionId = Number.isInteger(subscriptionId) && subscriptionId > 0
  const subscriptionHasAccess = data?.subscriptionHasAccess ?? access?.subscriptionHasAccess ?? false
  const availableCollections = data?.availableCollections ?? access?.availableCollections ?? []
  const currentSubscriptionName = access?.subscriptionName?.trim() || "Current subscription"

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

  const loadTaxiiAccess = useCallback(async () => {
    if (isInternalActor || !hasValidSubscriptionId) {
      setAccess(null)
      return
    }

    setIsLoadingAccess(true)
    setError(null)
    try {
      const response = await fetchWithAuth(`/api/cubeintel/taxii/access?subscriptionId=${subscriptionId}`)
      const body = await readJsonResponse<TaxiiAccessResponse>(response)
      setAccess(body)
      if (!body.subscriptionHasAccess) {
        setData(null)
      }
    } catch (err) {
      setAccess(null)
      setData(null)
      setError(err instanceof Error ? err.message : "Failed to resolve TAXII access")
    } finally {
      setIsLoadingAccess(false)
    }
  }, [hasValidSubscriptionId, isInternalActor, subscriptionId])

  useEffect(() => {
    if (!profileLoading) {
      void loadTaxiiAccess()
    }
  }, [profileLoading, loadTaxiiAccess])

  const loadKeys = useCallback(async () => {
    if (!hasValidSubscriptionId) {
      setData(null)
      return
    }
    if (!isInternalActor && access?.subscriptionHasAccess !== true) {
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
  }, [access?.subscriptionHasAccess, hasValidSubscriptionId, isInternalActor, subscriptionId])

  useEffect(() => {
    if (!profileLoading && (!isInternalActor || eligibleSubscriptions.length > 0)) {
      void loadKeys()
    }
  }, [profileLoading, isInternalActor, eligibleSubscriptions.length, access?.subscriptionHasAccess, loadKeys])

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

  return (
    <CubeIntelManageIntegrationsGuard redirectTo="/cubeintel/dashboard">
    <div className="space-y-6">
      <CubeIntelPageHeader
        title="TAXII API Keys"
        description="Manage subscription-scoped TAXII/STIX API keys for external CTI tools."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={loadKeys}
              disabled={isLoading || isLoadingAccess || !hasValidSubscriptionId || !subscriptionHasAccess}
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Refresh
            </Button>
            <Dialog open={open} onOpenChange={handleCreateDialogOpenChange}>
            <DialogTrigger asChild>
              <Button
                size="sm"
                disabled={!canManageIntegrations || !subscriptionHasAccess || availableCollections.length === 0}
              >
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
                  <div className="space-y-3 rounded-xl border border-border bg-slate-950/40 p-4">
                    <div className="space-y-2">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Your new key</p>
                      <pre className="overflow-x-auto rounded-lg border border-white/10 bg-slate-950/70 px-4 py-3 text-[13px] leading-6 text-slate-100">
                        <code style={{ fontFamily: CODE_FONT_STACK }} className="whitespace-pre-wrap break-all">
                          {newKey}
                        </code>
                      </pre>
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
          {isInternalActor ? (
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
              Current subscription: <span className="text-foreground">{currentSubscriptionName}</span>
            </p>
          )}

          {error ? (
            <Alert variant="destructive">
              <AlertTitle>Unable to manage TAXII keys</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          {isLoadingAccess ? (
            <Alert>
              <ShieldCheck className="h-4 w-4" />
              <AlertTitle>Checking TAXII/STIX API Access</AlertTitle>
              <AlertDescription>Resolving this subscription&apos;s TAXII/STIX API entitlement.</AlertDescription>
            </Alert>
          ) : data || access ? (
            <Alert>
              <ShieldCheck className="h-4 w-4" />
              <AlertTitle>{subscriptionHasAccess ? "TAXII/STIX API Enabled" : "TAXII/STIX API Not Enabled"}</AlertTitle>
              <AlertDescription>
                {subscriptionHasAccess
                  ? `${availableCollections.length} collection(s) are available for key assignment.`
                  : "TAXII/STIX API is not enabled for this subscription. Contact your account manager or admin to enable this integration."}
              </AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      {data && data.subscriptionHasAccess && !isLoading ? (
        <Card>
          <CardHeader>
            <CardTitle>TAXII Keys</CardTitle>
            <CardDescription>Manage generated keys and assigned readable collections.</CardDescription>
          </CardHeader>
          <CardContent>
            {data.keys.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">
                No TAXII keys exist for this subscription yet.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Key</TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Status</TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Collections
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Created
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Last Used
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Revoked
                    </TableHead>
                    <TableHead className="text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.keys.map((key) => (
                    <TableRow key={key.id}>
                      <TableCell>
                        <div className="space-y-1">
                          <p className="font-medium text-foreground">{key.clientName}</p>
                          <p className="font-mono text-xs text-muted-foreground">
                            {formatKeyPrefix(key.keyPrefix)}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={key.status === "active" ? "default" : "secondary"}>{key.status}</Badge>
                      </TableCell>
                      <TableCell className="max-w-xs whitespace-normal">
                        <div className="flex flex-wrap gap-1.5">
                          {key.collections.length > 0 ? (
                            key.collections.map((collection) => (
                              <Badge key={collection.collectionId} variant="outline">
                                {collection.collectionId}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-xs text-muted-foreground">None</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{formatDate(key.createdAt)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{formatDate(key.lastUsedAt)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{formatDate(key.revokedAt)}</TableCell>
                      <TableCell className="text-right">
                        {key.status === "active" && canManageIntegrations ? (
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => setKeyPendingRevoke(key)}
                            disabled={isRevokingId === key.id}
                          >
                            {isRevokingId === key.id ? "Revoking..." : "Revoke"}
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground/60">No actions</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      ) : null}

      {isLoading ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">Loading TAXII keys...</CardContent>
        </Card>
      ) : null}

      {subscriptionHasAccess ? <CubeIntelTaxiiUsageGuide /> : null}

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
    </CubeIntelManageIntegrationsGuard>
  )
}
