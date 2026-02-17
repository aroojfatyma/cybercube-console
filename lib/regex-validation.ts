/**
 * Server-side regex pattern validation for identifiers (Regex subsection).
 * Used by API routes to reject invalid or unsafe patterns before saving.
 */

export const MAX_REGEX_LENGTH = 500

export function validateRegexPattern(value: string): { valid: boolean; error?: string } {
  if (typeof value !== "string") {
    return { valid: false, error: "Pattern must be a string." }
  }
  const trimmed = value.trim()
  if (!trimmed) {
    return { valid: false, error: "Enter a regex pattern." }
  }
  if (trimmed.length > MAX_REGEX_LENGTH) {
    return { valid: false, error: `Pattern must be at most ${MAX_REGEX_LENGTH} characters.` }
  }
  try {
    new RegExp(trimmed)
    return { valid: true }
  } catch (e) {
    const message = e instanceof Error ? e.message : "Invalid regex syntax."
    return { valid: false, error: message }
  }
}
