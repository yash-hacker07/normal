"use client";

import { getStageStatusMeta } from "./PipelineExecutionStatus";
import type { PipelineStageData } from "./types";

const SHAP_CLASSES = [
  { value: "abusive", label: "P(abusive)" },
  { value: "genuine_fit", label: "P(genuine_fit)" },
  { value: "genuine_quality", label: "P(genuine_quality)" },
  { value: "genuine_wrong_item", label: "P(genuine_wrong_item)" },
];

export function PipelineStageDetails({
  stage,
  onGenerateShapForClass,
  isRunningShap,
}: {
  stage: PipelineStageData | null;
  onGenerateShapForClass?: (targetClass: string) => void;
  isRunningShap?: boolean;
}) {
  if (!stage) {
    return (
      <aside className="pipeline-details-panel" aria-label="Stage details">
        <div className="pipeline-details-empty">
          <strong>Select a pipeline stage</strong>
          <p>Click any of the 10 stages to inspect its inputs, outputs, execution status, and timestamps.</p>
        </div>
      </aside>
    );
  }

  const meta = getStageStatusMeta(stage.status);
  const shapFeatures = stage.shapSnapshot?.topFeatures ?? [];
  const maxAbsShap = Math.max(0.05, ...shapFeatures.map((f) => Math.abs(f.shap_value)));

  return (
    <aside className="pipeline-details-panel" aria-label={`Details for ${stage.name}`}>
      <div className="pipeline-details-header">
        <div>
          <span className="pipeline-details-kicker">STAGE {stage.stepNumber} OF 10</span>
          <h3>{stage.name}</h3>
        </div>
        <span className={`pipeline-badge ${meta.className}`}>
          <i aria-hidden="true">{meta.symbol}</i>
          {meta.label}
        </span>
      </div>

      <p className="pipeline-details-desc">{stage.description}</p>

      <div className="pipeline-timestamp-row">
        <span>{stage.timestampLabel ?? "Execution timestamp"}</span>
        <strong>
          {stage.timestamp
            ? stage.timestamp
            : stage.status === "failed"
              ? "Not recorded (failed)"
              : "Unavailable"}
        </strong>
      </div>

      {stage.errorMessage && (
        <div className="pipeline-alert pipeline-alert-error" role="alert">
          <strong>Stage failure:</strong> {stage.errorMessage}
        </div>
      )}

      {stage.availabilityNote && !stage.errorMessage && (
        <div className="pipeline-alert pipeline-alert-info">
          <strong>Data availability:</strong> {stage.availabilityNote}
        </div>
      )}

      {stage.metrics.length > 0 && (
        <div className="pipeline-metrics-strip">
          {stage.metrics.map((m) => (
            <div key={m.label} className={`pipeline-metric-chip tone-${m.tone ?? "default"}`}>
              <small>{m.label}</small>
              <strong>{m.value}</strong>
            </div>
          ))}
        </div>
      )}

      <div className="pipeline-io-grid">
        <div className="pipeline-io-card">
          <h4>Stage Inputs</h4>
          <dl>
            {stage.inputs.map((item) => (
              <div key={item.label}>
                <dt>{item.label}</dt>
                <dd className={item.unavailable ? "is-unavailable" : ""}>{item.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="pipeline-io-card">
          <h4>Stage Outputs</h4>
          <dl>
            {stage.outputs.map((item) => (
              <div key={item.label}>
                <dt>{item.label}</dt>
                <dd className={item.unavailable ? "is-unavailable" : ""}>{item.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {stage.indicators && stage.indicators.length > 0 && (
        <div className="pipeline-indicators-box">
          <h4>Behavioural Risk Indicators</h4>
          <ul>
            {stage.indicators.map((ind) => (
              <li key={ind.code}>
                <span className="preview-chip">{ind.severity}</span>
                <div>
                  <strong>{ind.code}</strong>
                  <p>{ind.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {stage.id === "shap_explainability" && (
        <div className="pipeline-shap-box">
          <div className="pipeline-shap-head">
            <div>
              <h4>Live TreeSHAP Attributions</h4>
              <p>{stage.shapSnapshot?.summary || "No SHAP explanation available for this stage."}</p>
            </div>
            {onGenerateShapForClass && (
              <div className="pipeline-shap-controls">
                {SHAP_CLASSES.map((cls) => {
                  const active = (stage.shapSnapshot?.targetClass ?? "abusive") === cls.value;
                  return (
                    <button
                      key={cls.value}
                      type="button"
                      className={active ? "active" : ""}
                      disabled={isRunningShap}
                      onClick={() => onGenerateShapForClass(cls.value)}
                    >
                      {cls.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {shapFeatures.length > 0 ? (
            <div className="explainability-list">
              {shapFeatures.map((f) => {
                const pctWidth = Math.min(100, Math.round((Math.abs(f.shap_value) / maxAbsShap) * 100));
                const color =
                  f.impact_direction === "increases_risk"
                    ? "#c26c4a"
                    : f.impact_direction === "decreases_risk"
                      ? "#398ec4"
                      : "#8ba0ad";
                return (
                  <div key={`${f.feature}-${String(f.value)}`}>
                    <span title={f.description ?? `${f.feature}=${String(f.value)}`}>
                      {f.feature} ({String(f.value).slice(0, 14)})
                    </span>
                    <span className="factor-track">
                      <i style={{ width: `${pctWidth}%`, background: color }} />
                    </span>
                    <strong>
                      {f.shap_value >= 0 ? "+" : ""}
                      {f.shap_value.toFixed(3)}
                    </strong>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="pipeline-shap-empty">
              {isRunningShap ? "Computing TreeSHAP feature attributions…" : "No feature attributions returned."}
            </p>
          )}
        </div>
      )}
    </aside>
  );
}
