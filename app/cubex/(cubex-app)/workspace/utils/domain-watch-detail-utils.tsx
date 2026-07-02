type RecordLike = Record<string, unknown>

function pickString(...values: unknown[]): string | null {
  for (const value of values) {
    if (value == null) continue
    const text = String(value).trim()
    if (text) return text
  }
  return null
}

function pickArray(...values: unknown[]): unknown[] {
  for (const value of values) {
    if (Array.isArray(value) && value.length > 0) return value
  }
  return []
}

function parseSnippetRecord(raw: unknown): RecordLike {
  if (raw == null || raw === "") return {}
  if (typeof raw === "object") return raw as RecordLike
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw) as RecordLike
      return parsed && typeof parsed === "object" ? parsed : {}
    } catch {
      return {}
    }
  }
  return {}
}

export function getDomainWatchDetailContext(finding: RecordLike | null, domainDetails: RecordLike | null) {
  const snippet = parseSnippetRecord(domainDetails?.snippet ?? finding?.rawSnippet ?? domainDetails?.rawJson)
  const scoreBreakdown = (finding?.scoreBreakdown ??
    snippet.scoreBreakdown ??
    (typeof domainDetails?.scoring === "number"
      ? { score: domainDetails.scoring, level: finding?.riskLevel ?? domainDetails?.severity }
      : domainDetails?.scoring ?? domainDetails?.scoreBreakdown)) as RecordLike | undefined
  const riskScore =
    typeof finding?.riskScore === "number"
      ? finding.riskScore
      : typeof domainDetails?.scoring === "number"
        ? domainDetails.scoring
        : typeof scoreBreakdown?.score === "number"
          ? scoreBreakdown.score
          : undefined

  return {
    domain: pickString(finding?.domain, domainDetails?.domain, domainDetails?.hostname, finding?.url),
    ip: pickString(domainDetails?.ip, snippet?.ip, snippet?.ipAddress),
    asn: pickString(domainDetails?.asn, snippet?.asn, snippet?.asnNumber),
    asnName: pickString(domainDetails?.asnName, domainDetails?.asn_name, snippet?.asnName, snippet?.asn_name),
    country: pickString(domainDetails?.country, snippet?.geoipCountry, snippet?.geoip_country, snippet?.asnCountry),
    nameserver: pickArray(domainDetails?.nameserver, domainDetails?.nameservers, snippet?.nameserver, snippet?.nameservers),
    dnsRecords: pickArray(domainDetails?.dnsRecords, domainDetails?.dns_records, snippet?.dnsRecords, snippet?.dns_records),
    mx: pickArray(domainDetails?.mx, snippet?.mx),
    cname: pickArray(domainDetails?.cname, snippet?.cname),
    sources: pickArray(domainDetails?.sources, snippet?.sources),
    domainWords: pickArray(domainDetails?.domainWords, domainDetails?.domain_words, snippet?.domainWords, snippet?.domain_words, snippet?.rawJson && typeof snippet.rawJson === "object" ? (snippet.rawJson as RecordLike).domain_words : undefined),
    tags: pickArray(
      (finding?.metadata as RecordLike | undefined)?.tags,
      finding?.tags,
      domainDetails?.tags,
    ).map(String),
    sourceTags: pickArray(
      finding?.sourceTags,
      domainDetails?.sourceTags,
      domainDetails?.source_tags,
      snippet?.tags,
    ).map(String),
    firstSeen: pickString(finding?.firstSeen, domainDetails?.firstSeen, domainDetails?.first_seen, snippet?.firstSeen),
    lastSeen: pickString(finding?.lastSeen, domainDetails?.lastSeen, domainDetails?.last_seen, snippet?.lastSeen),
    matchedKeyword: pickString(finding?.matchedKeyword, domainDetails?.matchedKeyword, domainDetails?.matched_keyword, snippet?.matchedQuery),
    generatedQuery: pickString(
      domainDetails?.generatedUrlscanQuery,
      domainDetails?.generated_urlscan_query,
      domainDetails?.matchedQuery,
      snippet?.generatedUrlscanQuery,
    ),
    detectionMechanism: pickString(finding?.detectionMechanism, domainDetails?.detectionMechanism, domainDetails?.detection_mechanism),
    riskScore,
    riskLevel: pickString(finding?.riskLevel, domainDetails?.riskLevel, domainDetails?.risk_level, scoreBreakdown?.level),
    scoreReasons: Array.isArray(scoreBreakdown?.reasons)
      ? scoreBreakdown.reasons.map(String)
      : [],
    sourceCount: typeof finding?.sourceCount === "number" ? finding.sourceCount : pickArray(domainDetails?.sources, snippet?.sources).length,
  }
}

export function renderDetailList(label: string, values: unknown[]) {
  if (values.length === 0) return null
  return (
    <div className="space-y-1">
      <span>{label}</span>
      <div className="space-y-1 font-medium text-foreground">
        {values.map((value, index) => (
          <div key={`${label}-${index}`} className="break-all font-mono text-[11px]">
            {typeof value === "string" ? value : JSON.stringify(value)}
          </div>
        ))}
      </div>
    </div>
  )
}

export function DetailRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null
  return (
    <div className="flex items-start justify-between gap-3">
      <span>{label}</span>
      <span className="max-w-[65%] text-right font-medium text-foreground break-all">{value}</span>
    </div>
  )
}
