"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  apiClient,
  type AdaptiveEvidenceResponse,
  type CaseDetailResponse,
  type EscalationAutomationPublic,
  type EvidenceChainResponse,
  type N8nWorkflowPublic,
  type ScoredCase,
} from "@/services/api-client";
import { AgentInvestigationStepper } from "./AgentInvestigationStepper";
import { EscalationAuditTimeline } from "./EscalationAuditTimeline";
import { EscalationFindingsPanel } from "./EscalationFindingsPanel";
import {
  EscalationQueueTable,
  resolveEffectiveVerdict,
} from "./EscalationQueueTable";
import { EvidenceReviewPanel } from "./EvidenceReviewPanel";
import { FinalVerdictPanel } from "./FinalVerdictPanel";

export function EscalationAgentWorkspace() {
  const [cases, setCases] = useState<ScoredCase[]>([]);
  const [totalEscalated, setTotalEscalated] = useState(0);
  const [escalations, setEscalations] = useState<EscalationAutomationPublic[]>([]);
  const [workflows, setWorkflows] = useState<N8nWorkflowPublic[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [caseDetail, setCaseDetail] = useState<CaseDetailResponse | null>(null);
  const [evidenceChain, setEvidenceChain] = useState<EvidenceChainResponse | null>(null);
  const [adaptiveEvidence, setAdaptiveEvidence] = useState<AdaptiveEvidenceResponse | null>(null);
  const [loadingQueue, setLoadingQueue] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [runningReturnId, setRunningReturnId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadWorkspaceData = useCallback(() => {
    setLoadingQueue(true);
    Promise.all([
      apiClient.getWorkspaceCases({ decision: "escalate", limit: 50 }),
      apiClient.listEscalations(),
      apiClient.listN8nWorkflows().catch(() => ({ workflows: [], total: 0, organization_id: "" })),
    ])
      .then(([casesRes, escRes, wfRes]) => {
        setErrorMsg(null);
        setCases(casesRes.cases);
        setTotalEscalated(casesRes.total);
        setEscalations(escRes.results);
        setWorkflows(wfRes.workflows);
        setSelectedId((prev) => {
          if (prev && casesRes.cases.some((c) => c.return_id === prev)) return prev;
          return casesRes.cases[0]?.return_id ?? null;
        });
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : "Failed to load Stage-2 escalation queue");
      })
      .finally(() => setLoadingQueue(false));
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadWorkspaceData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadWorkspaceData]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    Promise.all([
      apiClient.getWorkspaceCaseDetail(selectedId),
      apiClient.getEvidenceChain(selectedId).catch(() => null),
    ])
      .then(([detailRes, evRes]) => {
        if (!active) return;
        setCaseDetail(detailRes);
        setEvidenceChain(evRes);
        setAdaptiveEvidence(null);
        setLoadingDetail(false);
        if (detailRes?.payload) {
          apiClient
            .recommendAdaptiveEvidence({
              return_id: selectedId,
              payload: detailRes.payload,
              create_workflow_requests: false,
            })
            .then((recRes) => {
              if (active) setAdaptiveEvidence(recRes);
            })
            .catch(() => {});
        }
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : "Failed to load case context");
          setLoadingDetail(false);
        }
      });
    return () => {
      active = false;
    };
  }, [selectedId]);

  const escalationsByReturnId = useMemo(() => {
    const map = new Map<string, EscalationAutomationPublic>();
    for (const item of escalations) {
      if (!map.has(item.return_id)) {
        map.set(item.return_id, item);
      }
    }
    return map;
  }, [escalations]);

  const selectedEscalation = selectedId
    ? escalationsByReturnId.get(selectedId) ?? null
    : null;

  const summary = useMemo(() => {
    let accepted = 0;
    let rejected = 0;
    let humanReview = 0;
    for (const esc of escalationsByReturnId.values()) {
      const { effectiveVerdict } = resolveEffectiveVerdict(esc);
      if (effectiveVerdict === "accept") accepted += 1;
      else if (effectiveVerdict === "reject") rejected += 1;
      else humanReview += 1;
    }
    return {
      totalEscalated,
      completed: escalationsByReturnId.size,
      accepted,
      rejected,
      humanReview,
    };
  }, [escalationsByReturnId, totalEscalated]);

  const runStage2ForCase = async (returnId: string) => {
    setRunningReturnId(returnId);
    setErrorMsg(null);
    try {
      const detail =
        caseDetail?.case.return_id === returnId
          ? caseDetail
          : await apiClient.getWorkspaceCaseDetail(returnId);
      const result = await apiClient.automateEscalation({
        return_id: returnId,
        payload: detail.payload,
        trigger_reason: "stage2_escalation_workspace",
      });
      setEscalations((prev) => [
        result,
        ...prev.filter((item) => item.id !== result.id),
      ]);
      const ev = await apiClient.getEvidenceChain(returnId).catch(() => null);
      if (ev) setEvidenceChain(ev);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Stage-2 Escalation Agent execution failed",
      );
    } finally {
      setRunningReturnId(null);
    }
  };

  const overallStatus = runningReturnId
    ? { label: "Running", cls: "status-running" }
    : selectedEscalation &&
        resolveEffectiveVerdict(selectedEscalation).effectiveVerdict === "human_review_required"
      ? { label: "Needs Human Review", cls: "status-human" }
      : escalations.length > 0
        ? { label: "Completed", cls: "status-completed" }
        : { label: "Idle", cls: "status-idle" };

  return (
    <div className="esc-workspace">
      <div className="esc-status-bar">
        <div className="esc-workflow-id">
          <span className={`esc-overall-badge ${overallStatus.cls}`}>
            {overallStatus.label}
          </span>
          <div>
            <strong>TrueClaim – Autonomous Stage-2 Escalation Resolution Agent</strong>
            <small>
              Orchestrated via n8n · {workflows.length} workflow(s) registered
            </small>
          </div>
        </div>
        <button
          type="button"
          className="secondary-button"
          disabled={loadingQueue}
          onClick={loadWorkspaceData}
        >
          {loadingQueue ? "Refreshing…" : "Refresh Queue"}
        </button>
      </div>

      {errorMsg && (
        <div className="pipeline-alert pipeline-alert-error" role="alert">
          <strong>Backend error:</strong> {errorMsg}
        </div>
      )}

      <div className="esc-summary-grid">
        <article className="metric-card">
          <p>Total Escalated Cases</p>
          <strong>{summary.totalEscalated.toLocaleString()}</strong>
          <span className="metric-detail">Stage-1 decision = escalate</span>
        </article>
        <article className="metric-card">
          <p>Investigations Completed</p>
          <strong>{summary.completed.toLocaleString()}</strong>
          <span className="metric-detail">Stage-2 agent verdicts logged</span>
        </article>
        <article className="metric-card esc-card-accept">
          <p>Accepted Claims</p>
          <strong>{summary.accepted.toLocaleString()}</strong>
          <span className="metric-detail">Plausible &amp; threshold met</span>
        </article>
        <article className="metric-card esc-card-reject">
          <p>Rejected Claims</p>
          <strong>{summary.rejected.toLocaleString()}</strong>
          <span className="metric-detail">Confirmed abusive &amp; threshold met</span>
        </article>
        <article className="metric-card esc-card-human">
          <p>Requiring Human Review</p>
          <strong>{summary.humanReview.toLocaleString()}</strong>
          <span className="metric-detail">Safe fallback when uncertain</span>
        </article>
      </div>

      <section className="panel-card" aria-label="Escalated Investigation Queue">
        <div className="section-title">
          <div>
            <h2>Escalated Returns Queue</h2>
            <p>Select any Stage-1 escalated return to inspect or run Stage-2 re-verification.</p>
          </div>
          <span className="preview-chip">{cases.length} LOADED</span>
        </div>
        <EscalationQueueTable
          cases={cases}
          escalationsByReturnId={escalationsByReturnId}
          selectedId={selectedId}
          runningReturnId={runningReturnId}
          loading={loadingQueue}
          onSelect={(id) => {
            setSelectedId(id);
            setLoadingDetail(true);
          }}
          onRunAgent={runStage2ForCase}
        />
      </section>

      {selectedId && (
        <>
          <FinalVerdictPanel
            escalation={selectedEscalation}
            isRunning={runningReturnId === selectedId}
            onRunAgent={() => runStage2ForCase(selectedId)}
            selectedReturnId={selectedId}
          />

          <div className="esc-detail-grid">
            <AgentInvestigationStepper
              caseDetail={caseDetail}
              escalation={selectedEscalation}
              evidenceChain={evidenceChain}
              adaptiveEvidence={adaptiveEvidence}
              isRunning={runningReturnId === selectedId}
              error={errorMsg}
            />
            <EscalationAuditTimeline
              caseDetail={caseDetail}
              escalation={selectedEscalation}
              evidenceChain={evidenceChain}
            />
          </div>

          <EscalationFindingsPanel
            escalation={selectedEscalation}
            caseDetail={caseDetail}
          />

          <EvidenceReviewPanel
            evidenceChain={evidenceChain}
            adaptiveEvidence={adaptiveEvidence}
            loading={loadingDetail}
          />
        </>
      )}
    </div>
  );
}
