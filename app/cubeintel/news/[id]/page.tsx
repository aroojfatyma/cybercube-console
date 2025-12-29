"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const article = {
  title: "Global phishing surge targets financial services",
  source: "ThreatWire",
  date: "2025-02-18",
  content:
    "Threat actors are scaling phishing operations against financial institutions, leveraging AI-generated lures and look-alike domains. Analysts report an uptick in credential harvesting infrastructure and credential reuse campaigns.",
  summary:
    "AI Summary: Phishing operations targeting financial services increased, driven by AI-generated lures and expanded infrastructure. Credential harvesting remains the primary objective.",
  translations: {
    spanish:
      "Resumen: Las operaciones de phishing dirigidas a servicios financieros aumentaron, impulsadas por señuelos generados por IA y una infraestructura ampliada. La recolección de credenciales sigue siendo el objetivo principal.",
    french:
      "Résumé : Les opérations de phishing ciblant les services financiers ont augmenté, alimentées par des leurres générés par l'IA et une infrastructure élargie. La collecte d'identifiants reste l'objectif principal.",
  },
  sourceUrl: "https://example.com/news",
}

export default function NewsDetailPage() {
  const [showSummary, setShowSummary] = useState(false)
  const [language, setLanguage] = useState<string | null>(null)

  const content = showSummary ? article.summary : article.content
  const translated =
    language && language in article.translations ? article.translations[language as keyof typeof article.translations] : null

  return (
    <div className="space-y-6">
      <CubeIntelPageHeader
        title="News Detail"
        description={`${article.source} · ${article.date}`}
        actions={
          <>
            <Button size="sm" variant="outline" className="bg-transparent" onClick={() => setShowSummary((prev) => !prev)}>
              {showSummary ? "Show Full Article" : "AI Summary"}
            </Button>
            <div className="min-w-[160px]">
              <Select onValueChange={setLanguage}>
                <SelectTrigger>
                  <SelectValue placeholder="Translate" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="spanish">Spanish</SelectItem>
                  <SelectItem value="french">French</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button asChild size="sm" variant="outline" className="bg-transparent">
              <a href={article.sourceUrl} target="_blank" rel="noreferrer">
                Original Source
              </a>
            </Button>
          </>
        }
      />

      <Card>
        <CardContent className="space-y-4 pt-6 text-sm text-muted-foreground">
          <h2 className="text-lg font-semibold text-foreground">{article.title}</h2>
          <p>{translated ?? content}</p>
        </CardContent>
      </Card>
    </div>
  )
}
