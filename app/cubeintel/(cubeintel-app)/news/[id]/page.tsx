"use client"

import { useEffect, useMemo, useState, useRef } from "react"
import { useParams, useRouter } from "next/navigation"
import Image from "next/image"
import { ArrowLeft, ExternalLink, Share2, Sparkles, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { format } from "date-fns"
import { fetchWithAuth } from "@/lib/utils"
import { NEWS_PLACEHOLDER_IMAGE_ROUTE } from "@/lib/news-placeholder-image"
import { NewsAiTagsPanel, type NewsAiTags } from "@/components/news/news-ai-tags"
import { sanitizeArticleHtml } from "@/lib/news-html-sanitizer"
import { CubeIntelEditorialGuard } from "@/components/cubeintel/cubeintel-permission-guard"

interface NewsItem {
  id: string
  title: string
  link: string
  pubDate: string
  content: string
  contentSnippet: string
  image?: string
  source: string
  guid?: string
  aiTags?: NewsAiTags
  aiTaggingStatus?: string
}

const LANGUAGES = [
  "Arabic",
  "English",
  "French",
  "Spanish",
  "German",
  "Chinese",
  "Japanese",
  "Russian",
  "Portuguese",
  "Italian",
]

const RTL_LANGUAGES = ["Arabic", "Hebrew"]

function getTextDirection(language: string): { dir: "ltr" | "rtl"; align: string } {
  if (RTL_LANGUAGES.includes(language)) {
    return { dir: "rtl", align: "text-right" }
  }
  return { dir: "ltr", align: "text-left" }
}

function NewsArticlePageContent() {
  const params = useParams()
  const router = useRouter()
  const [article, setArticle] = useState<NewsItem | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingContent, setLoadingContent] = useState(false)
  const [showSummary, setShowSummary] = useState(false)
  const [summary, setSummary] = useState("")
  const [loadingSummary, setLoadingSummary] = useState(false)
  const [translatedContent, setTranslatedContent] = useState("")
  const [selectedLanguage, setSelectedLanguage] = useState<string>("")
  const [loadingTranslation, setLoadingTranslation] = useState(false)
  const [showOriginal, setShowOriginal] = useState(true)
  const aiRequestInProgress = useRef(false)
  const sanitizedArticleContent = useMemo(
    () => sanitizeArticleHtml(article?.content || ""),
    [article?.content],
  )

  const id = typeof params?.id === "string" ? params.id : null

  useEffect(() => {
    const fetchArticle = async () => {
      if (!id) {
        setLoading(false)
        return
      }

      try {
        const response = await fetchWithAuth(`/api/news/item?id=${encodeURIComponent(id)}`)
        if (!response.ok) {
          setLoading(false)
          return
        }

        const foundArticle = (await response.json()) as NewsItem
        if (!foundArticle) {
          setLoading(false)
          return
        }

        setArticle(foundArticle)
        setLoading(false)

        const currentTextLength = (foundArticle.content || "").replace(/<[^>]*>/g, "").trim().length
        if (currentTextLength < 500) {
          setLoadingContent(true)
          try {
            const contentResponse = await fetchWithAuth(
              `/api/news/article?url=${encodeURIComponent(foundArticle.link)}`
            )
            if (contentResponse.ok) {
              const contentData = await contentResponse.json()
              const fetchedTextLength = (contentData.content || "")
                .replace(/<[^>]*>/g, "")
                .trim().length
              if (contentData.content && fetchedTextLength > currentTextLength) {
                setArticle((prev) => (prev ? { ...prev, content: contentData.content } : prev))
              }
            }
          } catch {
            // keep existing content
          } finally {
            setLoadingContent(false)
          }
        }
      } catch {
        setLoading(false)
      }
    }

    fetchArticle()
  }, [id])

  const handleAISummary = async () => {
    if (!article || aiRequestInProgress.current || loadingSummary) return
    setLoadingSummary(true)
    setShowSummary(true)
    aiRequestInProgress.current = true
    try {
      const response = await fetchWithAuth("/api/ai/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ articleText: article.content }),
      })
      if (!response.ok) throw new Error("API error")
      const data = await response.json()
      setSummary(data.summary || "Unable to generate summary")
    } catch {
      setSummary("Error generating summary. Please try again.")
    } finally {
      setLoadingSummary(false)
      aiRequestInProgress.current = false
    }
  }

  const handleTranslate = async (language: string) => {
    if (!article || !language || aiRequestInProgress.current || loadingTranslation) return
    setSelectedLanguage(language)
    setLoadingTranslation(true)
    setShowOriginal(false)
    aiRequestInProgress.current = true
    try {
      const response = await fetchWithAuth("/api/ai/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ articleText: article.content, language }),
      })
      if (!response.ok) throw new Error("API error")
      const data = await response.json()
      setTranslatedContent(data.translation || "Unable to translate")
    } catch {
      setTranslatedContent("Error translating. Please try again.")
    } finally {
      setLoadingTranslation(false)
      aiRequestInProgress.current = false
    }
  }

  const handleShare = async () => {
    if (!article) return
    const url = `${window.location.origin}/cubeintel/news/${article.id}`
    const shareData = { title: article.title, text: article.contentSnippet, url }
    if (navigator.share) {
      try {
        await navigator.share(shareData)
      } catch {
        // cancelled
      }
    } else {
      try {
        await navigator.clipboard.writeText(url)
        alert("Article link copied to clipboard!")
      } catch {
        // ignore
      }
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto mb-4" />
          <p className="text-muted-foreground">Loading article...</p>
        </div>
      </div>
    )
  }

  if (!article) {
    return (
      <div className="space-y-6">
        <Button variant="outline" onClick={() => router.push("/cubeintel/news")}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to News
        </Button>
        <div className="text-center py-12">
          <p className="text-muted-foreground text-lg mb-2">Article not found</p>
          <p className="text-muted-foreground text-sm">
            The article you&apos;re looking for doesn&apos;t exist or has been removed.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <Button variant="outline" onClick={() => router.push("/cubeintel/news")}>
        <ArrowLeft className="w-4 h-4 mr-2" />
        Back to News
      </Button>

      <div className="flex items-center justify-end gap-2 flex-wrap">
        <Button
          size="sm"
          variant="outline"
          onClick={handleAISummary}
          disabled={loadingSummary}
        >
          {loadingSummary ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4 mr-2" />
          )}
          AI Summary
        </Button>
        <Select value={selectedLanguage} onValueChange={handleTranslate}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Translate" />
          </SelectTrigger>
          <SelectContent>
            {LANGUAGES.map((lang) => (
              <SelectItem key={lang} value={lang}>
                {lang}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="w-full h-96 relative rounded-lg overflow-hidden bg-muted">
        <Image
          src={article.image || NEWS_PLACEHOLDER_IMAGE_ROUTE}
          alt={article.title}
          fill
          className="object-cover"
          unoptimized
          onError={(e) => {
            if (e.currentTarget.src.includes(NEWS_PLACEHOLDER_IMAGE_ROUTE)) return
            e.currentTarget.src = NEWS_PLACEHOLDER_IMAGE_ROUTE
          }}
        />
      </div>

      <div>
        <h1 className="text-3xl font-bold text-foreground mb-4">{article.title}</h1>
        <div className="flex items-center gap-4 text-sm text-muted-foreground mb-4">
          <span>{article.source}</span>
          <span>•</span>
          <span>{format(new Date(article.pubDate), "MMM dd, yyyy HH:mm")}</span>
        </div>
      </div>

      <NewsAiTagsPanel tags={article.aiTags} />

      {showSummary && summary && (
        <div className="bg-primary/10 border border-primary rounded-lg p-4">
          <h3 className="text-sm font-semibold text-primary mb-2">AI Summary</h3>
          <p className="text-sm text-foreground">{summary}</p>
        </div>
      )}

      {(loadingSummary || loadingTranslation || loadingContent) && (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-primary mr-2" />
          <span className="text-muted-foreground text-sm">
            {loadingContent ? "Loading full article content..." : "Loading..."}
          </span>
        </div>
      )}

      {!loadingSummary && !loadingTranslation && !loadingContent && (
        <div className="prose prose-invert max-w-none">
          {showOriginal && article.content ? (
            article.content.includes("<") ? (
              <div
                className="text-foreground leading-relaxed article-content"
                dangerouslySetInnerHTML={{ __html: sanitizedArticleContent }}
              />
            ) : (
              <div className="text-foreground leading-relaxed whitespace-pre-wrap">
                {article.content}
              </div>
            )
          ) : translatedContent ? (
            <div
              className={`text-foreground leading-relaxed whitespace-pre-wrap ${getTextDirection(selectedLanguage).align}`}
              dir={getTextDirection(selectedLanguage).dir}
            >
              {translatedContent}
            </div>
          ) : article.contentSnippet ? (
            <div className="text-foreground leading-relaxed whitespace-pre-wrap">
              {article.contentSnippet.replace(/<[^>]*>/g, "").replace(/&[^;]+;/g, " ")}
              <div className="mt-4 p-4 bg-muted rounded-lg border border-border">
                <p className="text-sm text-muted-foreground mb-2">
                  Full content not available. Visit the source site for the complete article.
                </p>
                <a
                  href={article.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline text-sm"
                >
                  Visit Source Site →
                </a>
              </div>
            </div>
          ) : (
            <div className="text-foreground">
              <p>Content not available. Please visit the source site to read the full article.</p>
              <a
                href={article.link}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                Visit Source Site →
              </a>
            </div>
          )}
        </div>
      )}

      <div className="pt-6 border-t border-border flex items-center gap-3 flex-wrap">
        <Button variant="outline" onClick={handleShare}>
          <Share2 className="w-4 h-4 mr-2" />
          Share
        </Button>
        {!showOriginal && (
          <Button
            variant="outline"
            onClick={() => {
              setShowOriginal(true)
              setSelectedLanguage("")
            }}
          >
            Show Original
          </Button>
        )}
        <a
          href={article.link}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary hover:underline text-sm flex items-center gap-1 ml-auto"
        >
          <ExternalLink className="w-4 h-4" />
          <span className="font-medium">Source:</span>
          <span className="truncate max-w-xs">{article.link}</span>
        </a>
      </div>
    </div>
  )
}

export default function NewsArticlePage() {
  return (
    <CubeIntelEditorialGuard>
      <NewsArticlePageContent />
    </CubeIntelEditorialGuard>
  )
}
