import { apiClient } from "@/lib/api-client"
import { fetchWithAuth } from "@/lib/utils"

export type CustomizedReportTemplate = {
  id: string
  name: string
  description?: string
}

export type CustomizedReportType = "weekly" | "bi-weekly" | "monthly" | "quarterly"

export type CustomizedReportJobStatus = "pending" | "processing" | "completed" | "failed"

export type CustomizedReportJob = {
  id: string | number
  organizationId?: string | number
  templateId?: string
  templateName?: string
  reportType?: CustomizedReportType
  startDate?: string
  endDate?: string
  status: CustomizedReportJobStatus
  fileUrl?: string | null
  errorMessage?: string | null
  createdAt?: string
  completedAt?: string | null
  generatedBy?: string | number
}

export type SubscriptionCustomizedReportSettings = {
  selectedTemplateId: string
  selectedTemplateName?: string
}

const DEFAULT_TEMPLATE: CustomizedReportTemplate = {
  id: "cipher-brand-protection",
  name: "Cipher Brand Protection Report",
  description: "Editable Word report template for Cipher MSSP brand protection reporting.",
}

export const DEFAULT_CUSTOMIZED_REPORT_TEMPLATES: CustomizedReportTemplate[] = [DEFAULT_TEMPLATE]

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {}
}

function unwrapPayload(value: unknown): unknown {
  const obj = asRecord(value)
  return obj.data ?? obj.job ?? obj.settings ?? value
}

function normalizeTemplate(value: unknown): CustomizedReportTemplate | null {
  const obj = asRecord(value)
  const id = String(obj.id ?? obj.template_id ?? obj.templateId ?? "").trim()
  const name = String(obj.name ?? obj.template_name ?? obj.templateName ?? "").trim()
  if (!id || !name) return null
  const description = String(obj.description ?? "").trim()
  return { id, name, description: description || undefined }
}

function normalizeTemplates(value: unknown): CustomizedReportTemplate[] {
  const payload = unwrapPayload(value)
  const obj = asRecord(payload)
  const list = Array.isArray(payload)
    ? payload
    : Array.isArray(obj.templates)
      ? obj.templates
      : Array.isArray(obj.items)
        ? obj.items
        : []
  const templates = list.map(normalizeTemplate).filter((item): item is CustomizedReportTemplate => Boolean(item))
  return templates.length > 0 ? templates : DEFAULT_CUSTOMIZED_REPORT_TEMPLATES
}

function normalizeSettings(value: unknown): SubscriptionCustomizedReportSettings | null {
  const payload = unwrapPayload(value)
  const obj = asRecord(payload)
  const selectedTemplateId = String(obj.selected_template_id ?? obj.selectedTemplateId ?? obj.template_id ?? "").trim()
  if (!selectedTemplateId) return null
  const selectedTemplateName = String(obj.selected_template_name ?? obj.selectedTemplateName ?? "").trim()
  return { selectedTemplateId, selectedTemplateName: selectedTemplateName || undefined }
}

function normalizeStatus(value: unknown): CustomizedReportJobStatus {
  const normalized = String(value ?? "").trim().toLowerCase()
  if (normalized === "completed" || normalized === "failed" || normalized === "processing" || normalized === "pending") {
    return normalized
  }
  return "pending"
}

function normalizeReportType(value: unknown): CustomizedReportType | undefined {
  const normalized = String(value ?? "").trim().toLowerCase()
  if (normalized === "weekly" || normalized === "bi-weekly" || normalized === "monthly" || normalized === "quarterly") {
    return normalized
  }
  return undefined
}

