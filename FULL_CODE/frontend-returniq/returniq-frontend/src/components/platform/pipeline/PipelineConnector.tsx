"use client";

import type { PipelineStageStatus } from "./types";

export function PipelineConnector({
  fromStatus,
  toStatus,
}: {
  fromStatus: PipelineStageStatus;
  toStatus: PipelineStageStatus;
}) {
  const stateClass =
    fromStatus === "failed" || toStatus === "failed"
      ? "is-failed"
      : fromStatus === "processing" || toStatus === "processing"
        ? "is-processing"
        : fromStatus === "completed" && toStatus !== "pending"
          ? "is-completed"
          : fromStatus === "skipped"
            ? "is-skipped"
            : "is-pending";

  return (
    <div className={`pipeline-connector ${stateClass}`} aria-hidden="true">
      <span className="pipeline-connector-line" />
      <span className="pipeline-connector-arrow">→</span>
    </div>
  );
}
