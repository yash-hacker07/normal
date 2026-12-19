"use client";

import type { PredictionAnalyzeResponse } from "@/services/api-client";

const CLASS_LABELS: Record<string, string> = {
  genuine_fit: "Genuine Fit Issue",
  genuine_quality: "Genuine Quality Defect",
  genuine_wrong_item: "Genuine Wrong Item",
  abusive: "Abusive / Suspicious Claim",
};

export function GrievancePredictionCard({
  prediction,
}: {
  prediction: PredictionAnalyzeResponse | null;
}) {
  if (!prediction) {
    return (
      <div className="grievance-pred-card is-unavailable">
        <span className="pipeline-details-kicker">PREDICTION SUMMARY</span>
        <strong>No live prediction available</strong>
        <p>Submit a complaint above to generate a live CatBoost + NLP grievance prediction.</p>
      </div>
    );
  }

  const predClass = prediction.predicted_class ?? "unavailable";
  const classLabel = CLASS_LABELS[predClass] ?? predClass;
  const confidencePct =
    prediction.confidence !== null && prediction.confidence !== undefined
      ? `${(prediction.confidence * 100).toFixed(1)}%`
      : "Unavailable";

  const probs = prediction.class_probabilities;

  return (
    <div className="grievance-pred-card">
      <div className="grievance-pred-top">
        <div>
          <span className="pipeline-details-kicker">PREDICTED GRIEVANCE CATEGORY</span>
          <h4>{classLabel}</h4>
        </div>
        <div className="grievance-pred-badges">
          <span className="preview-chip">{predClass}</span>
          {prediction.recommended_action && (
            <span
              className={`case-status ${
                prediction.recommended_action === "escalate"
                  ? "status-needs-review"
                  : prediction.recommended_action === "inspect"
                    ? "status-in-progress"
                    : "status-resolved"
              }`}
            >
              {prediction.recommended_action}
            </span>
          )}
        </div>
      </div>

      <div className="grievance-pred-stats">
        <div>
          <small>Prediction Confidence</small>
          <strong>{confidencePct}</strong>
        </div>
        <div>
          <small>Prediction ID</small>
          <strong>{prediction.prediction_id}</strong>
        </div>
        <div>
          <small>Expected Cost</small>
          <strong>
            {prediction.expected_cost !== null && prediction.expected_cost !== undefined
              ? prediction.expected_cost.toFixed(4)
              : "Unavailable"}
          </strong>
        </div>
        <div>
          <small>Human Review</small>
          <strong>{prediction.human_review_required ? "Preserved (Required)" : "Optional"}</strong>
        </div>
      </div>

      {probs ? (
        <div className="grievance-prob-bars">
          {[
            { key: "genuine_fit", label: "Fit", val: probs.genuine_fit },
            { key: "genuine_quality", label: "Quality", val: probs.genuine_quality },
            { key: "genuine_wrong_item", label: "Wrong item", val: probs.genuine_wrong_item },
            { key: "abusive", label: "Abusive", val: probs.abusive },
          ].map((row) => (
            <div key={row.key} className="grievance-prob-row">
              <span>{row.label}</span>
              <span className="factor-track">
                <i
                  style={{
                    width: `${Math.max(2, Math.round(row.val * 100))}%`,
                    background: row.key === "abusive" ? "#c26c4a" : "#398ec4",
                  }}
                />
              </span>
              <strong>{(row.val * 100).toFixed(1)}%</strong>
            </div>
          ))}
        </div>
      ) : (
        <p className="grievance-unavailable-note">Class probability breakdown unavailable.</p>
      )}
    </div>
  );
}
