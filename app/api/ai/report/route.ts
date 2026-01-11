export const runtime = 'nodejs';

import { NextRequest, NextResponse } from "next/server"
import OpenAI from "openai"
import pool from "@/lib/db/connection"
import { isAuthenticated } from "@/lib/auth-utils"

/**
 * Fetch claim from database by ID
 */
async function fetchClaimFromDB(claimId: string) {
  const result = await pool.query(
    `SELECT 
      c.*,
      COALESCE(
        c.threat_actor,
        (SELECT ta.name 
         FROM tip_claim_threat_actors cta 
         JOIN tip_threat_actors ta ON cta.threat_actor_id = ta.id 
         WHERE cta.claim_id = c.id 
         LIMIT 1)
      ) as threat_actor_name
     FROM tip_claims c
     WHERE c.id = $1 AND c.is_active = TRUE`,
    [claimId]
  )

  if (result.rows.length === 0) {
    return null
  }

  const dbClaim = result.rows[0]

  // Parse JSONB fields
  let tags: string[] = []
  if (dbClaim.tags) {
    try {
      tags = typeof dbClaim.tags === 'string' ? JSON.parse(dbClaim.tags) : dbClaim.tags
      if (!Array.isArray(tags)) tags = []
    } catch {
      tags = []
    }
  }

  // Convert published_date TIMESTAMP to ISO string
  let publishedDate = new Date().toISOString()
  if (dbClaim.published_date) {
    try {
      publishedDate = new Date(dbClaim.published_date).toISOString()
    } catch {
      publishedDate = new Date().toISOString()
    }
  }

  return {
    id: dbClaim.id || "",
    title: dbClaim.title || "",
    category: dbClaim.category || "",
    threatActor: dbClaim.threat_actor_name || dbClaim.threat_actor || "Unknown",
    content: dbClaim.content || "",
    publishedDate: publishedDate,
    victimRegion: dbClaim.victim_region || undefined,
    victimIndustry: dbClaim.victim_industry || undefined,
    victimName: dbClaim.victim_name || undefined,
    victimDomain: dbClaim.victim_domain || undefined,
    country: dbClaim.country || undefined,
    subregion: dbClaim.subregion || undefined,
    tags: tags,
    source: dbClaim.source || "unknown",
    claimUrl: dbClaim.claim_url || undefined,
    isManual: dbClaim.is_manual || false,
  }
}

/**
 * Sanitize text to prevent prompt injection
 */
