"use client";

import type { AutoInvestigationRunState } from "./types";

export function AutoInvestigationProgress({
  runState,
  processedCount,
  totalCount,
  succeededCount,
  failedCount,
  statusMessage,
}: {
  runState: AutoInvestigationRunState;
  processedCount: number;
  totalCount: number;
  succeededCount: number;
  failedCount: number;
  statusMessage: string | null;
}) {
  const pct =
    totalCount > 0 ? Math.min(100, Math.round((processedCount / totalCount) * 100)) : 0;

  return (
    <div className="auto-progress-card">
      <div className="auto-progress-head">
        <div>
          <strong>Batch Progress</strong>
          <span>
            {totalCount > 0
              ? `${processedCount} of ${totalCount} cases processed (${pct}%)`
              : "No active batch queued"}
          </span>
        </div>
        <div className="auto-progress-counts">
          <span className="auto-count-ok">{succeededCount} succeeded</span>
          {failedCount > 0 && <span className="auto-count-err">{failedCount} failed</span>}
        </div>
      </div>

      <div
        className="auto-progress-track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <i
          className={`state-${runState}`}
          style={{ width: `${pct}%` }}
        />
      </div>

      {statusMessage && <p className="auto-progress-note">{statusMessage}</p>}
    </div>
  );
}
