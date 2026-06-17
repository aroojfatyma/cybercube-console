"use client"

import { useMemo } from "react"
import { useActorRbac } from "@/hooks/use-actor-rbac"
import { usePlatformRbac } from "@/hooks/use-platform-rbac"

/** CubeX (DRP) action flags from internal/client RBAC matrices + permission matrix. */
export function useCubeXRbac() {
  const { isInternalUser, isClientUser, isInternalTrainee, isLoading: actorLoading } =
    useActorRbac()
  const { isLoading: platformLoading, canAccessPlatform, can } = usePlatformRbac()
  const isLoading = actorLoading || platformLoading

  return useMemo(() => {
    const canViewCubeX = canAccessPlatform("DRP")

    return {
      isLoading,
      isInternalActor: isInternalUser,
      isClientActor: isClientUser,
      canViewCubeX,
      canViewIncidents: can("CubeX", "Threats Hub", "View incidents"),
      // Requesting takedown is a status change (→ WIP) for internal users.
      canRequestTakedown: isInternalUser
        ? can("CubeX", "Threats Hub", "Change incident status")
        : can("CubeX", "Threats Hub", "Request takedown"),
      canSubmitThreatManually: can("CubeX", "Threats Hub", "Submit threat manually"),
      canMarkIncidentClosed: can("CubeX", "Threats Hub", "Mark incident as closed"),
      canCommentOnIncidents: can("CubeX", "Threats Hub", "Comment on incidents"),
      canChangeIncidentStatus: can("CubeX", "Threats Hub", "Change incident status"),
      canChangeIncidentSeverity: can("CubeX", "Threats Hub", "Change severity"),
      canEditIncident: can("CubeX", "Threats Hub", "Edit incident details"),
      canDeleteIncident: can("CubeX", "Threats Hub", "Delete incident"),
      canManageIncidentTags: can("CubeX", "Threats Hub", "Bulk tag"),
      canChangeDetectionSource: can("CubeX", "Threats Hub", "Change detection source"),
      canUploadIncidentAttachment: can("CubeX", "Threats Hub", "Upload attachment"),
      canUploadIncidentScreenshot: can("CubeX", "Threats Hub", "Upload screenshot"),
      canCaptureIncidentScreenshot: can("CubeX", "Threats Hub", "Capture screenshot"),
      canRunTakedownMonitor: can("CubeX", "Threats Hub", "Takedown monitor"),
      canShowIncidentActionButton: can("CubeX", "Threats Hub", "Action button"),
      canViewFindings: can("CubeX", "Workspace", "View findings"),
      canAddFinding: can("CubeX", "Workspace", "Add finding"),
      canEditFinding: can("CubeX", "Workspace", "Edit finding"),
      canApproveRejectWorkspaceFindings: can(
        "CubeX",
        "Workspace",
        "Approve or reject workspace findings",
      ),
      canDeleteFinding: can("CubeX", "Workspace", "Delete finding"),
      canViewLeaks: can("CubeX", "Leaks", "View leaks"),
      canChangeLeakStatus:
        !isInternalTrainee && can("CubeX", "Leaks", "Change leak status"),
      canRescanLeaks:
        !isInternalTrainee && can("CubeX", "Leaks", "Refresh / re-scan leaks"),
      canViewOnDemandAnalysis: can("CubeX", "On-Demand Analysis", "View analysis"),
      canRequestOnDemandAnalysis: can("CubeX", "On-Demand Analysis", "Request new analysis"),
      canEditOnDemandAnalysis: can("CubeX", "On-Demand Analysis", "Edit analysis"),
      canViewIdentifiers: can("CubeX", "Identifiers", "View identifiers"),
      canAddIdentifier: can("CubeX", "Identifiers", "Add identifier"),
      canApproveIdentifier: can("CubeX", "Identifiers", "Approve identifier"),
      canEditIdentifier: can("CubeX", "Identifiers", "Edit identifier"),
      canAddVvip: can("CubeX", "Identifiers", "Adding VVIP"),
      canManageSentiment:
        isInternalUser && can("CubeX", "Sentiment Analysis", "Manage sentiment"),
      canBulkSearchIncidents:
        isInternalUser && can("CubeX", "Threats Hub", "Bulk search"),
      canViewSubmittedThreats: can("CubeX", "Threats Hub", "View submitted threats"),
      canApproveRejectSubmittedThreats:
        can("CubeX", "Threats Hub", "Approve or reject submitted threats"),
    }
  }, [can, canAccessPlatform, isClientUser, isInternalTrainee, isInternalUser, isLoading])
}
