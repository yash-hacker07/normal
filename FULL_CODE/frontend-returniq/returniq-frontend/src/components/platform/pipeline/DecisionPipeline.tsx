"use client";

import { useMemo, useState } from "react";
import { buildDecisionRoutingSummary, buildPipelineStages } from "./build-pipeline-stages";
import { DecisionRoutingPanel } from "./DecisionRoutingPanel";
import { PipelineConnector } from "./PipelineConnector";
import { PipelineExecutionStatus } from "./PipelineExecutionStatus";
import { PipelineStage } from "./PipelineStage";
import { PipelineStageDetails } from "./PipelineStageDetails";
import type { PipelineExecutionInputs, PipelineStageId } from "./types";

export function DecisionPipeline({
  inputs,
  title = "Live Decision Pipeline",
  subtitle = "10-stage transparent execution flow from return ingestion to cost-sensitive routing",
  onRunLivePipeline,
  onGenerateShapForClass,
  defaultSelectedStageId = "shap_explainability",
}: {
  inputs: PipelineExecutionInputs;
  title?: string;
  subtitle?: string;
  onRunLivePipeline?: () => void;
  onGenerateShapForClass?: (targetClass: string) => void;
  defaultSelectedStageId?: PipelineStageId;
}) {
  const [selectedStageId, setSelectedStageId] = useState<PipelineStageId>(defaultSelectedStageId);

  const stages = useMemo(() => buildPipelineStages(inputs), [inputs]);
  const routing = useMemo(() => buildDecisionRoutingSummary(inputs), [inputs]);

  const selectedStage =
    stages.find((s) => s.id === selectedStageId) ?? stages[0] ?? null;

  const returnId =
    inputs.caseDetail?.case.return_id ?? inputs.pendingReturnId ?? null;
  const modelVersion =
    inputs.prediction?.model_version ?? inputs.modelInfo?.model_version ?? null;
  const canRunLive = Boolean(inputs.caseDetail?.payload) && Boolean(onRunLivePipeline);

  return (
    <section className="panel-card decision-pipeline-shell" aria-label={title}>
      <div className="section-title">
        <div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
        <span className="preview-chip">10-STAGE PIPELINE</span>
      </div>

      <PipelineExecutionStatus
        stages={stages}
        returnId={returnId}
        modelVersion={modelVersion}
        onRunLivePipeline={onRunLivePipeline}
        isRunningLive={inputs.isRunningPrediction}
        canRunLive={canRunLive}
      />

      <div className="decision-pipeline-layout">
        <div className="pipeline-flow-canvas" role="list" aria-label="Decision pipeline stages">
          {stages.map((stage, idx) => (
            <div key={stage.id} className="pipeline-flow-item" role="listitem">
              <PipelineStage
                stage={stage}
                selected={selectedStage?.id === stage.id}
                onSelect={setSelectedStageId}
              />
              {idx < stages.length - 1 && (
                <PipelineConnector
                  fromStatus={stage.status}
                  toStatus={stages[idx + 1].status}
                />
              )}
            </div>
          ))}
        </div>

        <PipelineStageDetails
          stage={selectedStage}
          onGenerateShapForClass={onGenerateShapForClass}
          isRunningShap={inputs.isRunningShap}
        />
      </div>

      <DecisionRoutingPanel routing={routing} />
    </section>
  );
}
