"use client";

import type { PipelineDecisionRoute, PipelineRoutingSummary } from "./types";

const ROUTES: {
  key: PipelineDecisionRoute;
  title: string;
  subtitle: string;
  guardrail: string;
}[] = [
  {
    key: "auto_approve",
    title: "auto_approve",
    subtitle: "Low expected abuse cost — eligible for fast-track refund/exchange",
    guardrail: "Customer-friendly resolution",
  },
  {
    key: "inspect",
    title: "inspect",
    subtitle: "Moderate risk — routed to human/warehouse inspection queue",
    guardrail: "Human review preserved",
  },
  {
    key: "escalate",
    title: "escalate",
    subtitle: "High calibrated abuse risk — routed to Stage-2 escalation review",
    guardrail: "No automatic rejection",
  },
];

export function DecisionRoutingPanel({
  routing,
}: {
  routing: PipelineRoutingSummary;
}) {
  const costMap = new Map(
    routing.actionExpectedCosts.map((item) => [item.action, item.expected_cost]),
  );

  return (
    <section className="pipeline-routing-panel" aria-label="Decision routing">
      <div className="pipeline-routing-header">
        <div>
          <span className="pipeline-details-kicker">COST-SENSITIVE DECISION ROUTING</span>
          <h3>Three-Route Outcome (Human Review Preserved)</h3>
        </div>
        <div className="pipeline-routing-meta">
          {routing.engineVersion && <span className="preview-chip">Engine {routing.engineVersion}</span>}
          {routing.costMatrixVersion && <span className="preview-chip">Matrix {routing.costMatrixVersion}</span>}
          <span className="preview-chip">No Auto-Rejection</span>
        </div>
      </div>

      <div className="pipeline-route-grid">
        {ROUTES.map((route) => {
          const isSelected = routing.selectedRoute === route.key;
          const cost = costMap.get(route.key);

          return (
            <article
              key={route.key}
              className={`pipeline-route-card route-${route.key}${isSelected ? " is-selected" : ""}`}
            >
              <div className="pipeline-route-top">
                <code>{route.title}</code>
                <span className="pipeline-route-badge">
                  {isSelected
                    ? "Selected route"
                    : routing.isPending
                      ? "Evaluating"
                      : "Candidate"}
                </span>
              </div>
              <p>{route.subtitle}</p>
              <div className="pipeline-route-foot">
                <small>{route.guardrail}</small>
                <strong>
                  {cost !== undefined ? `E[cost] ${cost.toFixed(4)}` : "E[cost] Unavailable"}
                </strong>
              </div>
            </article>
          );
        })}
      </div>

      <div className="pipeline-routing-policy">
        <strong>Policy Safeguard:</strong>{" "}
        <span>
          {routing.policyNote ||
            "Predictions are probabilistic risk indicators. Human review is preserved; ReturnIQ never automatically rejects a customer return."}
        </span>
      </div>
    </section>
  );
}
