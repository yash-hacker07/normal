import type {
  CaseDetailResponse,
  DecisionEvaluateResponse,
  ExplanationGenerateResponse,
  ModelInfo,
  PredictionAnalyzeResponse,
  ShapFeature,
} from "@/services/api-client";

export type PipelineStageStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed"
  | "skipped";

export type PipelineDataAvailability =
  | "available"
  | "partial"
  | "unavailable"
  | "failed";

export type PipelineStageId =
  | "return_request_received"
  | "input_validation_preprocessing"
  | "feature_engineering"
  | "ml_classification"
  | "multilingual_nlp"
  | "customer_behaviour"
  | "probability_calibration"
  | "shap_explainability"
  | "cost_decision_engine"
  | "final_decision_routing";

export type PipelineDecisionRoute = "auto_approve" | "inspect" | "escalate";

export type PipelineKeyValue = {
  label: string;
  value: string;
  unavailable?: boolean;
};

export type PipelineMetric = {
  label: string;
  value: string;
  tone?: "default" | "risk" | "safe";
};

export type PipelineShapSnapshot = {
  explanationStatus: string;
  targetClass: string | null;
  baseValue: number | null;
  summary: string;
  topFeatures: ShapFeature[];
  isMock?: boolean;
};

export type PipelineBehaviourIndicator = {
  code: string;
  severity: string;
  description: string;
};

export type PipelineStageData = {
  id: PipelineStageId;
  stepNumber: number;
  name: string;
  shortLabel: string;
  description: string;
  status: PipelineStageStatus;
  availability: PipelineDataAvailability;
  availabilityNote?: string;
  timestamp: string | null;
  timestampLabel?: string;
  summaryLine: string;
  inputs: PipelineKeyValue[];
  outputs: PipelineKeyValue[];
  metrics: PipelineMetric[];
  errorMessage?: string;
  shapSnapshot?: PipelineShapSnapshot | null;
  indicators?: PipelineBehaviourIndicator[];
};

export type PipelineExecutionInputs = {
  caseDetail?: CaseDetailResponse | null;
  prediction?: PredictionAnalyzeResponse | null;
  decisionEval?: DecisionEvaluateResponse | null;
  explanation?: ExplanationGenerateResponse | null;
  modelInfo?: ModelInfo | null;
  /** Optional raw submission input (used when a live prediction fails or is in progress) */
  pendingReturnId?: string | null;
  pendingReasonText?: string | null;
  isLoadingCase?: boolean;
  isRunningPrediction?: boolean;
  isRunningDecision?: boolean;
  isRunningShap?: boolean;
  caseError?: string | null;
  predictionError?: string | null;
  decisionError?: string | null;
  shapError?: string | null;
};

export type PipelineRoutingSummary = {
  selectedRoute: PipelineDecisionRoute | null;
  expectedCost: number | null;
  currency: string | null;
  actionExpectedCosts: { action: string; expected_cost: number }[];
  humanReviewRequired: boolean;
  policyNote: string | null;
  rationale: string | null;
  engineVersion: string | null;
  costMatrixVersion: string | null;
  isPending: boolean;
  errorMessage: string | null;
};
