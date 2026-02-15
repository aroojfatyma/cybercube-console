"use client"

import { useState } from "react"
import { X, ExternalLink, Calendar, FileText, Globe, Copy, Download, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export interface YaraRule {
  id: string
  rule_name: string
  description: string
  author: string
  strings: string[]
  condition: string
  reference: string[]
  category: string
  date_added: string
  rawYar: string
}

interface YaraRulePanelProps {
  rule: YaraRule
  onClose: () => void
}

const getCategoryColor = (category: string): string => {
  const upperCategory = category.toUpperCase()
  switch (upperCategory) {
    case "MALWARE":
      return "bg-red-500 text-white"
    case "TROJAN":
      return "bg-orange-500 text-white"
    case "RANSOMWARE":
      return "bg-purple-500 text-white"
    case "EXPLOIT":
      return "bg-yellow-500 text-black"
    case "APT":
      return "bg-cyan-500 text-white"
    case "CVE":
      return "bg-pink-500 text-white"
    default:
      return "bg-muted text-muted-foreground"
  }
}

const formatDate = (dateString: string): string => {
  if (!dateString) return "N/A"
  try {
    const date = new Date(dateString)
    return date.toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    })
  } catch {
    return dateString
  }
}

export default function YaraRulePanel({ rule, onClose }: YaraRulePanelProps) {
  const [copied, setCopied] = useState(false)
  const [downloaded, setDownloaded] = useState(false)

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleDownload = (r: YaraRule) => {
    const filename = `${r.rule_name.replace(/[^a-z0-9]/gi, "_").toLowerCase()}.yar`
    const blob = new Blob([r.rawYar], { type: "text/plain" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    setDownloaded(true)
    setTimeout(() => setDownloaded(false), 2000)
  }

  return (
    <Card
      className="bg-card border-border w-full max-w-4xl max-h-[90vh] overflow-y-auto"
      onClick={(e) => e.stopPropagation()}
    >
      <CardHeader className="flex flex-row items-center justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h2 className="text-xl font-bold text-foreground font-mono">{rule.rule_name}</h2>
            <Badge className={getCategoryColor(rule.category)}>{rule.category}</Badge>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>by {rule.author}</span>
          </div>
        </div>
        <Button onClick={onClose} variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground">
          <X className="w-4 h-4" />
        </Button>
      </CardHeader>

      <CardContent className="space-y-6">
        <Card className="bg-muted/50 border-border">
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <FileText className="w-4 h-4" />
              Metadata
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground tracking-wider mb-1">Category</p>
                <p className="text-sm text-foreground">{rule.category}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground tracking-wider mb-1 flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  Date Added
                </p>
                <p className="text-sm text-foreground">{formatDate(rule.date_added)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-muted/50 border-border">
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <FileText className="w-4 h-4" />
              Description
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
              {rule.description || "No description available."}
            </p>
          </CardContent>
        </Card>

        {rule.strings && rule.strings.length > 0 && (
          <Card className="bg-muted/50 border-border">
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Detection Strings
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {rule.strings.map((str, index) => (
                  <div key={index} className="bg-muted p-2 rounded border border-border">
                    <code className="text-xs text-foreground font-mono">{str}</code>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        <Card className="bg-muted/50 border-border">
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <FileText className="w-4 h-4" />
              Condition
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="bg-muted p-4 rounded border border-border">
              <code className="text-sm text-foreground font-mono">{rule.condition}</code>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-muted/50 border-border">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <FileText className="w-4 h-4" />
              Full Rule (YARA)
            </CardTitle>
            <div className="flex gap-2">
              <Button
                onClick={() => handleCopy(rule.rawYar)}
                variant="outline"
                size="sm"
                className="text-xs"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3 mr-1" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3 mr-1" />
                    Copy
                  </>
                )}
              </Button>
              <Button onClick={() => handleDownload(rule)} variant="outline" size="sm" className="text-xs">
                {downloaded ? (
                  <>
                    <Check className="w-3 h-3 mr-1" />
                    Downloaded
                  </>
                ) : (
                  <>
                    <Download className="w-3 h-3 mr-1" />
                    Download
                  </>
                )}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <pre className="bg-muted p-4 rounded border border-border overflow-x-auto text-xs text-foreground font-mono whitespace-pre-wrap">
              {rule.rawYar}
            </pre>
          </CardContent>
        </Card>

        {rule.reference && rule.reference.length > 0 && (
          <Card className="bg-muted/50 border-border">
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Globe className="w-4 h-4" />
                References
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {rule.reference.map((url, index) => (
                  <a
                    key={index}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 text-sm text-primary hover:underline break-all"
                  >
                    <ExternalLink className="w-3 h-3 flex-shrink-0" />
                    <span>{url}</span>
                  </a>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </CardContent>
    </Card>
  )
}