function normalizeJob(value: unknown): CustomizedReportJob | null {
  const obj = asRecord(value)
  const id = obj.id ?? obj.job_id ?? obj.jobId
  if (id == null || id === "") return null
  return {
    id: id as string | number,
    organizationId: (obj.organization_id ?? obj.organizationId) as string | number | undefined,
    templateId: String(obj.template_id ?? obj.templateId ?? "").trim() || undefined,
    templateName: String(obj.template_name ?? obj.templateName ?? "").trim() || undefined,
    reportType: normalizeReportType(obj.report_type ?? obj.reportType),
    startDate: String(obj.start_date ?? obj.startDate ?? "").trim() || undefined,
    endDate: String(obj.end_date ?? obj.endDate ?? "").trim() || undefined,
    status: normalizeStatus(obj.status),
    fileUrl: (obj.file_url ?? obj.fileUrl ?? null) as string | null,
    errorMessage: (obj.error_message ?? obj.errorMessage ?? null) as string | null,
    createdAt: String(obj.created_at ?? obj.createdAt ?? "").trim() || undefined,
    completedAt: (obj.completed_at ?? obj.completedAt ?? null) as string | null,
    generatedBy: (obj.generated_by ?? obj.generatedBy) as string | number | undefined,
  }
}

function normalizeJobs(value: unknown): CustomizedReportJob[] {
  const payload = unwrapPayload(value)
  const obj = asRecord(payload)
  const list = Array.isArray(payload)
    ? payload
    : Array.isArray(obj.jobs)
      ? obj.jobs
      : Array.isArray(obj.items)
        ? obj.items
        : Array.isArray(obj.data)
          ? obj.data
          : []
  return list.map(normalizeJob).filter((job): job is CustomizedReportJob => Boolean(job))
}

export async function getCustomizedReportTemplates(): Promise<CustomizedReportTemplate[]> {
  const response = await apiClient.get("/customized-reports/templates", undefined, true)
  if (response.error) throw new Error(response.error)
  return normalizeTemplates(response.data)
}

export async function getSubscriptionCustomizedReportSettings(
  subscriptionId: string | number,
): Promise<SubscriptionCustomizedReportSettings | null> {
  const response = await apiClient.get(`/customized-reports/subscriptions/${subscriptionId}/settings`, undefined, true)
  if (response.error) throw new Error(response.error)
  return normalizeSettings(response.data)
}

export async function saveSubscriptionCustomizedReportSettings(
  subscriptionId: string | number,
  selectedTemplateId: string,
): Promise<void> {
  const response = await apiClient.put(
    `/customized-reports/subscriptions/${subscriptionId}/settings`,
    { selected_template_id: selectedTemplateId },
    undefined,
    true,
  )
  if (response.error) throw new Error(response.error)
}

export async function generateCustomizedReport(input: {
  organizationId: number
  reportType: CustomizedReportType
  startDate: string
  endDate: string
}): Promise<CustomizedReportJob | null> {
  const response = await apiClient.post(
    "/customized-reports/generate",
    {
      organization_id: input.organizationId,
      report_type: input.reportType,
      start_date: input.startDate,
      end_date: input.endDate,
    },
    undefined,
    true,
  )
  if (response.error) throw new Error(response.error)
  return normalizeJob(unwrapPayload(response.data))
}

export async function getCustomizedReportJobs(
  organizationId: string | number,
  options?: { forceRefresh?: boolean },
): Promise<CustomizedReportJob[]> {
  const params = new URLSearchParams({ organizationId: String(organizationId) })
  if (options?.forceRefresh) {
    params.set("_", String(Date.now()))
  }
  const response = await apiClient.get(
    `/customized-reports/jobs?${params.toString()}`,
    undefined,
    true,
  )
  if (response.error) throw new Error(response.error)
  return normalizeJobs(response.data)
}

export async function downloadCustomizedReport(jobId: string | number): Promise<{ blob: Blob; filename: string }> {
  const response = await fetchWithAuth(`/api/customized-reports/jobs/${jobId}/download`, {
    method: "GET",
    headers: {
      Accept: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    },
  })
  if (!response.ok) {
    let message = "Failed to download report"
    try {
      const payload = await response.json()
      message = payload?.message || payload?.error || message
    } catch {
      // Binary routes may not return JSON errors.
    }
    throw new Error(message)
  }
  const blob = await response.blob()
  const disposition = response.headers.get("Content-Disposition")
  const filename = disposition?.match(/filename\*?=(?:UTF-8''|")?([^";\n]+)"?/)?.[1]
  return {
    blob,
    filename: filename ? decodeURIComponent(filename) : `customized-report-${jobId}.docx`,
  }
}
