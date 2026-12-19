import type { InvestigationPublic, ScoredCase } from "@/services/api-client";

export type AutoInvestigationRunState =
  | "idle"
  | "running"
  | "paused"
  | "stopping"
  | "completed"
  | "failed";

export type InvestigationStageStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed";

export type ProcessingStageItem = {
  id: string;
  label: string;
  detail: string;
  status: InvestigationStageStatus;
};

export type AutoInvestigationQueueScope = "flagged" | "escalate" | "all";

export type InvestigationSourceFilter = "all" | "auto" | "manual";

export type AutoInvestigationResultEntry = {
  returnId: string;
  investigationId: string | null;
  status: string;
  outcome: string;
  escalationRecommended: boolean | null;
  humanReviewRequired: boolean;
  executionMode: string | null;
  modelUsed: string | null;
  summary: string;
  toolSteps: number;
  source: "auto" | "manual";
  timestamp: string;
  error?: string;
  raw?: InvestigationPublic;
};

export type CurrentCaseContext = {
  caseItem: ScoredCase;
  investigationStatus: string;
  currentStageLabel: string;
  stageProgressPct: number;
  processingInfo: string;
};

export function classifyInvestigationSource(
  inv: Pick<InvestigationPublic, "trigger_reason">,
): "auto" | "manual" {
  const reason = (inv.trigger_reason || "").toLowerCase();
  if (reason.startsWith("auto_investigation") || reason.includes("auto_queue")) {
    return "auto";
  }
  return "manual";
}
