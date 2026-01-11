export const runtime = 'nodejs';

import { NextRequest, NextResponse } from "next/server"
import OpenAI from "openai"
import { isAuthenticated } from "@/lib/auth-utils"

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

    const { articleText } = await request.json()

    if (!articleText) {
      return NextResponse.json({ error: "Article text is required" }, { status: 400 })
    }

    const prompt = `Please read the following news article and provide a concise summary (3-5 sentences) highlighting the main points and implications: ${articleText}`

    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
      max_tokens: 300,
    })

    const summary = completion.choices[0]?.message?.content || "Unable to generate summary"

    return NextResponse.json({ summary })
  } catch (error: any) {
    console.error("Error generating summary:", error)
    return NextResponse.json({ error: "Failed to generate summary" }, { status: 500 })
  }
}

