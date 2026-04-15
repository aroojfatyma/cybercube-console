import { formatPlatformSourceLabel } from "@/lib/platform-source"

/**
 * Export selected incidents to XLSX.
 * Columns: Incident ID, Title, URL, Platform Source, Type, Severity, Status, Reported By,
 * Organization, Tags, Created At, Modified At, Screenshots, Attachments, Description.
 * XLSX is built on the server via /api/export/incidents-xlsx so the client bundle stays small.
 */

export type IncidentForExport = {
  id: string
  title: string
  summary: string
  url: string
  platformSource: string
  platformSourceLabel?: string
  type: string
  severity: string
  status: string
  source: string
  organizationName: string
  tags: string[]
  added: string
  modified: string
  screenshots: string[]
  attachments: string[]
}

export const HEADERS = [
  "Incident ID",
  "Title",
  "URL",
  "Platform Source",
  "Type",
  "Severity",
  "Status",
  "Reported By",
  "Organization",
  "Tags",
  "Created At",
  "Modified At",
  "Screenshots",
  "Attachments",
  "Description",
] as const

function formatDateTime(value: string | null | undefined): string {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const pad2 = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`
}

export function rowFromIncident(incident: IncidentForExport): Record<string, string> {
  const row: Record<string, string> = {}
  row["Incident ID"] = incident.id
  row["Title"] = incident.title ?? ""
  row["URL"] = incident.url ?? ""
  row["Platform Source"] =
    typeof incident.platformSourceLabel === "string" && incident.platformSourceLabel.trim().length > 0
      ? incident.platformSourceLabel.trim()
      : formatPlatformSourceLabel(incident.platformSource)
  row["Type"] = incident.type ?? ""
  row["Severity"] = incident.severity ?? ""
  row["Status"] = incident.status ?? ""
  row["Reported By"] = incident.source ?? ""
  row["Organization"] = incident.organizationName ?? ""
  row["Tags"] = Array.isArray(incident.tags) ? incident.tags.join(", ") : ""
  row["Created At"] = formatDateTime(incident.added)
  row["Modified At"] = formatDateTime(incident.modified)
  row["Screenshots"] = Array.isArray(incident.screenshots) ? incident.screenshots.join("; ") : ""
  row["Attachments"] = Array.isArray(incident.attachments) ? incident.attachments.join("; ") : ""
  row["Description"] = incident.summary ?? ""
  return row
}

/**
 * Export incidents to XLSX via the server API and trigger download.
 */
export async function exportIncidentsToXlsx(
  incidents: IncidentForExport[],
  filename?: string,
): Promise<void> {
  if (incidents.length === 0) return

  const { fetchWithAuth } = await import("@/lib/utils")
  const res = await fetchWithAuth("/api/export/incidents-xlsx/", {
    method: "POST",
    body: JSON.stringify({ incidents, filename }),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Export failed" }))
    throw new Error(err?.error ?? "Export failed")
  }

  const blob = await res.blob()
  const disposition = res.headers.get("Content-Disposition")
  const match = disposition?.match(/filename="?([^";\n]+)"?/)
  const name =
    match?.[1] ??
    filename ??
    `threats-export-${new Date().toISOString().slice(0, 19).replace(/:/g, "-")}.xlsx`

  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}
