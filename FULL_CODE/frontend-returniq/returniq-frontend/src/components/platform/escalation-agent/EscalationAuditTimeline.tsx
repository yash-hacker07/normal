"use client";

import type {
  CaseDetailResponse,
  EscalationAutomationPublic,
  EvidenceChainResponse,
} from "@/services/api-client";
import { resolveEffectiveVerdict } from "./EscalationQueueTable";

type TimelineEvent = {
  id: string;
  origin: "AI Recommendation" | "Human Decision" | "Stage-1 System" | "Evidence Check";
  title: string;
  detail: string;
  timestamp: string | null;
};

export function EscalationAuditTimeline({
  caseDetail,
  escalation,
  evidenceChain,
}: {
  caseDetail: CaseDetailResponse | null;
  escalation: EscalationAutomationPublic | null;
  evidenceChain: EvidenceChainResponse | null;
}) {
  const events: TimelineEvent[] = [];

  if (caseDetail) {
    events.push({
      id: "stage1-esc",
      origin: "Stage-1 System",
      title: `Stage-1 Escalation Triggered (${caseDetail.case.decision})`,
      detail: `Predicted ${caseDetail.case.predicted_class} with ${(caseDetail.case.confidence * 100).toFixed(1)}% calibrated P(abusive).`,
      timestamp: caseDetail.case.return_request_date,
    });
  }

  for (const rec of evidenceChain?.evidence_records ?? []) {
    events.push({
      id: `ev-${rec.id}`,
      origin: "Evidence Check",
      title: `Evidence ${rec.evidence_type} (${rec.inspection_outcome})`,
      detail: rec.title,
      timestamp: rec.inspected_at ?? rec.captured_at,
    });
  }

  for (const h of caseDetail?.audit_history ?? []) {
    const actor = String(h.actor_id || "system");
    const isHuman = actor !== "system" && !actor.includes("agent") && !actor.includes("n8n");
    events.push({
      id: `audit-${String(h.id)}`,
      origin: isHuman ? "Human Decision" : "AI Recommendation",
      title: `${String(h.event_type)}${h.new_action ? ` → ${String(h.new_action)}` : ""}`,
      detail: `${String(h.rationale || "")} (Actor: ${actor})`,
      timestamp: h.created_at ? String(h.created_at) : null,
    });
  }

  if (escalation) {
    const resolved = resolveEffectiveVerdict(escalation);
    events.push({
      id: `stage2-${escalation.id}`,
      origin: "AI Recommendation",
      title: `Stage-2 Agent Verdict: ${resolved.effectiveVerdict.toUpperCase()}`,
      detail: `${escalation.reasoning_summary} (${resolved.completedChecks} thorough checks, ${(escalation.verdict_confidence * 100).toFixed(1)}% confidence)`,
      timestamp: escalation.created_at,
    });
  }

  return (
    <section className="esc-panel" aria-label="Decision History and Audit Trail">
      <div className="esc-panel-head">
        <div>
          <span className="pipeline-details-kicker">DECISION HISTORY &amp; AUDIT TRAIL</span>
          <h3>Chronological Event Log</h3>
        </div>
        <span className="preview-chip">{events.length} EVENTS</span>
      </div>

      {events.length === 0 ? (
        <div className="esc-empty-box">
          <strong>No audit events yet</strong>
          <p>Select an escalated case to inspect its Stage-1, evidence, and Stage-2 audit trail.</p>
        </div>
      ) : (
        <ol className="esc-audit-list">
          {events.map((ev) => (
            <li key={ev.id} className="esc-audit-item">
              <div className="esc-audit-top">
                <span
                  className={`esc-origin-badge ${
                    ev.origin === "Human Decision"
                      ? "origin-human"
                      : ev.origin === "AI Recommendation"
                        ? "origin-ai"
                        : "origin-system"
                  }`}
                >
                  {ev.origin}
                </span>
                <time>{ev.timestamp ? new Date(ev.timestamp).toLocaleString() : "Timestamp unavailable"}</time>
              </div>
              <strong>{ev.title}</strong>
              <p>{ev.detail}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
