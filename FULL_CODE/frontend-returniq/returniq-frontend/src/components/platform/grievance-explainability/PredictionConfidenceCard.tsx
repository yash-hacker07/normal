"use client";

const TARGET_CLASSES = [
  { value: "abusive", label: "abusive" },
  { value: "genuine_fit", label: "genuine_fit" },
  { value: "genuine_quality", label: "genuine_quality" },
  { value: "genuine_wrong_item", label: "genuine_wrong_item" },
];

export function PredictionConfidenceCard({
  modelVersion,
  explanationMethod,
  confidence,
  targetClass,
  onChangeTargetClass,
  isUpdatingShap,
}: {
  modelVersion: string | null;
  explanationMethod: string;
  confidence: number | null;
  targetClass: string | null;
  onChangeTargetClass?: (nextClass: string) => void;
  isUpdatingShap?: boolean;
}) {
  return (
    <div className="grievance-meta-card">
      <span className="pipeline-details-kicker">MODEL &amp; EXPLANATION METADATA</span>
      <div className="grievance-meta-grid">
        <div>
          <small>Model Version</small>
          <strong>{modelVersion || "Unavailable"}</strong>
        </div>
        <div>
          <small>Explanation Method</small>
          <strong>{explanationMethod}</strong>
        </div>
        <div>
          <small>Prediction Confidence</small>
          <strong>
            {confidence !== null && confidence !== undefined
              ? `${(confidence * 100).toFixed(2)}%`
              : "Unavailable"}
          </strong>
        </div>
        <div>
          <small>Explained Target Class</small>
          <strong>{targetClass || "Unavailable"}</strong>
        </div>
      </div>

      {onChangeTargetClass && (
        <div className="grievance-class-switch">
          <small>Inspect SHAP for class:</small>
          <div className="pipeline-shap-controls">
            {TARGET_CLASSES.map((cls) => (
              <button
                key={cls.value}
                type="button"
                className={targetClass === cls.value ? "active" : ""}
                disabled={isUpdatingShap}
                onClick={() => onChangeTargetClass(cls.value)}
              >
                {cls.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
