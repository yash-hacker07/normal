"use client";

import type { AutoInvestigationRunState, CurrentCaseContext } from "./types";

export function CurrentProcessingCase({
  currentCase,
  runState,
}: {
  currentCase: CurrentCaseContext | null;
  runState: AutoInvestigationRunState;
}) {
  if (!currentCase) {
    return (
      <section className="auto-current-card is-empty" aria-label="Currently processing return case">
        <span className="pipeline-details-kicker">LIVE PROCESSING CASE</span>
        <strong>
          {runState === "completed"
            ? "Batch execution finished"
            : runState === "failed"
              ? "Execution halted on error"
              : "No case currently processing"}
        </strong>
        <p>
          Start Auto Investigation to process queued return cases and inspect live agent progress here.
        </p>
      </section>
    );
  }

  const { caseItem, investigationStatus, currentStageLabel, stageProgressPct, processingInfo } =
    currentCase;

  return (
    <section className="auto-current-card" aria-label="Currently processing return case">
      <div className="auto-current-head">
        <div>
          <span className="pipeline-details-kicker">CURRENTLY PROCESSING</span>
          <h4>{caseItem.return_id}</h4>
        </div>
        <span className="preview-chip">{investigationStatus}</span>
      </div>

      <div className="auto-current-grid">
        <div>
          <small>Current stage</small>
          <strong>{currentStageLabel}</strong>
        </div>
        <div>
          <small>Stage-1 decision / P(abusive)</small>
          <strong>
            {caseItem.decision} · {(caseItem.confidence * 100).toFixed(1)}%
          </strong>
        </div>
        <div>
          <small>Category &amp; Price</small>
          <strong>
            {caseItem.category} · ₹{Math.round(caseItem.item_price_inr).toLocaleString()}
          </strong>
        </div>
        <div>
          <small>Stage progress</small>
          <strong>{stageProgressPct}%</strong>
        </div>
      </div>

      <div className="auto-current-bar">
        <i style={{ width: `${stageProgressPct}%` }} />
      </div>

      <p className="auto-current-info">{processingInfo}</p>
    </section>
  );
}
