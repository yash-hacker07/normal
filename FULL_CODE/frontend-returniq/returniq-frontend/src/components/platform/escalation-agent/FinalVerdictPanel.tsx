"use client";

import type { EscalationAutomationPublic } from "@/services/api-client";
import {
  resolveEffectiveVerdict,
  STAGE2_MIN_CONFIDENCE,
  STAGE2_MIN_THOROUGH_CHECKS,
} from "./EscalationQueueTable";

const VERDICT_DISPLAY = {
  accept: { label: "ACCEPT", cls: "verdict-accept", desc: "Claim appears plausible and supported by checks." },
  reject: { label: "REJECT", cls: "verdict-reject", desc: "Multi-signal abuse confirmed by Stage-2 verification." },
  human_review_required: {
    label: "HUMAN REVIEW REQUIRED",
    cls: "verdict-human",
    desc: "Insufficient confidence or checks for automated resolution — human reviewer must decide.",
  },
};

export function FinalVerdictPanel({
  escalation,
  isRunning,
  onRunAgent,
  selectedReturnId,
}: {
  escalation: EscalationAutomationPublic | null;
  isRunning: boolean;
  onRunAgent: () => void;
  selectedReturnId: string | null;
}) {
  if (!escalation) {
    return (
      <section className="esc-verdict-panel verdict-human" aria-label="Final Verdict">
        <div className="esc-verdict-head">
          <div>
            <span className="pipeline-details-kicker">STAGE-2 FINAL VERDICT</span>
            <h3>{isRunning ? "STAGE-2 AGENT RUNNING…" : "AWAITING STAGE-2 VERIFICATION"}</h3>
          </div>
          {selectedReturnId && (
            <button
              type="button"
              className="primary-button"
              disabled={isRunning}
              onClick={onRunAgent}
            >
              {isRunning ? "Investigating…" : "Run Stage-2 Agent"}
            </button>
          )}
        </div>
        <p className="esc-verdict-summary">
          Run the TrueClaim Autonomous Stage-2 Escalation Resolution Agent to verify escalation drivers and produce an evidence-backed recommendation.
        </p>
      </section>
    );
  }

  const resolved = resolveEffectiveVerdict(escalation);
  const meta = VERDICT_DISPLAY[resolved.effectiveVerdict];

  return (
    <section className={`esc-verdict-panel ${meta.cls}`} aria-label="Final Verdict">
      <div className="esc-verdict-head">
        <div>
          <span className="pipeline-details-kicker">STAGE-2 FINAL VERDICT</span>
          <div className="esc-verdict-banner">
            <h3>{meta.label}</h3>
            <span className="esc-verdict-conf">
              {(escalation.verdict_confidence * 100).toFixed(1)}% confidence
            </span>
          </div>
        </div>
        <button
          type="button"
          className="secondary-button"
          disabled={isRunning}
          onClick={onRunAgent}
        >
          {isRunning ? "Re-running…" : "Re-run Stage-2 Agent"}
        </button>
      </div>

      <p className="esc-verdict-summary">{escalation.reasoning_summary || meta.desc}</p>

      {resolved.thresholdReason && (
        <div className="esc-threshold-alert" role="status">
          <strong>Human-Review Safeguard Active:</strong> {resolved.thresholdReason}
        </div>
      )}

      <div className="esc-verdict-metrics">
        <div>
          <small>Threshold Status</small>
          <strong>
            {resolved.thresholdMet
              ? `Met (≥ ${(STAGE2_MIN_CONFIDENCE * 100).toFixed(0)}% conf, ≥ ${STAGE2_MIN_THOROUGH_CHECKS} checks)`
              : "Not Met — Routed to Human Review"}
          </strong>
        </div>
        <div>
          <small>Completed Thorough Checks</small>
          <strong>
            {resolved.completedChecks} / {escalation.thorough_checks.length}
          </strong>
        </div>
        <div>
          <small>Counterfactual Flipped</small>
          <strong>{escalation.counterfactual_flipped ? "Yes (Plausible)" : "No"}</strong>
        </div>
      </div>

      {escalation.thorough_checks.length > 0 && (
        <div className="esc-checks-list">
          <h4>Completed Thorough Checks</h4>
          <ul>
            {escalation.thorough_checks.map((chk) => (
              <li key={chk.check_name}>
                <span className={`esc-check-favors favors-${chk.favors}`}>{chk.favors}</span>
                <div>
                  <strong>{chk.check_name}</strong>
                  <p>{chk.finding}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
