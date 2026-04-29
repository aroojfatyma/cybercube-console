/** Match CVE identifiers in free text (Nuclei evidence, tags, etc.). */
const CVE_IN_TEXT_RE = /CVE-\d{4}-\d+/gi

function addCvesFromString(raw: string, into: Set<string>) {
  const m = raw.match(CVE_IN_TEXT_RE)
  if (!m) return
  for (const x of m) into.add(x.toUpperCase())
}

/**
 * Collect CVE IDs from a raw scan finding object (Nuclei JSON, CVE-offline rows, etc.).
 */
export function extractCveLabelsFromFinding(finding: Record<string, unknown>): string[] {
  const seen = new Set<string>()

  const top = finding["cve_id"]
  if (typeof top === "string") addCvesFromString(top, seen)

  const disc = finding["disclosure"]
  if (disc && typeof disc === "object" && !Array.isArray(disc)) {
    const cid = (disc as { cve_id?: unknown }).cve_id
    if (typeof cid === "string") addCvesFromString(cid, seen)
  }

  const info = finding["info"]
  if (info && typeof info === "object" && !Array.isArray(info)) {
    const inf = info as Record<string, unknown>
    const name = inf["name"]
    if (typeof name === "string") addCvesFromString(name, seen)
    const description = inf["description"]
    if (typeof description === "string") addCvesFromString(description, seen)
    const tags = inf["tags"]
    if (Array.isArray(tags)) {
      for (const t of tags) {
        if (typeof t === "string") addCvesFromString(t, seen)
      }
    }
    const cls = inf["classification"]
    if (cls && typeof cls === "object" && !Array.isArray(cls)) {
      const cveId = (cls as Record<string, unknown>)["cve-id"]
      if (typeof cveId === "string") addCvesFromString(cveId, seen)
      else if (Array.isArray(cveId)) {
        for (const x of cveId) {
          if (typeof x === "string") addCvesFromString(x, seen)
        }
      }
    }
  }

  const evidence = finding["evidence"]
  if (typeof evidence === "string") addCvesFromString(evidence, seen)

  const templateId = finding["template-id"]
  if (typeof templateId === "string") addCvesFromString(templateId, seen)

  return [...seen].sort()
}
