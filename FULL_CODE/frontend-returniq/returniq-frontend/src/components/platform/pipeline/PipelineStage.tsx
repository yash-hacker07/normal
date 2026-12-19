"use client";

import { getStageStatusMeta } from "./PipelineExecutionStatus";
import type { PipelineStageData } from "./types";

export function PipelineStage({
  stage,
  selected,
  onSelect,
}: {
  stage: PipelineStageData;
  selected: boolean;
  onSelect: (stageId: PipelineStageData["id"]) => void;
}) {
  const meta = getStageStatusMeta(stage.status);

  return (
    <button
      type="button"
      className={`pipeline-stage-node ${meta.className}${selected ? " is-selected" : ""}`}
      aria-pressed={selected}
      onClick={() => onSelect(stage.id)}
    >
      <div className="pipeline-stage-head">
        <span className="pipeline-step-index">0{stage.stepNumber}</span>
        <span className={`pipeline-stage-pill ${meta.className}`}>
          <i aria-hidden="true">{meta.symbol}</i>
          {meta.label}
        </span>
      </div>
      <strong className="pipeline-stage-title">{stage.name}</strong>
      <p className="pipeline-stage-summary">{stage.summaryLine}</p>
      <div className="pipeline-stage-foot">
        <span>
          {stage.availability === "available"
            ? "Live data"
            : stage.availability === "partial"
              ? "Partial data"
              : stage.availability === "failed"
                ? "Execution error"
                : "Unavailable"}
        </span>
        <span aria-hidden="true">{selected ? "Inspecting" : "Details →"}</span>
      </div>
    </button>
  );
}
