"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { Bell, Check, Clock, Copy, Eye, EyeOff, Key, User } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useCubeVisionUI } from "@/hooks/use-cubevision-ui"
import { usePlatformRbac } from "@/hooks/use-platform-rbac"
import { cn } from "@/lib/utils"

type SettingsTab = "profile" | "notifications" | "api" | "audit"
type RegulatorRole = "Government" | "Central Bank" | "Sector Regulator"

const auditLog = [
  { action: "Viewed collection", target: "GCC Banking Sector Q2 2026", time: "2026-03-17T09:12:00Z", ip: "10.2.14.88" },
  { action: "Opened entity detail", target: "Al Rajhi Bank", time: "2026-03-17T09:11:00Z", ip: "10.2.14.88" },
  { action: "Acknowledged alert", target: "Alert #a6 - Gulf International Bank", time: "2026-03-17T09:08:00Z", ip: "10.2.14.88" },
  { action: "Viewed collection", target: "KSA + Kuwait Energy Sector", time: "2026-03-16T15:44:00Z", ip: "10.2.14.88" },
  { action: "Generated report", target: "GCC Banking Q1 2026 - Executive Risk Summary", time: "2026-03-16T14:30:00Z", ip: "10.2.14.88" },
  { action: "Logged in", target: "CubeVision platform", time: "2026-03-16T09:00:00Z", ip: "10.2.14.88" },
]

const tabs: Array<{ id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "profile", label: "Profile", icon: User },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "api", label: "API Access", icon: Key },
  { id: "audit", label: "Audit Log", icon: Clock },
]

