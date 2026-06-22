"use client"

import { useState, useEffect, useMemo, useRef } from "react"
import { useRouter } from "next/navigation"
import Image from "next/image"
import { X, Sparkles, Loader2, Share2, ExternalLink, FileText } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { fetchWithAuth } from "@/lib/utils"
import { NEWS_PLACEHOLDER_IMAGE_ROUTE } from "@/lib/news-placeholder-image"
import { NewsAiTagsPanel, type NewsAiTags } from "@/components/news/news-ai-tags"
import { sanitizeArticleHtml } from "@/lib/news-html-sanitizer"

interface ArticlePanelProps {
  article: {
    id: string
    title: string
    content: string
    contentSnippet?: string
    link: string
    pubDate: string
    source: string
    image?: string
    aiTags?: NewsAiTags
    aiTaggingStatus?: string
  }
  onClose: () => void
  /** Base path for share URL and "Open full page" link. Defaults to "/cubeintel/news". */
  basePath?: string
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

// RTL languages
const RTL_LANGUAGES = ["Arabic", "Hebrew"]

// Get text direction and alignment for a language
function getTextDirection(language: string): { dir: "ltr" | "rtl"; align: string } {
  if (RTL_LANGUAGES.includes(language)) {
    return { dir: "rtl", align: "text-right" }
  }
  return { dir: "ltr", align: "text-left" }
}

const DEFAULT_NEWS_BASE_PATH = "/cubeintel/news"

export default function ArticlePanel({
  article: initialArticle,
  onClose,
  basePath = DEFAULT_NEWS_BASE_PATH,
}: ArticlePanelProps) {
  const router = useRouter()
  const [article, setArticle] = useState(initialArticle)
  const [showSummary, setShowSummary] = useState(false)
  const [summary, setSummary] = useState("")
  const [loadingSummary, setLoadingSummary] = useState(false)
  const [translatedContent, setTranslatedContent] = useState("")
  const [selectedLanguage, setSelectedLanguage] = useState<string>("")
  const [loadingTranslation, setLoadingTranslation] = useState(false)
  const [loadingContent, setLoadingContent] = useState(false)
  const [showOriginal, setShowOriginal] = useState(true)
  const aiRequestInProgress = useRef(false)
  const sanitizedArticleContent = useMemo(
    () => sanitizeArticleHtml(article.content || ""),
    [article.content],
  )

  // Fetch full content when panel opens (only if content is short)
  useEffect(() => {
    const fetchFullContent = async () => {
      const currentContent = article.content || ""
      const currentTextLength = currentContent.replace(/<[^>]*>/g, "").trim().length
      
      // Only fetch if content is short (< 500 chars) or empty
      if (currentTextLength >= 500) {
        return
      }
      
      setLoadingContent(true)
      try {
        const contentResponse = await fetchWithAuth(`/api/news/article?url=${encodeURIComponent(article.link)}`)
        
        if (contentResponse.ok) {
          const contentData = await contentResponse.json()
          const fetchedTextLength = contentData.content ? contentData.content.replace(/<[^>]*>/g, "").trim().length : 0
          
          // Only update if fetched content is better
          if (contentData.content && fetchedTextLength > currentTextLength) {
            setArticle((prev) => ({
              ...prev,
              content: contentData.content || "",
            }))
          }
        }
      } catch (error) {
        console.error("[Article Panel] Error fetching full article content:", error)
      } finally {
        setLoadingContent(false)
      }
    }

    fetchFullContent()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [article.link])

  const handleShare = async () => {
    const url = `${window.location.origin}${basePath}/${article.id}`
    const shareData = {
      title: article.title,
      text: article.contentSnippet,
      url: url,
    }

    if (navigator.share) {
      try {
        await navigator.share(shareData)
      } catch {
        // User cancelled or error occurred
        console.log("Share cancelled")
      }
    } else {
      // Fallback: copy to clipboard
      try {
        await navigator.clipboard.writeText(url)
        alert("Article link copied to clipboard!")
      } catch (error) {
        console.error("Failed to copy:", error)
      }
    }
  }

  const handleAISummary = async () => {
    // Prevent multiple simultaneous requests
    if (aiRequestInProgress.current || loadingSummary) {
      return
    }

    setLoadingSummary(true)
    setShowSummary(true)
    aiRequestInProgress.current = true

    try {
      const response = await fetchWithAuth("/api/ai/summary", {
        method: "POST",
        body: JSON.stringify({ articleText: article.content }),
      })
      
      if (!response.ok) {
        throw new Error(`API error: ${response.status}`)
      }
      
      const data = await response.json()
      setSummary(data.summary || "Unable to generate summary")
    } catch (error) {
      console.error("Error generating summary:", error)
      setSummary("Error generating summary. Please try again.")
    } finally {
      setLoadingSummary(false)
      aiRequestInProgress.current = false
    }
  }

  const handleTranslate = async (language: string) => {
    if (!language) return
    
    // Prevent multiple simultaneous requests
    if (aiRequestInProgress.current || loadingTranslation) {
      return
    }

    setSelectedLanguage(language)
    setLoadingTranslation(true)
    setShowOriginal(false)
    aiRequestInProgress.current = true

    try {
      const response = await fetchWithAuth("/api/ai/translate", {
        method: "POST",
        body: JSON.stringify({ articleText: article.content, language }),
      })
      
      if (!response.ok) {
        throw new Error(`API error: ${response.status}`)
      }
      
      const data = await response.json()
      setTranslatedContent(data.translation || "Unable to translate")
    } catch (error) {
      console.error("Error translating:", error)
      setTranslatedContent("Error translating. Please try again.")
    } finally {
      setLoadingTranslation(false)
      aiRequestInProgress.current = false
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <div
        className="relative w-full max-w-2xl lg:max-w-4xl xl:max-w-5xl bg-card border-l border-border h-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-card border-b border-border p-4 flex items-center justify-between z-10">
          <h2 className="text-lg font-semibold">Article</h2>
          <div className="flex items-center gap-2">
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
            <Button
              size="icon"
              variant="ghost"
              onClick={onClose}
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div className="w-full h-64 relative rounded-lg overflow-hidden bg-muted">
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
            <h1 className="text-2xl font-bold mb-2">{article.title}</h1>
            <div className="flex items-center gap-4 text-sm text-muted-foreground mb-4">
              <span>{article.source}</span>
              <span>•</span>
              <span>{new Date(article.pubDate).toLocaleString()}</span>
            </div>
          </div>

          <NewsAiTagsPanel tags={article.aiTags} />

          {showSummary && summary && (
            <div className="bg-primary/10 border border-primary rounded-lg p-4">
              <h3 className="text-sm font-semibold text-primary mb-2">AI Summary</h3>
              <p className="text-sm">{summary}</p>
            </div>
          )}

          {loadingSummary && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          )}

          {loadingTranslation && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          )}

          {loadingContent && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-primary mr-2" />
              <span className="text-muted-foreground text-sm">Loading full article content...</span>
            </div>
          )}

          {!loadingSummary && !loadingTranslation && !loadingContent && (
            <div className="prose prose-invert max-w-none">
              {showOriginal && article.content ? (
                // Check if content is HTML or plain text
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
                  {/* Ensure contentSnippet is displayed as plain text, not HTML */}
                  {article.contentSnippet.replace(/<[^>]*>/g, "").replace(/&[^;]+;/g, " ")}
                </div>
              ) : (
                <div className="text-foreground leading-relaxed">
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

          <div className="pt-4 border-t border-border space-y-3">
            <div className="flex items-center gap-3 flex-wrap">
              <Button
                variant="outline"
                onClick={handleShare}
              >
                <Share2 className="w-4 h-4 mr-2" />
                Share
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  onClose()
                  router.push(`${basePath}/${article.id}`)
                }}
              >
                <FileText className="w-4 h-4 mr-2" />
                Open full page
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
            </div>
            <a
              href={article.link}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline text-sm flex items-center gap-1"
            >
              <ExternalLink className="w-4 h-4" />
              <span className="font-medium">Source:</span>
              <span className="truncate">{article.link}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}

