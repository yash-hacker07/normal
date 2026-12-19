"use client";

import type {
  AdaptiveEvidenceResponse,
  CaseDetailResponse,
  EscalationAutomationPublic,
  EvidenceChainResponse,
} from "@/services/api-client";

type StepStatus = "pending" | "running" | "completed" | "failed";

type StepItem = {
  step: number;
  title: string;
  description: string;
  status: StepStatus;
  output: string;
  timestamp: string | null;
};

export function AgentInvestigationStepper({
  caseDetail,
  escalation,
  evidenceChain,
  adaptiveEvidence,
  isRunning,
  error,
}: {
  caseDetail: CaseDetailResponse | null;
  escalation: EscalationAutomationPublic | null;
  evidenceChain: EvidenceChainResponse | null;
  adaptiveEvidence: AdaptiveEvidenceResponse | null;
  isRunning: boolean;
  error: string | null;
}) {
  const checksMap = new Map(
    (escalation?.thorough_checks ?? []).map((c) => [c.check_name, c]),
  );

  const productCheck = checksMap.get("product_history_and_size_chart");
  const evidenceCheck = checksMap.get("evidence_chain_of_custody");
  const adaptiveCheck = checksMap.get("adaptive_evidence_requirements");
  const cfCheck = checksMap.get("counterfactual_sensitivity");
  const synthCheck = checksMap.get("stage1_probability_and_shap");

  const mapCheckStatus = (
    check: { status: string } | undefined,
    fallbackDone: boolean,
  ): StepStatus => {
    if (error && !escalation) return "failed";
    if (isRunning && !escalation) return "running";
    if (check) {
      if (check.status === "completed") return "completed";
      if (check.status === "warning") return "completed";
      return "pending";
    }
    if (escalation) return "completed";
    return fallbackDone ? "completed" : "pending";
  };

  const steps: StepItem[] = [
    {
      step: 1,
      title: "Case Context Retrieval",
      description: "Load Stage-1 return payload, customer order history, and escalation drivers.",
      status: error && !caseDetail ? "failed" : caseDetail ? "completed" : isRunning ? "running" : "pending",
      output: caseDetail
        ? `${caseDetail.case.return_id} · Stage-1 ${caseDetail.case.decision} (${(caseDetail.case.confidence * 100).toFixed(1)}% P(abusive))`
        : "Waiting for case selection",
      timestamp: caseDetail?.case.return_request_date ?? null,
    },
    {
      step: 2,
      title: "Product Insights Retrieval",
      description: "Check SKU fit-return rate, quality defect share, and size-chart deviations.",
      status: mapCheckStatus(productCheck, false),
      output: productCheck?.finding || (escalation ? "Product history checked" : "Pending Stage-2 run"),
      timestamp: escalation?.created_at ?? null,
    },
    {
      step: 3,
      title: "Evidence Chain Review",
      description: "Inspect submitted photos, delivery records, and warehouse inspection outcomes.",
      status: mapCheckStatus(evidenceCheck, Boolean(evidenceChain && evidenceChain.total_records > 0)),
      output:
        evidenceCheck?.finding ||
        (evidenceChain
          ? `${evidenceChain.total_records} evidence record(s), ${evidenceChain.evidence_requests.length} request(s)`
          : "Pending evidence chain load"),
      timestamp: evidenceChain?.evidence_records[0]?.captured_at ?? escalation?.created_at ?? null,
    },
    {
      step: 4,
      title: "Adaptive Evidence Requirement Analysis",
      description: "Determine missing evidence items required for confident resolution.",
      status: mapCheckStatus(adaptiveCheck, Boolean(adaptiveEvidence)),
      output:
        adaptiveCheck?.finding ||
        adaptiveEvidence?.rationale_summary ||
        "Pending adaptive evidence evaluation",
      timestamp: escalation?.created_at ?? null,
    },
    {
      step: 5,
      title: "Counterfactual Probe",
      description: "Test whether plausible genuine changes flip the Stage-1 escalation decision.",
      status: mapCheckStatus(cfCheck, false),
      output:
        cfCheck?.finding ||
        (escalation
          ? escalation.counterfactual_flipped
            ? "Counterfactual probe flipped decision — supports plausible claim"
            : "Decision remained stable under counterfactual probe"
          : "Pending counterfactual probe"),
      timestamp: escalation?.created_at ?? null,
    },
    {
      step: 6,
      title: "Evidence and Signal Synthesis",
      description: "Synthesize Stage-1 SHAP drivers, abuse signals, and plausibility factors.",
      status: mapCheckStatus(synthCheck, false),
      output:
        escalation?.reasoning_summary ||
        synthCheck?.finding ||
        "Pending multi-signal synthesis",
      timestamp: escalation?.created_at ?? null,
    },
    {
      step: 7,
      title: "Final Verdict Generation",
      description: "Apply confidence and thorough-check thresholds to output accept, reject, or human review.",
      status: error && !escalation ? "failed" : isRunning ? "running" : escalation ? "completed" : "pending",
      output: escalation
        ? `Verdict: ${escalation.verdict} (${(escalation.verdict_confidence * 100).toFixed(1)}% confidence)`
        : "Awaiting Stage-2 agent execution",
      timestamp: escalation?.created_at ?? null,
    },
  ];

  return (
    <section className="esc-panel" aria-label="Agent Investigation Workflow">
      <div className="esc-panel-head">
        <div>
          <span className="pipeline-details-kicker">STAGE-2 AGENT WORKFLOW</span>
          <h3>7-Step Autonomous Re-Verification</h3>
        </div>
        {escalation && (
          <span className="preview-chip">
            {escalation.agent_execution_mode}
            {escalation.llm_model ? ` · ${escalation.llm_model}` : ""}
          </span>
        )}
      </div>

      <ol className="esc-stepper">
        {steps.map((s) => (
          <li key={s.step} className={`esc-step esc-step-${s.status}`}>
            <div className="esc-step-marker" aria-hidden="true">
              {s.status === "completed"
                ? "✓"
                : s.status === "running"
                  ? "◌"
                  : s.status === "failed"
                    ? "✕"
                    : s.step}
            </div>
            <div className="esc-step-body">
              <div className="esc-step-top">
                <strong>
                  {s.step}. {s.title}
                </strong>
                <span className={`esc-status-tag tag-${s.status}`}>
                  {s.status === "completed"
                    ? "Completed"
                    : s.status === "running"
                      ? "Running"
                      : s.status === "failed"
                        ? "Failed"
                        : "Pending"}
                </span>
              </div>
              <p className="esc-step-desc">{s.description}</p>
              <p className="esc-step-out">{s.output}</p>
              {s.timestamp && (
                <time className="esc-step-time">{new Date(s.timestamp).toLocaleString()}</time>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
