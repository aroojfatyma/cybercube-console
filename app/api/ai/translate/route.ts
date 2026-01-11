export const runtime = 'nodejs';

import { NextRequest, NextResponse } from "next/server"
import OpenAI from "openai"
import { isAuthenticated } from "@/lib/auth-utils"

const LANGUAGE_NAMES: Record<string, string> = {
  Arabic: "Arabic",
  English: "English",
  French: "French",
  Spanish: "Spanish",
  German: "German",
  Chinese: "Chinese",
  Japanese: "Japanese",
  Russian: "Russian",
  Portuguese: "Portuguese",
  Italian: "Italian",
}

// Strip HTML tags and extract plain text for translation
function stripHtmlForTranslation(html: string): string {
  if (!html) return ""
  
  // Remove all HTML tags
  let text = html.replace(/<[^>]*>/g, " ")
  
  // Decode HTML entities
  text = text
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/&hellip;/g, "...")
  
  // Clean up whitespace
  text = text.replace(/\s+/g, " ").trim()
  
  return text
}

// Sanitize translated content to remove any HTML that might have been included
function sanitizeTranslation(text: string): string {
  if (!text) return ""
  
  // Remove any HTML tags that might have been included
  let cleaned = text.replace(/<[^>]*>/g, "")
  
  // Remove URLs (they might be in the translation)
  cleaned = cleaned.replace(/https?:\/\/[^\s]+/g, "")
  
  // Remove common HTML attributes that might leak through
  cleaned = cleaned.replace(/href=["'][^"']*["']/gi, "")
  cleaned = cleaned.replace(/src=["'][^"']*["']/gi, "")
  cleaned = cleaned.replace(/target=["'][^"']*["']/gi, "")
  cleaned = cleaned.replace(/rel=["'][^"']*["']/gi, "")
  
  return cleaned.trim()
}

export async function POST(request: NextRequest) {
  // Check authentication
  if (!isAuthenticated(request)) {
    return NextResponse.json(
      { error: "Unauthorized. Please authenticate first." },
      { status: 401 }
    )
  }

  try {
    // Validate OpenAI API key is configured
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      console.error("OPENAI_API_KEY environment variable is not set")
      return NextResponse.json(
        { error: "OpenAI API key is not configured. Please set OPENAI_API_KEY environment variable." },
        { status: 500 }
      )
    }

    const openai = new OpenAI({
      apiKey: apiKey,
    })

    const { articleText, language } = await request.json()

    if (!articleText || !language) {
      return NextResponse.json({ error: "Article text and language are required" }, { status: 400 })
    }

    // Strip HTML from article text before translation
    const plainText = stripHtmlForTranslation(articleText)
    
    if (!plainText || plainText.length < 50) {
      return NextResponse.json({ error: "Article text too short or invalid" }, { status: 400 })
    }

    const languageName = LANGUAGE_NAMES[language] || language
    const prompt = `Please translate the following news article into ${languageName}, preserving meaning and tone. Return ONLY the translated text without any HTML tags, links, or formatting. Just pure text: ${plainText}`

    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
      max_tokens: 2000,
    })

    let translation = completion.choices[0]?.message?.content || "Unable to translate"
    
    // Sanitize the translation to remove any HTML that might have been included
    translation = sanitizeTranslation(translation)

    return NextResponse.json({ translation })
  } catch (error: any) {
    console.error("Error translating:", error)
    return NextResponse.json({ error: "Failed to translate" }, { status: 500 })
  }
}

