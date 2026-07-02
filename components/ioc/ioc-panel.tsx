"use client"

import { useState, useEffect, useRef } from "react"
import { X, Loader2, Shield, Globe, AlertTriangle, FileText, Tag, Users, Bug, Calendar } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { fetchWithAuth } from "@/lib/utils"
import { formatFetchErrorMessage } from "@/lib/user-facing-error-messages"

interface IOCDetail {
  uuid: string
  indicator: string
  type: string
  threatType: string
  threatActors: string[]
  malwareFamily: string
  ttps: string[]
  confidence: string
  tags: string[]
  victims: any
  createdAt: number
  [key: string]: any
}

interface IOCPanelProps {
  ioc: {
    uuid: string
    indicator: string
    type: string
  }
  onClose: () => void
}

// Client-side detail cache (module scope)
const detailCache = new Map<string, IOCDetail>()
const fetchingFlags = new Map<string, boolean>() // Single-flight guard per UUID

const getConfidenceColor = (confidence: string): string => {
  switch (confidence?.toLowerCase()) {
    case "high":
      return "bg-red-500 text-white"
    case "elevated":
      return "bg-[#6e6ad5] text-white"
    case "moderate":
      return "bg-yellow-500 text-black"
    case "limited":
      return "bg-neutral-400 text-white"
    default:
      return "bg-muted text-muted-foreground"
  }
}

const getThreatTypeColor = (threatType: string): string => {
  const type = threatType?.toLowerCase() || ""
  if (type.includes("malware")) return "bg-red-500 text-white"
  if (type.includes("phishing")) return "bg-yellow-500 text-black"
  if (type.includes("ransomware")) return "bg-purple-500 text-white"
  if (type.includes("apt")) return "bg-orange-500 text-white"
  return "bg-muted text-muted-foreground"
}

const formatDate = (timestamp: number): string => {
  if (!timestamp) return "Unknown"
  const date = new Date(timestamp * 1000) // Convert UNIX timestamp
  // Use UTC date components directly to avoid any timezone conversion
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
  const year = date.getUTCFullYear()
  const month = months[date.getUTCMonth()]
  const day = date.getUTCDate()
  const hour = date.getUTCHours()
  const minute = date.getUTCMinutes()
  const ampm = hour >= 12 ? "PM" : "AM"
  const hour12 = hour % 12 || 12
  const minuteStr = minute.toString().padStart(2, "0")
  return `${month} ${day}, ${year}, ${hour12}:${minuteStr} ${ampm}`
}

const isStale = (timestamp: number): boolean => {
  if (!timestamp) return true
  const date = new Date(timestamp * 1000)
  const daysSinceCreation = (Date.now() - date.getTime()) / (1000 * 60 * 60 * 24)
  return daysSinceCreation > 30 // Consider stale if older than 30 days
}

