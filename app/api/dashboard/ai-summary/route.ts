import { NextRequest, NextResponse } from 'next/server'
import { generateBrandProtectionSummary } from '@/lib/ai/generate-brand-protection-summary'

/**
 * API Route for generating AI-powered Brand Protection Summary for dashboard
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { dashboardData, brandName, periodStart, periodEnd } = body

    if (!dashboardData) {
      return NextResponse.json(
        { error: 'Dashboard data is required' },
        { status: 400 }
      )
    }

    const summary = await generateBrandProtectionSummary({
      dashboardData,
      brandName,
      periodStart,
      periodEnd,
    })

    return NextResponse.json({ summary })
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'OpenAI API key not configured') {
      return NextResponse.json(
        { error: 'OpenAI API key not configured' },
        { status: 500 }
      )
    }
    console.error('Summary generation error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to generate summary' },
      { status: 500 }
    )
  }
}
