"use client";

import type { ShapFeature } from "@/services/api-client";

export function TreeSHAPExplanation({
  explanationStatus,
  summary,
  baseValue,
  topFeatures,
  isMock,
  isLoading,
  error,
}: {
  explanationStatus: string | null;
  summary: string | null;
  baseValue?: number | null;
  topFeatures: ShapFeature[];
  isMock?: boolean;
  isLoading?: boolean;
  error?: string | null;
}) {
  if (isLoading) {
    return (
      <div className="grievance-exp-empty">
        <strong>Computing TreeSHAP attributions…</strong>
        <p>Evaluating feature contributions against the trained CatBoost ensemble.</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="pipeline-alert pipeline-alert-error" role="alert">
        <strong>TreeSHAP unavailable:</strong> {error}
      </div>
    );
  }

  const isUnavailable =
    !explanationStatus ||
    explanationStatus === "unavailable" ||
    explanationStatus === "not_computed" ||
    topFeatures.length === 0;

  if (isUnavailable) {
    return (
      <div className="grievance-exp-empty">
        <strong>TreeSHAP explanation unavailable</strong>
        <p>
          {summary ||
            "No TreeSHAP feature attributions were returned for this prediction. ReturnIQ does not fabricate SHAP values."}
        </p>
      </div>
    );
  }

  const positive = topFeatures.filter((f) => f.impact_direction === "increases_risk" || f.shap_value > 0);
  const negative = topFeatures.filter((f) => f.impact_direction === "decreases_risk" || f.shap_value < 0);
  const maxAbs = Math.max(0.05, ...topFeatures.map((f) => Math.abs(f.shap_value)));

  return (
    <div className="grievance-shap-wrap">
      <div className="grievance-shap-meta">
        <p>{summary}</p>
        <div className="grievance-shap-pills">
          <span className="preview-chip">Status: {explanationStatus}</span>
          {baseValue !== null && baseValue !== undefined && (
            <span className="preview-chip">Base: {baseValue.toFixed(4)}</span>
          )}
          {isMock && <span className="preview-chip">MOCK MODE</span>}
        </div>
      </div>

      <div className="grievance-shap-columns">
        <div className="grievance-shap-col">
          <h5>Increases Risk / Target Score (+)</h5>
          {positive.length === 0 ? (
            <p className="grievance-unavailable-note">No positive contributors in top features.</p>
          ) : (
            <div className="explainability-list">
              {positive.map((f) => {
                const widthPct = Math.min(100, Math.round((Math.abs(f.shap_value) / maxAbs) * 100));
                return (
                  <div key={`pos-${f.feature}`}>
                    <span title={f.description ?? `${f.feature}=${String(f.value)}`}>
                      {f.feature} ({String(f.value).slice(0, 14)})
                    </span>
                    <span className="factor-track">
                      <i style={{ width: `${widthPct}%`, background: "#c26c4a" }} />
                    </span>
                    <strong>+{Math.abs(f.shap_value).toFixed(3)}</strong>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="grievance-shap-col">
          <h5>Decreases Risk / Target Score (−)</h5>
          {negative.length === 0 ? (
            <p className="grievance-unavailable-note">No negative contributors in top features.</p>
          ) : (
            <div className="explainability-list">
              {negative.map((f) => {
                const widthPct = Math.min(100, Math.round((Math.abs(f.shap_value) / maxAbs) * 100));
                return (
                  <div key={`neg-${f.feature}`}>
                    <span title={f.description ?? `${f.feature}=${String(f.value)}`}>
                      {f.feature} ({String(f.value).slice(0, 14)})
                    </span>
                    <span className="factor-track">
                      <i style={{ width: `${widthPct}%`, background: "#398ec4" }} />
                    </span>
                    <strong>{f.shap_value.toFixed(3)}</strong>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
