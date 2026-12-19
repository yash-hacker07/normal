"use client";

import type {
  AutoInvestigationQueueScope,
  AutoInvestigationRunState,
} from "./types";

const STATE_LABELS: Record<AutoInvestigationRunState, { label: string; badgeClass: string }> = {
  idle: { label: "Start", badgeClass: "auto-state-idle" },
  running: { label: "Running", badgeClass: "auto-state-running" },
  paused: { label: "Paused", badgeClass: "auto-state-paused" },
  stopping: { label: "Stopping", badgeClass: "auto-state-stopping" },
  completed: { label: "Completed", badgeClass: "auto-state-completed" },
  failed: { label: "Failed", badgeClass: "auto-state-failed" },
};

export function AutoInvestigationControl({
  runState,
  queueScope,
  onQueueScopeChange,
  batchLimit,
  onBatchLimitChange,
  eligibleCount,
  onStart,
  onPause,
  onResume,
  onStop,
}: {
  runState: AutoInvestigationRunState;
  queueScope: AutoInvestigationQueueScope;
  onQueueScopeChange: (scope: AutoInvestigationQueueScope) => void;
  batchLimit: number;
  onBatchLimitChange: (limit: number) => void;
  eligibleCount: number;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
}) {
  const meta = STATE_LABELS[runState];
  const isRunning = runState === "running";
  const isPaused = runState === "paused";
  const isStopping = runState === "stopping";
  const canStart = runState === "idle" || runState === "completed" || runState === "failed";

  return (
    <div className="auto-control-bar">
      <div className="auto-control-info">
        <div className="auto-control-title-row">
          <span className={`auto-state-badge ${meta.badgeClass}`}>{meta.label}</span>
          <strong>Auto Investigation Queue</strong>
          <span className="preview-chip">{eligibleCount} ELIGIBLE IN VIEW</span>
        </div>
        <p>
          Sequentially investigates queued return cases via the ReturnIQ Investigation Agent while preserving human review.
        </p>
      </div>

      <div className="auto-control-actions">
        <label className="auto-control-select">
          <span>Queue scope</span>
          <select
            aria-label="Auto investigation queue scope"
            value={queueScope}
            disabled={!canStart}
            onChange={(e) => onQueueScopeChange(e.target.value as AutoInvestigationQueueScope)}
          >
            <option value="flagged">Flagged (Escalate + Inspect)</option>
            <option value="escalate">Escalated only</option>
            <option value="all">All loaded cases</option>
          </select>
        </label>

        <label className="auto-control-select">
          <span>Max cases</span>
          <select
            aria-label="Max cases to auto-investigate"
            value={batchLimit}
            disabled={!canStart}
            onChange={(e) => onBatchLimitChange(Number(e.target.value))}
          >
            <option value={3}>3 cases</option>
            <option value={5}>5 cases</option>
            <option value={10}>10 cases</option>
            <option value={25}>25 cases</option>
          </select>
        </label>

        <div className="auto-control-buttons">
          {canStart && (
            <button
              type="button"
              className="primary-button"
              disabled={eligibleCount === 0}
              onClick={onStart}
            >
              {runState === "idle" ? "Start Auto Investigation" : "Restart Auto Investigation"}
            </button>
          )}
          {isRunning && (
            <button type="button" className="secondary-button" onClick={onPause}>
              Pause
            </button>
          )}
          {isPaused && (
            <button type="button" className="primary-button" onClick={onResume}>
              Resume
            </button>
          )}
          {(isRunning || isPaused || isStopping) && (
            <button
              type="button"
              className="secondary-button auto-stop-btn"
              disabled={isStopping}
              onClick={onStop}
            >
              {isStopping ? "Stopping…" : "Stop"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
