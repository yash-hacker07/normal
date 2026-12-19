"use client";

import { useState } from "react";
import type { ExplanationGenerateResponse, PredictionAnalyzeResponse } from "@/services/api-client";
import { BehaviouralSignalPanel } from "./BehaviouralSignalPanel";
import { GrievancePredictionCard } from "./GrievancePredictionCard";
import { PredictionConfidenceCard } from "./PredictionConfidenceCard";
import { TextTokenExplanation } from "./TextTokenExplanation";
import { TreeSHAPExplanation } from "./TreeSHAPExplanation";

type ExplanationTab = "treeshap" | "text" | "behaviour";

export function LiveExplanationPanel({
  prediction,
  explanationOverride,
  complaintText,
  onChangeTargetClass,
  isUpdatingShap,
  shapError,
}: {
  prediction: PredictionAnalyzeResponse | null;
  explanationOverride?: ExplanationGenerateResponse | null;
  complaintText: string;
  onChangeTargetClass?: (targetClass: string) => void;
  isUpdatingShap?: boolean;
  shapError?: string | null;
}) {
  const [activeTab, setActiveTab] = useState<ExplanationTab>("treeshap");

  const activeShap = explanationOverride?.explanations ?? prediction?.shap_explanations ?? null;
  const explanationMethod =
    activeShap && activeShap.explanation_status !== "unavailable"
      ? activeShap.is_mock
        ? "Mock Explainer (dev)"
        : "TreeSHAP (CatBoost)"
      : "Unavailable";

  return (
    <section className="panel-card live-explanation-panel" aria-label="Live SHAP Explainability">
      <div className="section-title">
        <div>
          <h2>Live Explanation</h2>
          <p>Inspect TreeSHAP feature attributions, multilingual text signals, and behavioural indicators for this prediction.</p>
        </div>
        <span className="preview-chip">EXPLAINABILITY</span>
      </div>

      <div className="grievance-explain-top">
        <GrievancePredictionCard prediction={prediction} />
        <PredictionConfidenceCard
          modelVersion={explanationOverride?.model_version ?? prediction?.model_version ?? null}
          explanationMethod={explanationMethod}
          confidence={prediction?.confidence ?? null}
          targetClass={activeShap?.target_class ?? prediction?.predicted_class ?? null}
          onChangeTargetClass={prediction ? onChangeTargetClass : undefined}
          isUpdatingShap={isUpdatingShap}
        />
      </div>

      <div className="grievance-exp-tabs" role="tablist" aria-label="Explanation views">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "treeshap"}
          className={activeTab === "treeshap" ? "active" : ""}
          onClick={() => setActiveTab("treeshap")}
        >
          TreeSHAP
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "text"}
          className={activeTab === "text" ? "active" : ""}
          onClick={() => setActiveTab("text")}
        >
          Text Explanation
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "behaviour"}
          className={activeTab === "behaviour" ? "active" : ""}
          onClick={() => setActiveTab("behaviour")}
        >
          Behavioural Signals
        </button>
      </div>

      <div className="grievance-exp-body" role="tabpanel">
        {activeTab === "treeshap" && (
          <TreeSHAPExplanation
            explanationStatus={activeShap?.explanation_status ?? null}
            summary={activeShap?.summary ?? null}
            baseValue={activeShap?.base_value}
            topFeatures={activeShap?.top_features ?? []}
            isMock={activeShap?.is_mock}
            isLoading={isUpdatingShap}
            error={shapError}
          />
        )}
        {activeTab === "text" && (
          <TextTokenExplanation
            complaintText={complaintText}
            nlpFindings={prediction?.nlp_findings ?? null}
          />
        )}
        {activeTab === "behaviour" && (
          <BehaviouralSignalPanel
            signals={prediction?.risk_indicators ?? []}
            hasPrediction={Boolean(prediction)}
          />
        )}
      </div>
    </section>
  );
}
