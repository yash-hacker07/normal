"use client";

import type { EscalationAutomationPublic, ScoredCase } from "@/services/api-client";

export type EffectiveVerdict = "accept" | "reject" | "human_review_required";

export const STAGE2_MIN_CONFIDENCE = 0.7;
export const STAGE2_MIN_THOROUGH_CHECKS = 4;

export function resolveEffectiveVerdict(
  esc: EscalationAutomationPublic | null | undefined,
): {
  effectiveVerdict: EffectiveVerdict;
  thresholdMet: boolean;
  completedChecks: number;
  thresholdReason: string | null;
} {
  if (!esc) {
    return {
      effectiveVerdict: "human_review_required",
      thresholdMet: false,
      completedChecks: 0,
      thresholdReason: "Stage-2 investigation has not been executed yet.",
    };
  }

  const completedChecks = esc.thorough_checks.filter(
    (c) => c.status === "completed",
  ).length;
  const confMet = esc.verdict_confidence >= STAGE2_MIN_CONFIDENCE;
  const checksMet = completedChecks >= STAGE2_MIN_THOROUGH_CHECKS;
  const thresholdMet = confMet && checksMet;

  if (esc.verdict === "human_review_required") {
    return {
      effectiveVerdict: "human_review_required",
      thresholdMet,
      completedChecks,
      thresholdReason:
        "Stage-2 agent explicitly routed this case to human_review_required.",
    };
  }

  if (!thresholdMet) {
    const reasons: string[] = [];
    if (!confMet) {
      reasons.push(
        `confidence ${(esc.verdict_confidence * 100).toFixed(1)}% < ${(STAGE2_MIN_CONFIDENCE * 100).toFixed(0)}% threshold`,
      );
    }
    if (!checksMet) {
      reasons.push(
        `${completedChecks} completed checks < ${STAGE2_MIN_THOROUGH_CHECKS} required`,
      );
    }
    return {
      effectiveVerdict: "human_review_required",
      thresholdMet: false,
      completedChecks,
      thresholdReason: `Routed to human review because ${reasons.join(" and ")}.`,
    };
  }

  return {
    effectiveVerdict: esc.verdict,
    thresholdMet: true,
    completedChecks,
    thresholdReason: null,
  };
}

export function EscalationQueueTable({
  cases,
  escalationsByReturnId,
  selectedId,
  runningReturnId,
  loading,
  onSelect,
  onRunAgent,
}: {
  cases: ScoredCase[];
  escalationsByReturnId: Map<string, EscalationAutomationPublic>;
  selectedId: string | null;
  runningReturnId: string | null;
  loading: boolean;
  onSelect: (returnId: string) => void;
  onRunAgent: (returnId: string) => void;
}) {
  if (loading && cases.length === 0) {
    return (
      <div className="esc-empty-box">
        <strong>Loading escalated queue…</strong>
        <p>Fetching Stage-1 escalated return cases from the backend.</p>
      </div>
    );
  }

  if (cases.length === 0) {
    return (
      <div className="esc-empty-box">
        <strong>No escalated cases found</strong>
        <p>No Stage-1 cases with decision = escalate are currently in the queue.</p>
      </div>
    );
  }

  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>Return ID</th>
            <th>Customer</th>
            <th>Product</th>
            <th>Return Reason</th>
            <th>Stage-1 Class</th>
            <th>Abuse Prob</th>
            <th>Stage-1</th>
            <th>Escalated At</th>
            <th>Stage-2 Status</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {cases.map((row) => {
            const esc = escalationsByReturnId.get(row.return_id) ?? null;
            const isRunning = runningReturnId === row.return_id;
            const isSelected = selectedId === row.return_id;
            const resolved = esc ? resolveEffectiveVerdict(esc) : null;

            return (
              <tr
                key={row.return_id}
                className={isSelected ? "esc-row-selected" : "selectable-row"}
              >
                <td>
                  <button
                    type="button"
                    className="case-id-button"
                    onClick={() => onSelect(row.return_id)}
                  >
                    {row.return_id}
                  </button>
                </td>
                <td>{row.customer_id}</td>
                <td>
                  <strong>{row.title || row.sub_category}</strong>
                  <small>{row.product_id}</small>
                </td>
                <td className="esc-reason-cell" title={row.customer_reason}>
                  {row.customer_reason}
                </td>
                <td>{row.predicted_class}</td>
                <td>{(row.confidence * 100).toFixed(1)}%</td>
                <td>
                  <span className="case-status status-needs-review">{row.decision}</span>
                </td>
                <td>{row.return_request_date}</td>
                <td>
                  {isRunning ? (
                    <span className="esc-pill esc-pill-running">Running</span>
                  ) : resolved ? (
                    <span className={`esc-pill esc-pill-${resolved.effectiveVerdict}`}>
                      {resolved.effectiveVerdict === "accept"
                        ? "Accepted"
                        : resolved.effectiveVerdict === "reject"
                          ? "Rejected"
                          : "Human Review"}
                    </span>
                  ) : (
                    <span className="esc-pill esc-pill-pending">Pending</span>
                  )}
                </td>
                <td>
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={runningReturnId !== null}
                    onClick={() => {
                      onSelect(row.return_id);
                      onRunAgent(row.return_id);
                    }}
                  >
                    {isRunning ? "Running…" : esc ? "Re-verify" : "Investigate"}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