export default function CubeVisionSettingsPage() {
  const router = useRouter()
  const { canViewCubeVision, isInternalUser } = usePlatformRbac()
  const canAccessSettings = canViewCubeVision && isInternalUser
  const { activeCollection } = useCubeVisionUI()
  const [activeTab, setActiveTab] = useState<SettingsTab>("profile")
  const [name, setName] = useState("Hassan Zia")
  const [organization, setOrganization] = useState("CyberCube Regulatory Team")
  const [role, setRole] = useState<RegulatorRole>("Central Bank")
  const [emailAlerts, setEmailAlerts] = useState(true)
  const [criticalOnly, setCriticalOnly] = useState(false)
  const [weeklyDigest, setWeeklyDigest] = useState(true)
  const [showKey, setShowKey] = useState(false)
  const [copied, setCopied] = useState(false)
  const [saved, setSaved] = useState(false)

  const apiKey = "cvapi_prod_xK8mN2pLqR4vT7wY9zA3bC5dE6fG0hI"

  const collectionContextLabel = useMemo(
    () => (activeCollection ? `Collection: ${activeCollection.name}` : "Collection: not selected"),
    [activeCollection],
  )

  useEffect(() => {
    if (!canAccessSettings) {
      router.replace("/cubevision/dashboard")
    }
  }, [canAccessSettings, router])

  function handleSave() {
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  async function handleCopy() {
    await navigator.clipboard.writeText(apiKey)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (!canAccessSettings) return null

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">Settings</Badge>
          <Badge variant="outline">{collectionContextLabel}</Badge>
        </div>
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">Settings</h1>
          <p className="text-sm text-muted-foreground">
            Manage your profile, alerts, API access, and workspace activity preferences.
          </p>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[220px_1fr]">
        <div className="space-y-2">
          {tabs.map((tab) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors",
                  activeTab === tab.id
                    ? "border-primary bg-primary/5 text-foreground"
                    : "border-border/70 bg-card text-muted-foreground hover:bg-muted/30",
                )}
              >
                <Icon className="h-4 w-4" />
                <span className="text-sm font-medium">{tab.label}</span>
              </button>
            )
          })}
        </div>

        <Card className="border-border/70">
          <CardContent className="p-6">
            {activeTab === "profile" && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-semibold text-foreground">Profile</h2>
                  <p className="text-sm text-muted-foreground">Basic user and role information for the CubeVision workspace.</p>
                </div>

                <div className="flex items-center gap-4 rounded-xl border bg-muted/20 p-4">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-lg font-semibold text-primary">
                    {name
                      .split(" ")
                      .map((part) => part[0])
                      .slice(0, 2)
                      .join("")}
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">{name}</p>
                    <p className="text-sm text-muted-foreground">hassan.zia@cybercube.io</p>
                    <p className="mt-1 text-xs text-muted-foreground">{role}</p>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <p className="mb-2 text-sm font-medium text-foreground">Full name</p>
                    <Input value={name} onChange={(event) => setName(event.target.value)} />
                  </div>
                  <div>
                    <p className="mb-2 text-sm font-medium text-foreground">Email</p>
                    <Input value="hassan.zia@cybercube.io" disabled />
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-sm font-medium text-foreground">Organization</p>
                  <Input value={organization} onChange={(event) => setOrganization(event.target.value)} />
                </div>

                <div>
                  <p className="mb-2 text-sm font-medium text-foreground">Regulatory role</p>
                  <div className="flex flex-wrap gap-2">
                    {(["Government", "Central Bank", "Sector Regulator"] as RegulatorRole[]).map((candidateRole) => (
                      <Button
                        key={candidateRole}
                        variant={role === candidateRole ? "default" : "outline"}
                        onClick={() => setRole(candidateRole)}
                      >
                        {candidateRole}
                      </Button>
                    ))}
                  </div>
                </div>

                <Button onClick={handleSave}>{saved ? <><Check className="mr-2 h-4 w-4" />Saved</> : "Save Changes"}</Button>
              </div>
            )}

            {activeTab === "notifications" && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-semibold text-foreground">Notifications</h2>
                  <p className="text-sm text-muted-foreground">Control how CubeVision communicates new findings and updates.</p>
                </div>

                {[
                  {
                    label: "Email alerts for new findings",
                    sub: "Receive notifications when new alerts trigger in your monitored collections.",
                    checked: emailAlerts,
                    set: setEmailAlerts,
                  },
                  {
                    label: "Critical alerts only",
                    sub: "Only notify for critical-severity signals across all collections.",
                    checked: criticalOnly,
                    set: setCriticalOnly,
                  },
                  {
                    label: "Weekly intelligence digest",
                    sub: "Receive a periodic summary of collection activity and posture changes.",
                    checked: weeklyDigest,
                    set: setWeeklyDigest,
                  },
                ].map((item) => (
                  <div key={item.label} className="flex items-center justify-between gap-4 rounded-xl border bg-muted/20 p-4">
                    <div>
                      <p className="text-sm font-medium text-foreground">{item.label}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{item.sub}</p>
                    </div>
                    <Button variant={item.checked ? "default" : "outline"} onClick={() => item.set(!item.checked)}>
                      {item.checked ? "On" : "Off"}
                    </Button>
                  </div>
                ))}

                <div>
                  <p className="mb-2 text-sm font-medium text-foreground">Webhook URL</p>
                  <Input placeholder="https://hooks.yourorg.com/cubevision-alerts" />
                  <p className="mt-2 text-xs text-muted-foreground">Optional endpoint for forwarding alert payloads as JSON.</p>
                </div>

                <Button onClick={handleSave}>{saved ? <><Check className="mr-2 h-4 w-4" />Saved</> : "Save Preferences"}</Button>
              </div>
            )}

            {activeTab === "api" && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-semibold text-foreground">API Access</h2>
                  <p className="text-sm text-muted-foreground">Read-only programmatic access inherits your current workspace permissions.</p>
                </div>

                <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 text-sm text-muted-foreground">
                  API keys should be treated as sensitive credentials. Rotate immediately if you suspect compromise.
                </div>

                <div>
                  <p className="mb-2 text-sm font-medium text-foreground">Your API key</p>
                  <div className="flex gap-2">
                    <div className="flex flex-1 items-center gap-3 rounded-xl border bg-muted/20 px-3 py-2">
                      <Key className="h-4 w-4 text-muted-foreground" />
                      <span className="flex-1 font-mono text-sm text-foreground">
                        {showKey ? apiKey : "•".repeat(32)}
                      </span>
                    </div>
                    <Button variant="outline" onClick={() => setShowKey((value) => !value)}>
                      {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                    <Button variant="outline" onClick={handleCopy}>
                      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>

                <Card className="border-border/70">
                  <CardHeader>
                    <CardTitle className="text-base">Example usage</CardTitle>
                    <CardDescription>Prototype example for future API documentation integration</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <pre className="overflow-x-auto rounded-xl border bg-muted/20 p-4 text-xs text-foreground">
{`curl -H "Authorization: Bearer ${apiKey.slice(0, 20)}..." \\
  https://api.cubevision.io/v1/collections

curl -H "Authorization: Bearer ${apiKey.slice(0, 20)}..." \\
  https://api.cubevision.io/v1/entities/{entity_id}`}
                    </pre>
                  </CardContent>
                </Card>

                <Button variant="outline">Rotate API Key</Button>
              </div>
            )}

            {activeTab === "audit" && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-semibold text-foreground">Audit Log</h2>
                  <p className="text-sm text-muted-foreground">Recent activity for compliance and operational traceability.</p>
                </div>

                <div className="space-y-3">
                  {auditLog.map((entry) => {
                    const time = new Date(entry.time).toLocaleString("en-GB", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })

                    return (
                      <div key={`${entry.time}-${entry.action}`} className="rounded-xl border bg-muted/20 p-4">
                        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
                          <div>
                            <p className="text-sm font-medium text-foreground">{entry.action}</p>
                            <p className="mt-1 text-sm text-muted-foreground">{entry.target}</p>
                          </div>
                          <div className="text-sm text-muted-foreground">
                            <p>{time}</p>
                            <p className="font-mono text-xs">{entry.ip}</p>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
