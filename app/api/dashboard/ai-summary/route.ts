import { NextRequest, NextResponse } from 'next/server'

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

    // Transform dashboard data to the format required by the prompt
    const {
      totalIncidents = 0,
      statusBreakdown = {},
      platformDistribution = {},
      monitoredIncidents = {},
      severityDistribution = {},
    } = dashboardData

    // Map platform distribution to incident types
    const incidentTypes = {
      domains: platformDistribution['Domain'] || platformDistribution['domains'] || 0,
      social_media: 
        (platformDistribution['Facebook'] || 0) +
        (platformDistribution['Twitter'] || 0) +
        (platformDistribution['Instagram'] || 0) +
        (platformDistribution['LinkedIn'] || 0) +
        (platformDistribution['TikTok'] || 0) +
        (platformDistribution['Social Media'] || 0),
      data_leakage: platformDistribution['Data Exposure'] || platformDistribution['Data Leakage'] || platformDistribution['data_leakage'] || 0,
      other: Object.entries(platformDistribution).reduce((sum, [key, value]) => {
        const lowerKey = key.toLowerCase()
        if (
          !['domain', 'domains', 'facebook', 'twitter', 'instagram', 'linkedin', 'tiktok', 'social media', 'data exposure', 'data leakage', 'data_leakage'].includes(lowerKey)
        ) {
          return sum + (typeof value === 'number' ? value : 0)
        }
        return sum
      }, 0),
    }

    // Determine dominant incident type
    const dominantType = Object.entries(incidentTypes).reduce((max, [key, value]) => {
      return value > max.value ? { key, value } : max
    }, { key: 'other', value: 0 }).key

    // Map status breakdown
    const status = {
      resolved: statusBreakdown['Takedown Completed'] || statusBreakdown.resolved || statusBreakdown.closed || 0,
      pending: statusBreakdown['Work In Progress'] || statusBreakdown.inProgress || statusBreakdown.pending || 0,
      awaiting_feedback: statusBreakdown['Awaiting Feedback'] || statusBreakdown.awaitingFeedback || 0,
      closed: statusBreakdown['Closed'] || statusBreakdown.closed || 0,
    }

    // Map monitored incidents breakdown
    const monitoredBreakdown = monitoredIncidents.breakdown || {}
    const monitoredIncidentsData = {
      total_monitored: monitoredIncidents.total || 0,
      phishing: monitoredBreakdown['Phishing'] || 0,
      impersonation: monitoredBreakdown['Impersonation'] || 0,
      fake_apps: monitoredBreakdown['Fake Apps'] || 0,
      rogue_ads: monitoredBreakdown['Rogue Ads'] || 0,
      fraud_pages: monitoredBreakdown['Fraud Pages'] || 0,
      leaked_docs: monitoredBreakdown['Leaked Docs'] || monitoredBreakdown['Leaked Documents'] || 0,
    }

    // Use actual severity distribution if available, otherwise estimate
    const severity = {
      critical: severityDistribution.critical || Math.ceil(totalIncidents * 0.1),
      high: severityDistribution.high || Math.ceil(totalIncidents * 0.2),
      medium: severityDistribution.medium || Math.ceil(totalIncidents * 0.4),
      low: severityDistribution.low || Math.ceil(totalIncidents * 0.3),
    }

    // Determine general severity trend
    const severityTrend = status.awaiting_feedback > 0 || severity.critical > 0 ? 'elevated' : 'stable'

    // Prepare input JSON for the prompt
    const inputData = {
      brand_name: brandName || 'Organization',
      period_start: periodStart || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      period_end: periodEnd || new Date().toISOString().split('T')[0],
      total_incidents: totalIncidents,
      severity,
      incident_types: incidentTypes,
      monitored_incidents: monitoredIncidentsData,
      status,
      dominant_incident_type: dominantType,
    }

    const prompt = `You are an AI assistant generating a compact Brand Protection Summary for a dashboard pop-up. 
Your response must be short, clear, and based only on the provided JSON. 

Use the structure below: 

**Overview**

Write 1 short sentence summarizing: 
- brand name 
- reporting period 
- total incidents 
- dominant incident type 
- general severity trend 

**Key Highlights**

Provide 2 concise bullets with insights taken directly from the data 
(e.g., severity distribution, most active channels, monitoring coverage, status progress). 

**Focus Areas**

Provide 2 short action-oriented bullets tied to the data. 
If any incidents are in "awaiting_feedback", clearly highlight that the client's input is required. 

**Rules**
- No invented numbers or assumptions 
- No mention of JSON or internal processing 
- No technical words like issues/bugs/flaws 
- Executive tone 
- Maximum 55 words total 
- Section titles must remain unchanged 

**Input (JSON)**

${JSON.stringify(inputData, null, 2)}`

    // Call OpenAI API
    const openaiApiKey = process.env.OPENAI_API_KEY
    
    if (!openaiApiKey) {
      return NextResponse.json(
        { error: 'OpenAI API key not configured' },
        { status: 500 }
      )
    }

    try {
      const openaiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openaiApiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content: 'You are an expert executive report writer specializing in brand protection and digital risk management.',
            },
            {
              role: 'user',
              content: prompt,
            },
          ],
          temperature: 0.3,
          max_tokens: 300,
        }),
      })

      if (!openaiResponse.ok) {
        const errorText = await openaiResponse.text()
        throw new Error(`OpenAI API error: ${openaiResponse.statusText} - ${errorText}`)
      }

      const openaiData = await openaiResponse.json()
      const summary = openaiData.choices?.[0]?.message?.content || ''

      return NextResponse.json({ summary })
    } catch (aiError: any) {
      console.error('OpenAI API error:', aiError)
      return NextResponse.json(
        { error: aiError.message || 'Failed to generate summary' },
        { status: 500 }
      )
    }
  } catch (error: any) {
    console.error('Summary generation error:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to generate summary' },
      { status: 500 }
    )
  }
}
