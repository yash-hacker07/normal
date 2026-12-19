"use client";

import type { PipelineStageData, PipelineStageStatus } from "./types";

const STATUS_META: Record<
  PipelineStageStatus,
  { label: string; symbol: string; className: string }
> = {
  pending: { label: "Pending", symbol: "○", className: "pipeline-status-pending" },
  processing: { label: "Processing", symbol: "◌", className: "pipeline-status-processing" },
  completed: { label: "Completed", symbol: "✓", className: "pipeline-status-completed" },
  failed: { label: "Failed", symbol: "✕", className: "pipeline-status-failed" },
  skipped: { label: "Skipped", symbol: "↷", className: "pipeline-status-skipped" },
};

export function getStageStatusMeta(status: PipelineStageStatus) {
  return STATUS_META[status];
}

export function PipelineExecutionStatus({
  stages,
  returnId,
  modelVersion,
  onRunLivePipeline,
  isRunningLive,
  canRunLive,
}: {
  stages: PipelineStageData[];
  returnId?: string | null;
  modelVersion?: string | null;
  onRunLivePipeline?: () => void;
  isRunningLive?: boolean;
  canRunLive?: boolean;
}) {
  const counts = stages.reduce(
    (acc, stage) => {
      acc[stage.status] += 1;
      return acc;
    },
    { pending: 0, processing: 0, completed: 0, failed: 0, skipped: 0 } as Record<
      PipelineStageStatus,
      number
    >,
  );

  const overallStatus: PipelineStageStatus =
    counts.failed > 0
      ? "failed"
      : counts.processing > 0
        ? "processing"
        : counts.completed === stages.length
          ? "completed"
          : counts.completed > 0 || counts.skipped > 0
            ? "processing"
            : "pending";

  const overallMeta = STATUS_META[overallStatus];

  return (
    <div className="pipeline-exec-bar">
      <div className="pipeline-exec-summary">
        <span className={`pipeline-badge ${overallMeta.className}`}>
          <i aria-hidden="true">{overallMeta.symbol}</i>
          {counts.failed > 0
            ? "Attention needed"
            : counts.processing > 0 && counts.completed < stages.length
              ? "Executing pipeline"
              : counts.completed === stages.length
                ? "All 10 stages completed"
                : `${counts.completed}/${stages.length} stages completed`}
        </span>
        <div className="pipeline-exec-meta">
          {returnId && <strong>{returnId}</strong>}
          {modelVersion && <span>Model {modelVersion}</span>}
          <span className="pipeline-exec-counts">
            {counts.completed} completed
            {counts.processing > 0 ? ` · ${counts.processing} processing` : ""}
            {counts.skipped > 0 ? ` · ${counts.skipped} skipped` : ""}
            {counts.failed > 0 ? ` · ${counts.failed} failed` : ""}
            {counts.pending > 0 ? ` · ${counts.pending} pending` : ""}
          </span>
        </div>
      </div>

      {onRunLivePipeline && (
        <button
          type="button"
          className="secondary-button"
          disabled={!canRunLive || isRunningLive}
          onClick={onRunLivePipeline}
          title="Execute live POST /api/v1/predictions/analyze to populate full NLP, SHAP, and cost-matrix telemetry"
        >
          {isRunningLive ? "Running live pipeline…" : "Run Live Pipeline"}
        </button>
      )}
    </div>
  );
}