export default function IOCPanel({ ioc, onClose }: IOCPanelProps) {
  const [detail, setDetail] = useState<IOCDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    
    const fetchDetail = async () => {
      const uuid = ioc.uuid
      
      // Check client-side cache first
      const cached = detailCache.get(uuid)
      if (cached) {
        if (mountedRef.current) {
          setDetail(cached)
          setLoading(false)
        }
        return
      }

      // Single-flight guard
      if (fetchingFlags.get(uuid)) {
        // Wait for existing fetch
        const checkInterval = setInterval(() => {
          const cached = detailCache.get(uuid)
          if (cached) {
            clearInterval(checkInterval)
            if (mountedRef.current) {
              setDetail(cached)
              setLoading(false)
            }
          }
        }, 100)
        return () => clearInterval(checkInterval)
      }

      // Mark as fetching
      fetchingFlags.set(uuid, true)
      setLoading(true)
      setError(null)

      try {
        const response = await fetchWithAuth(`/api/ioc/${uuid}`)
        
        if (!response.ok) {
          let apiError: string | undefined
          try {
            const errorData = await response.json()
            apiError = errorData.error
          } catch {
            // If JSON parsing fails, use status text
          }
          const errorMessage = formatFetchErrorMessage("IOC details", response, apiError)
          if (mountedRef.current) {
            setError(errorMessage)
            setLoading(false)
          }
          fetchingFlags.delete(uuid)
          return
        }

        // Parse JSON response
        let data: any
        try {
          const responseText = await response.text()
          if (!responseText || responseText.trim().length === 0) {
            throw new Error("Empty response from server")
          }
          data = JSON.parse(responseText)
        } catch (parseError: any) {
          if (mountedRef.current) {
            setError(`Failed to parse response: ${parseError.message || "Invalid JSON"}`)
            setLoading(false)
          }
          fetchingFlags.delete(uuid)
          return
        }
        
        if (data.error) {
          if (mountedRef.current) {
            setError(data.error)
            setLoading(false)
          }
        } else {
          // Expect { data: {...} } format from API
          if (data.data) {
            // Cache the detail
            detailCache.set(uuid, data.data)
            if (mountedRef.current) {
              setDetail(data.data)
              setLoading(false)
            }
          } else {
            if (mountedRef.current) {
              setError("No data received from API")
              setLoading(false)
            }
          }
        }
      } catch (err: any) {
        if (mountedRef.current) {
          setError(err.message || "Failed to load IOC details")
          setLoading(false)
        }
      } finally {
        fetchingFlags.delete(uuid)
      }
    }

    fetchDetail()

    return () => {
      mountedRef.current = false
    }
  }, [ioc.uuid])

  const displayDetail = detail || {
    uuid: ioc.uuid,
    indicator: ioc.indicator,
    type: ioc.type,
    threatType: "",
    threatActors: [],
    malwareFamily: "",
    ttps: [],
    confidence: "",
    tags: [],
    victims: null,
    createdAt: 0,
  }

  const stale = isStale(displayDetail.createdAt)

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Overlay */}
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      
      {/* Side Panel */}
      <div className="relative ml-auto w-full max-w-2xl lg:max-w-4xl xl:max-w-5xl bg-card border-l border-border h-full overflow-y-auto">
        <div className="sticky top-0 bg-card border-b border-border p-4 flex items-center justify-between z-10">
          <h2 className="text-lg font-semibold">IOC Details</h2>
          <Button
            size="icon"
            variant="ghost"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        <div className="p-6 space-y-6">
          {loading && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-primary mr-2" />
              <span className="text-muted-foreground">Loading IOC details...</span>
            </div>
          )}

          {error && (
            <div className="bg-destructive/10 border border-destructive rounded-lg p-4">
              <p className="text-destructive text-sm">{error}</p>
            </div>
          )}

          {!loading && !error && (
            <>
              {/* Header */}
              <div>
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <h1 className="text-2xl font-bold mb-2 font-mono break-all">
                      {displayDetail.indicator}
                    </h1>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge className={getConfidenceColor(displayDetail.confidence)}>
                        {displayDetail.confidence || "Unknown"}
                      </Badge>
                      <Badge className={getThreatTypeColor(displayDetail.threatType)}>
                        {displayDetail.threatType || "Unknown"}
                      </Badge>
                      <Badge className="bg-muted text-muted-foreground">
                        {displayDetail.type || "Unknown"}
                      </Badge>
                      {stale && (
                        <Badge className="bg-yellow-500/20 text-yellow-600 border border-yellow-500/50">
                          Stale
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Calendar className="w-4 h-4" />
                    <span>{formatDate(displayDetail.createdAt)}</span>
                  </div>
                  {displayDetail.uuid && (
                    <div className="flex items-center gap-1">
                      <FileText className="w-4 h-4" />
                      <span className="font-mono text-xs">{displayDetail.uuid}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Details Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Threat Actors */}
                {displayDetail.threatActors && displayDetail.threatActors.length > 0 && (
                  <Card className="bg-card border-border">
                    <CardHeader>
                      <CardTitle className="text-sm font-medium flex items-center gap-2">
                        <Users className="w-4 h-4" />
                        Threat Actors
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="flex flex-wrap gap-2">
                        {displayDetail.threatActors.map((actor, idx) => (
                          <Badge key={idx} className="bg-primary text-primary-foreground">
                            {actor || "Unknown"}
                          </Badge>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Malware Family */}
                {displayDetail.malwareFamily && (
                  <Card className="bg-card border-border">
                    <CardHeader>
                      <CardTitle className="text-sm font-medium flex items-center gap-2">
                        <Bug className="w-4 h-4" />
                        Malware Family
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Badge className="bg-red-500 text-white">{displayDetail.malwareFamily}</Badge>
                    </CardContent>
                  </Card>
                )}

                {/* TTPs */}
                {displayDetail.ttps && displayDetail.ttps.length > 0 && (
                  <Card className="bg-card border-border">
                    <CardHeader>
                      <CardTitle className="text-sm font-medium flex items-center gap-2">
                        <Shield className="w-4 h-4" />
                        TTPs
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-1">
                        {displayDetail.ttps.map((ttp, idx) => (
                          <div key={idx} className="text-sm">{ttp}</div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Tags */}
                {displayDetail.tags && displayDetail.tags.length > 0 && (
                  <Card className="bg-card border-border">
                    <CardHeader>
                      <CardTitle className="text-sm font-medium flex items-center gap-2">
                        <Tag className="w-4 h-4" />
                        Tags
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="flex flex-wrap gap-2">
                        {displayDetail.tags.map((tag, idx) => (
                          <Badge key={idx} variant="outline">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Victims */}
                {displayDetail.victims && (
                  <Card className="bg-card border-border md:col-span-2">
                    <CardHeader>
                      <CardTitle className="text-sm font-medium flex items-center gap-2">
                        <Globe className="w-4 h-4" />
                        Victims
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {Array.isArray(displayDetail.victims) ? (
                        <div className="space-y-3">
                          {displayDetail.victims.map((victim: any, idx: number) => (
                            <div key={idx} className="border border-border rounded p-3 bg-muted/50">
                              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                                {victim.type || "Unknown Type"}
                              </div>
                              {Array.isArray(victim.value) && victim.value.length > 0 ? (
                                <div className="flex flex-wrap gap-2">
                                  {victim.value.map((val: string, valIdx: number) => (
                                    <Badge key={valIdx} className="bg-primary text-primary-foreground">
                                      {val}
                                    </Badge>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-muted-foreground text-sm">No values specified</span>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-muted-foreground text-sm">No victim data available</div>
                      )}
                    </CardContent>
                  </Card>
                )}
              </div>

              {/* Additional Fields */}
              {(() => {
                const excludedKeys = [
                  "uuid",
                  "indicator",
                  "type",
                  "threatType",
                  "threatActors",
                  "malwareFamily",
                  "ttps",
                  "confidence",
                  "tags",
                  "victims",
                  "createdAt",
                ]
                const additionalFields = Object.entries(displayDetail).filter(
                  ([key]) => !excludedKeys.includes(key) && displayDetail[key] !== null && displayDetail[key] !== undefined && displayDetail[key] !== ""
                )

                if (additionalFields.length === 0) return null

                // Determine section title based on available fields
                const hasMalware = additionalFields.some(([key]) => key.toLowerCase().includes("malware"))
                const hasTTP = additionalFields.some(([key]) => key.toLowerCase().includes("ttp"))
                const hasRelated = hasMalware || hasTTP
                
                let sectionTitle = "Additional Information"
                if (hasMalware && hasTTP) {
                  sectionTitle = "Related Malware / TTPs"
                } else if (hasMalware) {
                  sectionTitle = "Related Malware"
                } else if (hasTTP) {
                  sectionTitle = "Related TTPs"
                } else if (additionalFields.some(([key]) => key.toLowerCase().includes("network"))) {
                  sectionTitle = "Network Information"
                } else if (additionalFields.some(([key]) => key.toLowerCase().includes("source"))) {
                  sectionTitle = "Source Information"
                }

                return (
                  <Card className="bg-card border-border">
                    <CardHeader>
                      <CardTitle className="text-sm font-medium">{sectionTitle}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {additionalFields.map(([key, value]) => (
                          <div key={key} className="flex justify-between text-sm">
                            <span className="text-muted-foreground capitalize">{key.replace(/_/g, " ")}:</span>
                            <span className="font-mono text-xs">
                              {typeof value === "object" && value !== null ? JSON.stringify(value) : String(value)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )
              })()}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

