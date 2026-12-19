"use client";

import type { CaseDetailResponse, EscalationAutomationPublic } from "@/services/api-client";

export function EscalationFindingsPanel({
  escalation,
  caseDetail,
}: {
  escalation: EscalationAutomationPublic | null;
  caseDetail: CaseDetailResponse | null;
}) {
  const latestInv = (caseDetail?.investigations?.[0] ?? null) as Record<string, unknown> | null;
  const latestReport = (latestInv?.latest_report ?? null) as Record<string, unknown> | null;

  const supportingSignals: string[] = escalation?.accept_plausibility_points?.length
    ? escalation.accept_plausibility_points
    : Array.isArray(latestReport?.mitigating_signals)
      ? latestReport.mitigating_signals.map(String)
      : [];

  const mitigatingSignals: string[] = escalation?.supporting_abuse_points?.length
    ? escalation.supporting_abuse_points
    : escalation?.why_escalated?.length
      ? escalation.why_escalated
      : Array.isArray(latestReport?.supporting_signals)
        ? latestReport.supporting_signals.map(String)
        : [];

  const evidenceGaps: string[] = Array.isArray(latestReport?.evidence_gaps)
    ? latestReport.evidence_gaps.map(String)
    : (escalation?.thorough_checks ?? [])
        .filter((c) => c.status !== "completed" || c.favors === "neutral")
        .map((c) => `${c.check_name}: ${c.finding}`);

  const nextSteps: string[] = Array.isArray(latestReport?.recommended_next_steps)
    ? latestReport.recommended_next_steps.map(String)
    : escalation
      ? [
          escalation.verdict === "accept"
            ? "Approve customer return/exchange if confidence & check thresholds are satisfied."
            : escalation.verdict === "reject"
              ? "Confirm abuse evidence with human reviewer before any adverse action."
              : "Assign to human reviewer to resolve open evidence gaps.",
        ]
      : [];

  return (
    <section className="esc-panel" aria-label="Investigation Findings">
      <div className="esc-panel-head">
        <div>
          <span className="pipeline-details-kicker">STRUCTURED AGENT REPORT</span>
          <h3>Investigation Findings</h3>
        </div>
        <span className="preview-chip">GROUNDED IN BACKEND</span>
      </div>

      <div className="esc-findings-grid">
        <div className="esc-finding-card">
          <h4>Supporting Signals (Customer Claim)</h4>
          {supportingSignals.length > 0 ? (
            <ul>
              {supportingSignals.map((item, idx) => (
                <li key={`sup-${idx}`}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="esc-muted">No supporting plausibility signals returned yet.</p>
          )}
        </div>

        <div className="esc-finding-card">
          <h4>Mitigating Signals (Risk / Concerns)</h4>
          {mitigatingSignals.length > 0 ? (
            <ul>
              {mitigatingSignals.map((item, idx) => (
                <li key={`mit-${idx}`}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="esc-muted">No risk-raising signals returned yet.</p>
          )}
        </div>

        <div className="esc-finding-card">
          <h4>Evidence Gaps</h4>
          {evidenceGaps.length > 0 ? (
            <ul>
              {evidenceGaps.map((item, idx) => (
                <li key={`gap-${idx}`}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="esc-muted">No unresolved evidence gaps reported.</p>
          )}
        </div>

        <div className="esc-finding-card">
          <h4>Recommended Next Steps</h4>
          {nextSteps.length > 0 ? (
            <ol>
              {nextSteps.map((item, idx) => (
                <li key={`step-${idx}`}>{item}</li>
              ))}
            </ol>
          ) : (
            <p className="esc-muted">Run Stage-2 Escalation Agent to generate next steps.</p>
          )}
        </div>
      </div>
    </section>
  );
}
