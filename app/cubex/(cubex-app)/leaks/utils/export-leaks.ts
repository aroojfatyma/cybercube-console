"use client"

import { fetchWithAuth } from "@/lib/utils"

export type LeakExportRow = Record<string, string | number | boolean | null | undefined>

export async function exportLeakRowsToXlsx(params: {
  rows: LeakExportRow[]
  headers: string[]
  sheetName: string
  filename: string
}): Promise<void> {
  const { rows, headers, sheetName, filename } = params

  if (rows.length === 0) {
    throw new Error("No rows to export")
  }

  const response = await fetchWithAuth("/api/export/leaks-xlsx", {
    method: "POST",
    body: JSON.stringify({
      rows,
      headers,
      sheetName,
      filename,
    }),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: "Export failed" }))
    throw new Error(error?.error ?? "Export failed")
  }

  const blob = await response.blob()
  const disposition = response.headers.get("Content-Disposition")
  const match = disposition?.match(/filename="?([^";\n]+)"?/)
  const name = match?.[1] ?? filename

  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

export function buildExportTimestamp(): string {
  return new Date().toISOString().slice(0, 19).replace(/:/g, "-")
}