function sanitizeForPrompt(text: string | undefined | null): string {
  if (!text) return "N/A"
  // Remove backticks and ${} patterns that could break template literals
  return String(text)
    .replace(/`/g, "'") // Replace backticks with single quotes
    .replace(/\$\{[^}]*\}/g, "") // Remove ${...} patterns (template literal injection)
    .replace(/\$\{/g, "") // Remove any remaining ${ without closing brace
    .trim()
}

/**
 * Generate AI threat intelligence analysis
 */
async function generateAIAnalysis(claim: any): Promise<string> {
  // Validate OpenAI API key
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) {
    throw new Error("OpenAI API key is not configured")
  }

  const openai = new OpenAI({
    apiKey: apiKey,
  })

  // Get model from env or default to gpt-4o-mini
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini"

  // Build comprehensive prompt using company-provided template
  const publishedTimestamp = claim.publishedDate ? new Date(claim.publishedDate).getTime() : null
  
  const prompt = `Your task is to read the provided claim information and generate a structured, concise, neutral adversary-claim intelligence report.

OUTPUT RULES (NON-NEGOTIABLE)
Do NOT return the JSON object.
Do NOT restate, summarize, or describe the data structure.
Do NOT add sections that are not explicitly defined below.
Do NOT change section titles or wording between reports.
The output must be plain text only.
The wording style must remain consistent across all claims.

PERSPECTIVE & TONE (STRICT)
The report must always be written from a third-party cyber threat intelligence observer perspective.
You must:
Remain neutral, analytical, and descriptive
Avoid emotional, advisory, or defensive language
Describe what is claimed — not what should be done
You must NOT:
Address the victim organization
Address stakeholders, defenders, SOC teams, or executives
Provide recommendations, mitigation steps, or response guidance
Include risk-management, incident-response, or remediation language
Include "Recommended Actions", "Next Steps", or similar sections

DATA USAGE CONSTRAINTS
Use ONLY the information contained in the claim data and any visible text included in the content field.
Do NOT speculate, infer, or enrich beyond what is explicitly provided.
Do NOT validate or verify the claim.
Do NOT assign confidence levels, likelihoods, or future risk.

TECHNICAL IDENTIFIER RULES
Technical identifiers (domains, URLs, IPs, ports, etc.) may be included only if they appear verbatim in the adversary's own narrative.
These identifiers must be treated as narrative elements only.
You must NOT label them as Indicators of Compromise (IOCs).
You must NOT create an IOC section or imply malicious validation.

📄 REQUIRED REPORT STRUCTURE
Use these section titles exactly. Do not rename or reorder them.

1. Executive Summary
Provide a brief overview describing:
What the adversary claims
The alleged target
The claimed nature of the attack or activity

2. Claim Details
Include:
Threat actor name
Summary of the adversary's statement or message
Any explicitly stated motivation (only if present)
Any slogans, signatures, or quotes found in the content
Time of claim using published timestamp: ${publishedTimestamp ? new Date(publishedTimestamp).toISOString() : "N/A"}

3. Victim Information
Include:
Victim organization name: ${sanitizeForPrompt(claim.victimName)}
Country: ${sanitizeForPrompt(claim.country)}
Industry: ${sanitizeForPrompt(claim.victimIndustry)}
Region: ${sanitizeForPrompt(claim.victimRegion)}
Subregion: ${sanitizeForPrompt(claim.subregion)}
The service or system allegedly impacted (only if explicitly stated)

4. Attack Type and Technical Highlights
Include:
Attack type from category: ${sanitizeForPrompt(claim.category)}
High-level description of how the adversary frames the activity
Technical identifiers only as narrative references (if present)
Whether the narrative textually aligns with the claimed target
Do NOT assess effectiveness or impact.

5. Assessment
Provide a short, neutral analytical observation describing:
Whether the language and presentation align with typical threat actor or hacktivist claim behavior
What the adversary appears to be signaling through the claim
Do NOT infer intent, capability, or future actions beyond explicit text.

6. Visibility
Include:
Engagement level or amplification only if explicitly visible in the content
Platform where the claim was observed (from network): ${sanitizeForPrompt(claim.source) || "Unknown"}

7. Notes and Limitations
Use the following text exactly, without modification:
This assessment is based exclusively on adversary-provided claims and publicly visible content as presented at the time of analysis. No independent technical verification, attribution confirmation, or validation of impact has been performed.

IMPORTANT RESTRICTION (FINAL ENFORCEMENT)
The report must remain purely observational.
Any form of guidance, advice, defensive framing, or victim-centric language is strictly prohibited.

CLAIM DATA:
Title: ${sanitizeForPrompt(claim.title)}
Category: ${sanitizeForPrompt(claim.category)}
Threat Actor: ${sanitizeForPrompt(claim.threatActor) || "Unknown"}
Victim Name: ${sanitizeForPrompt(claim.victimName)}
Victim Domain: ${sanitizeForPrompt(claim.victimDomain)}
Victim Industry: ${sanitizeForPrompt(claim.victimIndustry)}
Victim Region: ${sanitizeForPrompt(claim.victimRegion)}
Country: ${sanitizeForPrompt(claim.country)}
Subregion: ${sanitizeForPrompt(claim.subregion)}
Published Date: ${claim.publishedDate ? new Date(claim.publishedDate).toISOString() : "N/A"}
Source/Network: ${sanitizeForPrompt(claim.source) || "Unknown"}
Claim URL: ${sanitizeForPrompt(claim.claimUrl)}

Claim Content:
${sanitizeForPrompt(claim.content) || "No content available"}`

  try {
    const completion = await openai.chat.completions.create({
      model: model,
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
      max_tokens: 2000,
      temperature: 0.7,
    })

    return completion.choices[0]?.message?.content || "Unable to generate analysis"
  } catch (error: any) {
    // If model fails, try fallback to gpt-4o-mini
    console.error(`[AI Report] Error with model ${model}:`, error.message, error)
    if (model !== "gpt-4o-mini") {
      console.warn("[AI Report] Primary model failed, falling back to gpt-4o-mini")
      try {
        const fallbackCompletion = await openai.chat.completions.create({
          model: "gpt-4o-mini",
          messages: [
            {
              role: "user",
              content: prompt,
            },
          ],
          max_tokens: 2000,
          temperature: 0.7,
        })
        return fallbackCompletion.choices[0]?.message?.content || "Unable to generate analysis"
      } catch (fallbackError: any) {
        console.error("[AI Report] Fallback to gpt-4o-mini also failed:", fallbackError.message, fallbackError)
        throw new Error(`Both ${model} and gpt-4o-mini failed. Original error: ${error.message}`)
      }
    }
    throw error
  }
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
    const body = await request.json()
    const { claimId } = body

    if (!claimId) {
      return NextResponse.json(
        { error: "claimId is required" },
        { status: 400 }
      )
    }

    // Fetch claim from database
    const claim = await fetchClaimFromDB(claimId)

    if (!claim) {
      return NextResponse.json(
        { error: "Claim not found" },
        { status: 404 }
      )
    }

    // Generate AI analysis
    const aiAnalysis = await generateAIAnalysis(claim)

    // Return claim data and AI analysis
    return NextResponse.json({
      claim: claim,
      report: aiAnalysis,
      generatedAt: new Date().toISOString(),
    })
  } catch (error: any) {
    console.error("[AI Report] Error:", error)
    return NextResponse.json(
      {
        error: error.message || "Failed to generate AI report",
      },
      { status: 500 }
    )
  }
}
