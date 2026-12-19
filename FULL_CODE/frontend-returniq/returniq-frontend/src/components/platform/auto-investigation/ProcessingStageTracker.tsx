"use client";

import type { InvestigationStageStatus, ProcessingStageItem } from "./types";

const STAGE_SYMBOLS: Record<InvestigationStageStatus, { symbol: string; label: string }> = {
  pending: { symbol: "○", label: "Pending" },
  running: { symbol: "◌", label: "Running" },
  completed: { symbol: "✓", label: "Completed" },
  failed: { symbol: "✕", label: "Failed" },
};

export function ProcessingStageTracker({
  stages,
}: {
  stages: ProcessingStageItem[];
}) {
  return (
    <section className="auto-tracker-card" aria-label="Investigation stage tracker">
      <div className="auto-tracker-head">
        <span className="pipeline-details-kicker">LIVE STAGE TRACKER</span>
        <strong>Investigation Execution Steps</strong>
      </div>

      <ol className="auto-tracker-list">
        {stages.map((stage, idx) => {
          const meta = STAGE_SYMBOLS[stage.status];
          return (
            <li key={stage.id} className={`auto-tracker-item status-${stage.status}`}>
              <span className="auto-tracker-icon" aria-hidden="true">
                {meta.symbol}
              </span>
              <div className="auto-tracker-body">
                <div className="auto-tracker-row">
                  <strong>
                    {idx + 1}. {stage.label}
                  </strong>
                  <span>{meta.label}</span>
                </div>
                <p>{stage.detail}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
