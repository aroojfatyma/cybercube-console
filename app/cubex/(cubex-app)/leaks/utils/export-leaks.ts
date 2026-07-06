"use client"

import { fetchWithAuth } from "@/lib/utils"

const getExportErrorMessage = async (response: Response, fallback: string) => {
  const contentType = response.headers.get("Content-Type")

  if (contentType?.includes("application/json")) {
    const error = await response.json().catch(() => null)
    return error?.error ?? error?.message ?? fallback
  }

  const text = await response.text().catch(() => "")
  return text || fallback
}

export async function downloadBackendXlsx(endpoint: string, fallbackFilename: string): Promise<void> {
  const normalizedEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`
  const response = await fetchWithAuth(`/api/export/backend${normalizedEndpoint}`, {
    method: "GET",
    headers: {
      Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    },
  })

  if (!response.ok) {
    throw new Error(await getExportErrorMessage(response, "Export failed"))
  }

  const blob = await response.blob()
  const disposition = response.headers.get("Content-Disposition")
  const match = disposition?.match(/filename\*?=(?:UTF-8''|")?([^";\n]+)"?/)
  const name = match?.[1] ? decodeURIComponent(match[1]) : fallbackFilename

  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function buildExportTimestamp(): string {
  return new Date().toISOString().slice(0, 19).replace(/:/g, "-")
}
