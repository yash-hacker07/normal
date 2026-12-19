import type { WorkspaceDefinition, WorkspaceKey } from "@/types/platform";

export const workspaces: Record<WorkspaceKey, WorkspaceDefinition> = {
  overview: {
    title: "Overview",
    description:
      "Live R2 return intelligence, calibrated abuse probabilities, fairness monitoring, and cost-saving metrics.",
  },
  "global-intelligence": {
    title: "Global Intelligence",
    description:
      "Fulfilment centre return telemetry, regional risk patterns, and interactive 3D global logistics view.",
  },
  "investigation-studio": {
    title: "Investigation Studio",
    description:
      "Inspect individual return cases, TreeSHAP feature attributions, adaptive evidence requests, and dispute dossiers.",
  },
  "escalation-agent": {
    title: "Stage-2 Escalation Resolution",
    description: "Autonomous investigation and evidence-based resolution",
  },
  "grievance-intelligence": {
    title: "Grievance Intelligence",
    description:
      "Analyze multilingual customer return reasons (English, Hinglish, Hindi) and genuine fit or quality signals.",
  },
  "analytics-reports": {
    title: "Analytics & Reports",
    description:
      "Temporal validation performance, calibration curves, cost-matrix outcomes, and fairness group comparisons.",
  },
  "product-intelligence": {
    title: "Product Intelligence",
    description:
      "Track product-level fit return rates and identify size charts causing avoidable customer returns.",
  },
  "customer-insights": {
    title: "Customer Insights",
    description:
      "Review customer return history, tenure segments, order values, and repeat-returner behavior fairly.",
  },
  "ai-copilot": {
    title: "AI Copilot",
    description:
      "Ask questions about return investigations, model decisions, size-chart anomalies, and policy guardrails.",
  },
  "audit-trail": {
    title: "Audit Trail",
    description:
      "Immutable decision log tracking AI predictions, human reviews, evidence inspections, and Stage-2 escalations.",
  },
  settings: {
    title: "Settings",
    description:
      "Configure ReturnIQ backend API URL, organization scope, display preferences, and workspace behavior.",
  },
};
