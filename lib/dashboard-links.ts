type DashboardLinkParams = {
  page: "threat-hub" | "workspace"
  orgIds?: Array<string | number>
  from?: string
  to?: string
  status?: string
  category?: string
  platform?: string
  incidentId?: string
  findingId?: string
  severity?: string
  q?: string
}

export function buildDashboardLink(params: DashboardLinkParams) {
  const search = new URLSearchParams()

  if (params.orgIds && params.orgIds.length > 0) {
    search.set("orgIds", params.orgIds.join(","))
  }
  if (params.from) search.set("from", params.from)
  if (params.to) search.set("to", params.to)
  if (params.status) search.set("status", params.status)
  if (params.category) search.set("category", params.category)
  if (params.platform) search.set("platform", params.platform)
  if (params.incidentId) search.set("incidentId", params.incidentId)
  if (params.findingId) search.set("findingId", params.findingId)
  if (params.severity) search.set("severity", params.severity)
  if (params.q) search.set("q", params.q)

  const base = params.page === "threat-hub" ? "/cubex/threats-hub" : "/cubex/workspace"
  const query = search.toString()
  return query ? `${base}?${query}` : base
}
