"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import Globe, { globeRegions, type CityPin } from "@/components/globe";
import ChartCard from "@/components/platform/chart-card";
import { AutoInvestigationControl } from "@/components/platform/auto-investigation/AutoInvestigationControl";
import { AutoInvestigationProgress } from "@/components/platform/auto-investigation/AutoInvestigationProgress";
import { AutoInvestigationResults } from "@/components/platform/auto-investigation/AutoInvestigationResults";
import { CurrentProcessingCase } from "@/components/platform/auto-investigation/CurrentProcessingCase";
import { InvestigationHistory } from "@/components/platform/auto-investigation/InvestigationHistory";
import { ProcessingStageTracker } from "@/components/platform/auto-investigation/ProcessingStageTracker";
import {
  classifyInvestigationSource,
  type AutoInvestigationQueueScope,
  type AutoInvestigationResultEntry,
  type AutoInvestigationRunState,
  type CurrentCaseContext,
  type InvestigationSourceFilter,
  type ProcessingStageItem,
} from "@/components/platform/auto-investigation/types";
import { DecisionPipeline } from "@/components/platform/pipeline/DecisionPipeline";
import { EscalationAgentWorkspace } from "@/components/platform/escalation-agent/EscalationAgentWorkspace";
import { LiveExplanationPanel } from "@/components/platform/grievance-explainability/LiveExplanationPanel";
import SignOutButton from "@/components/auth/sign-out-button";
import { workspaces } from "@/data/preview-data";
import {
  apiClient,
  getWorkspaceSettings,
  saveWorkspaceSettings,
  type CaseDetailResponse,
  type DecisionEvaluateResponse,
  type ExplanationGenerateResponse,
  type HealthStatus,
  type InvestigationPublic,
  type ModelInfo,
  type PredictionAnalyzeResponse,
  type ScoredCase,
  type WorkspaceOverview,
} from "@/services/api-client";
import type { WorkspaceKey } from "@/types/platform";

function PageHeader({ page, badge = "LIVE API" }: { page: WorkspaceKey; badge?: string }) {
  const definition = workspaces[page];
  return (
    <>
      <nav className="workspace-breadcrumbs" aria-label="Breadcrumb">
        <Link href="/overview">Workspace</Link><span>/</span><span>{definition.title}</span>
      </nav>
      <header className="workspace-heading">
        <div>
          <div className="workspace-title-row"><h1>{definition.title}</h1><span className="preview-chip">{badge}</span></div>
          <p>{definition.description}</p>
        </div>
        {page === "overview" && <Link className="secondary-button" href="/investigation-studio">Open investigation studio <span aria-hidden="true">→</span></Link>}
      </header>
    </>
  );
}

function EmptyState({ title, description, compact = false }: { title: string; description: string; compact?: boolean }) {
  return (
    <div className={`empty-state${compact ? " compact" : ""}`}>
      <span className="empty-state-icon" aria-hidden="true">⌁</span>
      <strong>{title}</strong>
      <p>{description}</p>
    </div>
  );
}

function LiveNotice({ children }: { children: string }) {
  return <div className="preview-notice"><span>i</span>{children}</div>;
}

function SectionTitle({ title, detail, action }: { title: string; detail?: string; action?: React.ReactNode }) {
  return <div className="section-title"><div><h2>{title}</h2>{detail && <p>{detail}</p>}</div>{action}</div>;
}

function formatDecisionLabel(decision: string) {
  if (decision === "auto_approve") return "Auto-approve";
  if (decision === "inspect") return "Inspect";
  if (decision === "escalate") return "Escalate";
  return decision;
}

function decisionStatusClass(decision: string) {
  if (decision === "escalate") return "status-needs-review";
  if (decision === "inspect") return "status-in-progress";
  return "status-resolved";
}

function Overview() {
  const [data, setData] = useState<WorkspaceOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiClient
      .getWorkspaceOverview()
      .then((res) => { if (active) setData(res); })
      .catch((err) => { if (active) setError(err instanceof Error ? err.message : "Failed to load overview"); });
    return () => { active = false; };
  }, []);

  if (error) {
    return <LiveNotice>{`Could not load live overview from backend (${error}). Ensure FastAPI is running on port 8000.`}</LiveNotice>;
  }
  if (!data) {
    return <LiveNotice>Loading live R2 return intelligence and trained model metrics from ReturnIQ backend…</LiveNotice>;
  }

  const vm = data.validation_metrics;
  const metrics = [
    { label: "Total dataset returns", value: data.total_dataset_returns.toLocaleString(), detail: `${data.total_train_returns.toLocaleString()} train · ${data.total_test_scored.toLocaleString()} test scored`, icon: "RQ" },
    { label: "Flagged for review", value: data.pending_review_count.toLocaleString(), detail: `${data.inspect_count.toLocaleString()} inspect · ${data.escalated_count.toLocaleString()} escalate`, icon: "HR" },
    { label: "Validation savings", value: vm.savings !== null ? `${(vm.savings * 100).toFixed(1)}%` : "—", detail: vm.estimated_primary_score_with_size_chart !== null ? `Est. primary score ${vm.estimated_primary_score_with_size_chart.toFixed(3)}` : "Temporal validation", icon: "SV" },
    { label: "Model readiness", value: data.is_trained ? "Trained" : data.model_status, detail: `${data.model_version} · AP ${vm.average_precision?.toFixed(3) ?? "—"}`, icon: "ML" },
  ];

  return (
    <>
      <LiveNotice>{`Live R2 predictions loaded (${data.total_test_scored.toLocaleString()} test returns scored by ${data.model_version}; ECE ${vm.ece_10_bins?.toFixed(4) ?? "—"}, Brier ${vm.brier?.toFixed(4) ?? "—"}).`}</LiveNotice>
      <div className="metric-grid">
        {metrics.map((metric, index) => (
          <article className="metric-card" key={metric.label}>
            <div className="metric-top"><span className={`metric-icon metric-tone-${index}`}>{metric.icon}</span><span className="metric-dots">•••</span></div>
            <p>{metric.label}</p><strong>{metric.value}</strong><span className="metric-detail">{metric.detail}</span>
          </article>
        ))}
      </div>
      <div className="workspace-grid two-columns">
        <ChartCard title="Monthly return volume" description="Observed R2 train + test requests (Oct 2025 – Sep 2026)" points={data.monthly_returns} kind="line" unit="requests" xLabel="Month" yLabel="Returns" legend="Monthly return requests" badge="LIVE R2 DATA" />
        <ChartCard title="Decision distribution" description="Cost-minimizing decisions across 16,932 test returns" points={data.decision_distribution} kind="donut" unit="cases" badge="TRAINED MODEL" />
      </div>
      <div className="workspace-grid two-columns">
        <ChartCard title="Abuse confidence bands" description="Calibrated P(abusive) distribution across test returns" points={data.confidence_distribution} kind="bars" unit="cases" xLabel="P(abusive) band" yLabel="Returns" badge="CALIBRATED" />
        <ChartCard title="Predicted grievance classes" description="4-class CatBoost + multilingual TF-IDF classification mix" points={data.complaint_distribution} kind="bars" unit="cases" xLabel="Return class" yLabel="Returns" badge="4-CLASS ML" />
      </div>
      <div className="workspace-grid two-columns">
        <section className="panel-card">
          <SectionTitle title="Investigation Command Center" detail="Live queue & model verification status" action={<Link className="subtle-link" href="/investigation-studio">Open studio →</Link>} />
          <div className="command-summary">
            <div><span className="summary-icon">!</span><div><strong>High-risk escalations</strong><small>P(abusive) ≥ 0.9694 (human review required)</small></div><b>{data.escalated_count.toLocaleString()}</b></div>
            <div><span className="summary-icon purple">◷</span><div><strong>Warehouse inspections</strong><small>P(abusive) between 0.4167 and 0.9694</small></div><b>{data.inspect_count.toLocaleString()}</b></div>
            <div><span className="summary-icon cyan">✓</span><div><strong>Auto-approved genuine returns</strong><small>Low abuse risk (P(abusive) &lt; 0.4167)</small></div><b>{data.auto_approve_count.toLocaleString()}</b></div>
          </div>
          <LiveNotice>{`Live API predictions: ${data.live_predictions_count} · Active investigations: ${data.active_investigations_count}`}</LiveNotice>
        </section>
        <section className="panel-card table-panel">
          <SectionTitle title="Highest-risk flagged cases" detail="Top test cases ordered by calibrated P(abusive)" action={<Link className="subtle-link" href="/investigation-studio">Inspect all →</Link>} />
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Return ID</th><th>Category</th><th>Decision</th><th>P(abusive)</th></tr></thead>
              <tbody>{data.recent_cases.map((row) => (
                <tr key={row.return_id}>
                  <td><strong>{row.return_id}</strong><small>{row.fulfilment_centre} · ₹{Math.round(row.item_price_inr).toLocaleString()}</small></td>
                  <td>{row.sub_category}<small>{row.predicted_class}</small></td>
                  <td><span className={`case-status ${decisionStatusClass(row.decision)}`}>{formatDecisionLabel(row.decision)}</span></td>
                  <td>{(row.confidence * 100).toFixed(1)}%</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}

function GlobalIntelligence() {
  const [selectedCity, setSelectedCity] = useState<string>("Delhi NCR");
  const [overview, setOverview] = useState<WorkspaceOverview | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([apiClient.getWorkspaceOverview(), apiClient.getHealth()])
      .then(([ov, hl]) => {
        if (active) {
          setOverview(ov);
          setHealth(hl);
          const firstEscalated = (ov.fulfilment_centres ?? []).find((fc) => fc.escalate_count > 0);
          if (firstEscalated) {
            setSelectedCity(firstEscalated.city);
          }
        }
      })
      .catch(() => { });
    return () => { active = false; };
  }, []);

  const escalatedCentres = (overview?.fulfilment_centres ?? []).filter((fc) => fc.escalate_count > 0);
  const cityPins: CityPin[] = escalatedCentres.map((fc) => ({
    id: fc.fulfilment_centre,
    name: fc.city,
    value: fc.city,
    region: fc.region,
    lat: fc.lat,
    lng: fc.lng,
    escalateCount: fc.escalate_count,
    label: `${fc.city} (${fc.fulfilment_centre}) · ${fc.escalate_count} escalated returns`,
  }));

  const activeFc = escalatedCentres.find((fc) => fc.city === selectedCity) ?? escalatedCentres[0] ?? null;
  const cityEscalatedCases = (overview?.escalated_cases ?? []).filter(
    (item) => !activeFc || item.city === activeFc.city,
  );

  const fcBars = escalatedCentres.map((fc) => ({
    label: `${fc.city} (${fc.fulfilment_centre})`,
    value: fc.escalate_count,
  }));
  const fcFlagBars = (overview?.fulfilment_centres ?? []).map((fc) => ({
    label: `${fc.city} (${fc.fulfilment_centre})`,
    value: Math.round(fc.flag_rate * 1000) / 10,
  }));

  return (
    <>
      <LiveNotice>Map is zoomed into cities with escalated returns only (`decision = escalate`). Click any escalated city or return address row to focus the map.</LiveNotice>
      <section className="global-globe-panel">
        <div className="global-globe-head">
          <div><span className="eyebrow"><span className="eyebrow-dot" /> ESCALATED RETURN CITY LOCATOR</span><h2>Zoomed return address map (escalated only).</h2><p>Automatically focuses on the selected Indian fulfilment city for escalated returns. Drag to inspect or click a city/return address below.</p></div>
          <span className="globe-state"><i /> {health?.status === "ok" ? "Live backend connected" : "Connecting…"}</span>
        </div>
        <div className="global-globe-layout">
          <div className="global-globe-stage">
            <Globe
              cityPins={cityPins}
              selectedCity={activeFc?.city ?? selectedCity}
              onCitySelect={setSelectedCity}
              zoomAltitude={0.42}
              autoRotate={false}
            />
          </div>
          <div className="globe-intelligence-cards">
            <article className="intelligence-card"><span className="intelligence-icon">◎</span><div><small>ZOOMED RETURN CITY</small><strong>{activeFc ? `${activeFc.city}, ${activeFc.region}` : "No escalated cities yet"}</strong><p>{activeFc ? `${activeFc.fulfilment_centre} · ${activeFc.lat.toFixed(2)}°N, ${activeFc.lng.toFixed(2)}°E` : "Waiting for escalated return records"}</p></div></article>
            <article className="intelligence-card"><span className="intelligence-icon violet">⌖</span><div><small>ESCALATED RETURNS IN CITY</small><strong>{activeFc ? `${activeFc.escalate_count.toLocaleString()} escalated` : "0 escalated"}</strong><p>{activeFc ? `Avg abuse confidence ${(activeFc.avg_abuse_confidence * 100).toFixed(1)}% · ${activeFc.inspect_count.toLocaleString()} inspect` : "Only escalated returns are pinned on map"}</p></div></article>
            <article className="intelligence-card"><span className="intelligence-icon">↗</span><div><small>TOTAL ESCALATED VOLUME</small><strong>{overview ? `${overview.escalated_count.toLocaleString()} escalated returns` : "Loading…"}</strong><p>{overview ? `Across ${escalatedCentres.length} Indian fulfilment cities` : "Awaiting overview"}</p></div></article>
            <article className="intelligence-card"><span className="intelligence-icon">▦</span><div><small>MODEL AVAILABILITY</small><strong>{health ? `${health.model_status} (${health.runtime_mode})` : "Checking…"}</strong><p>{overview ? `Model version ${overview.model_version}` : "Checking model artifact"}</p></div></article>
            <section className="region-picker-card" aria-label="Select escalated city">
              <small>ESCALATED RETURN CITIES (ZOOM TO ADDRESS)</small>
              <div>
                {escalatedCentres.length > 0 ? (
                  escalatedCentres.map((fc) => (
                    <button
                      type="button"
                      className={(activeFc?.city ?? selectedCity) === fc.city ? "active" : ""}
                      key={fc.fulfilment_centre}
                      aria-pressed={(activeFc?.city ?? selectedCity) === fc.city}
                      onClick={() => setSelectedCity(fc.city)}
                    >
                      {fc.city} ({fc.escalate_count})
                    </button>
                  ))
                ) : (
                  globeRegions.map((item) => (
                    <button type="button" className={selectedCity === item.value ? "active" : ""} key={item.name} onClick={() => setSelectedCity(item.value)}>{item.name}</button>
                  ))
                )}
              </div>
              <span>Click any city pill or pin to zoom directly to its location on the map.</span>
            </section>
          </div>
        </div>
      </section>
      <section className="panel-card">
        <SectionTitle
          title={`Escalated return addresses${activeFc ? ` in ${activeFc.city}` : ""}`}
          detail="Showing only escalated returns (`decision = escalate`) mapped by fulfilment city"
          action={<Link className="subtle-link" href="/investigation-studio">Inspect in studio →</Link>}
        />
        {cityEscalatedCases.length > 0 ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Return ID</th><th>Return address / City</th><th>Category</th><th>Confidence</th><th>Reason</th></tr></thead>
              <tbody>
                {cityEscalatedCases.slice(0, 12).map((item) => (
                  <tr key={item.return_id}>
                    <td>
                      <button type="button" className="case-id-button" onClick={() => setSelectedCity(item.city)}>
                        {item.return_id}
                      </button>
                    </td>
                    <td><strong>{item.return_address}</strong><br /><small>{item.lat.toFixed(2)}°N, {item.lng.toFixed(2)}°E</small></td>
                    <td>{item.category} · {item.sub_category}</td>
                    <td><span className="status-pill status-needs-review">{(item.confidence * 100).toFixed(1)}%</span></td>
                    <td><small>{item.customer_reason}</small></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState compact title="No escalated returns for this city" description="Train the R2 model or score returns to view escalated city locations." />
        )}
      </section>
      <div className="workspace-grid two-columns">
        <ChartCard title="Escalated returns by city" description="Only escalated (`decision = escalate`) returns per city" points={fcBars} kind="bars" unit="escalated" xLabel="City (FC)" yLabel="Escalated" badge="ESCALATE ONLY" />
        <ChartCard title="Flag rate by city" description="Share routed to inspect or escalate" points={fcFlagBars} kind="bars" unit="%" xLabel="City (FC)" yLabel="Flag rate" badge="LIVE FC RATE" />
      </div>
    </>
  );
}

function buildDefaultStages(): ProcessingStageItem[] {
  return [
    {
      id: "fetch_payload",
      label: "Fetch Case & Telemetry",
      detail: "Load return payload and live SHAP features",
      status: "pending",
    },
    {
      id: "run_agent",
      label: "Execute Investigation Agent",
      detail: "Run ReturnInvestigationAgent with counterfactual & evidence tools",
      status: "pending",
    },
    {
      id: "compile_report",
      label: "Compile Structured Report",
      detail: "Extract supporting/mitigating signals and human-review status",
      status: "pending",
    },
    {
      id: "persist_history",
      label: "Record & Refresh Queue",
      detail: "Append result to session table and organization history",
      status: "pending",
    },
  ];
}

function InvestigationStudio() {
  const [search, setSearch] = useState("");
  const [decisionFilter, setDecisionFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [analysisFilter, setAnalysisFilter] = useState<InvestigationSourceFilter>("all");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [cases, setCases] = useState<ScoredCase[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CaseDetailResponse | null>(null);
  const [modelInfo, setModelInfo] = useState<ModelInfo | null>(null);
  const [livePrediction, setLivePrediction] = useState<PredictionAnalyzeResponse | null>(null);
  const [decisionEval, setDecisionEval] = useState<DecisionEvaluateResponse | null>(null);
  const [liveExplanation, setLiveExplanation] = useState<ExplanationGenerateResponse | null>(null);
  const [caseError, setCaseError] = useState<string | null>(null);
  const [predictionError, setPredictionError] = useState<string | null>(null);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [shapError, setShapError] = useState<string | null>(null);
  const [runningLivePipeline, setRunningLivePipeline] = useState(false);
  const [runningDecision, setRunningDecision] = useState(false);
  const [runningShap, setRunningShap] = useState(false);
  const [actionResult, setActionResult] = useState<string | null>(null);
  const [investigationData, setInvestigationData] = useState<Record<string, unknown> | null>(null);
  const [counterfactualData, setCounterfactualData] = useState<Record<string, unknown> | null>(null);
  const [dossierData, setDossierData] = useState<Record<string, unknown> | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Auto Investigation Mode state
  const [autoOpen, setAutoOpen] = useState(true);
  const [runState, setRunState] = useState<AutoInvestigationRunState>("idle");
  const [queueScope, setQueueScope] = useState<AutoInvestigationQueueScope>("flagged");
  const [batchLimit, setBatchLimit] = useState<number>(5);
  const [processedCount, setProcessedCount] = useState(0);
  const [totalBatchCount, setTotalBatchCount] = useState(0);
  const [autoStatusMsg, setAutoStatusMsg] = useState<string | null>(null);
  const [currentCase, setCurrentCase] = useState<CurrentCaseContext | null>(null);
  const [stages, setStages] = useState<ProcessingStageItem[]>(buildDefaultStages);
  const [autoResults, setAutoResults] = useState<AutoInvestigationResultEntry[]>([]);
  const [orgInvestigations, setOrgInvestigations] = useState<InvestigationPublic[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const pauseRef = useRef(false);
  const stopRef = useRef(false);

  const refreshInvestigationHistory = useCallback(() => {
    setHistoryLoading(true);
    apiClient
      .listInvestigations()
      .then((res) => setOrgInvestigations(res.investigations))
      .catch(() => { })
      .finally(() => setHistoryLoading(false));
  }, []);

  const selectCase = (id: string) => {
    setSelectedId(id);
    setLivePrediction(null);
    setDecisionEval(null);
    setLiveExplanation(null);
    setCaseError(null);
    setPredictionError(null);
    setDecisionError(null);
    setShapError(null);
    setInvestigationData(null);
    setCounterfactualData(null);
    setDossierData(null);
    setActionResult(null);
  };

  useEffect(() => {
    apiClient.getModelInfo().then(setModelInfo).catch(() => { });
    apiClient
      .listInvestigations()
      .then((res) => setOrgInvestigations(res.investigations))
      .catch(() => { });
  }, []);

  useEffect(() => {
    let active = true;
    apiClient
      .getWorkspaceCases({ search, decision: decisionFilter, category: categoryFilter, limit: 25 })
      .then((res) => {
        if (!active) return;
        setCases(res.cases);
        setCategories(res.categories);
        setTotal(res.total);
        if (res.cases.length && (!selectedId || !res.cases.some((c) => c.return_id === selectedId))) {
          setSelectedId(res.cases[0].return_id);
        }
      })
      .catch(() => { });
    return () => { active = false; };
  }, [search, decisionFilter, categoryFilter, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    apiClient
      .getWorkspaceCaseDetail(selectedId)
      .then((res) => {
        if (!active) return;
        setCaseError(null);
        setDecisionError(null);
        setDetail(res);
        const probs = res.live_probabilities;
        if (
          probs &&
          typeof probs.abusive === "number" &&
          typeof probs.genuine_quality === "number" &&
          typeof probs.genuine_fit === "number" &&
          typeof probs.genuine_wrong_item === "number"
        ) {
          setRunningDecision(true);
          apiClient
            .evaluateDecision({
              class_probabilities: {
                abusive: probs.abusive,
                genuine_quality: probs.genuine_quality,
                genuine_fit: probs.genuine_fit,
                genuine_wrong_item: probs.genuine_wrong_item,
              },
              confidence: res.case.confidence,
            })
            .then((evalRes) => {
              if (active) setDecisionEval(evalRes);
            })
            .catch((err) => {
              if (active) {
                setDecisionError(
                  err instanceof Error ? err.message : "Failed to evaluate cost matrix",
                );
              }
            })
            .finally(() => {
              if (active) setRunningDecision(false);
            });
        }
      })
      .catch((err) => {
        if (active) {
          setCaseError(err instanceof Error ? err.message : "Failed to load case detail");
        }
      });
    return () => { active = false; };
  }, [selectedId]);

  const loadingDetail = Boolean(selectedId && detail?.case.return_id !== selectedId);

  const runLivePipeline = async () => {
    if (!detail?.payload) return;
    setRunningLivePipeline(true);
    setPredictionError(null);
    setDecisionError(null);
    try {
      const pred = await apiClient.analyzePrediction(detail.payload);
      setLivePrediction(pred);
      if (pred.class_probabilities) {
        setRunningDecision(true);
        try {
          const evalRes = await apiClient.evaluateDecision({
            class_probabilities: pred.class_probabilities,
            prediction_status: pred.prediction_status,
            confidence: pred.confidence,
          });
          setDecisionEval(evalRes);
        } catch (err) {
          setDecisionError(
            err instanceof Error ? err.message : "Decision evaluation failed",
          );
        } finally {
          setRunningDecision(false);
        }
      }
    } catch (err) {
      setPredictionError(
        err instanceof Error ? err.message : "Live pipeline execution failed",
      );
    } finally {
      setRunningLivePipeline(false);
    }
  };

  const generateShapForClass = async (targetClass: string) => {
    if (!detail?.payload) return;
    setRunningShap(true);
    setShapError(null);
    try {
      const res = await apiClient.generateExplanation({
        prediction_id: livePrediction?.prediction_id,
        payload: livePrediction?.prediction_id ? undefined : detail.payload,
        target_class: targetClass,
        top_k: 8,
      });
      setLiveExplanation(res);
    } catch (err) {
      setShapError(err instanceof Error ? err.message : "SHAP generation failed");
    } finally {
      setRunningShap(false);
    }
  };

  const runInvestigation = async () => {
    if (!detail) return;
    setBusyAction("investigate");
    setActionResult(null);
    try {
      const res = await apiClient.createInvestigation({
        return_id: detail.case.return_id,
        payload: detail.payload,
        trigger_reason: `studio_review_${detail.case.decision}`,
        include_counterfactual_probe: true,
      });
      setInvestigationData(res);
      setActionResult(`Investigation ${String(res.id)} completed (${String(res.agent_execution_mode)}).`);
      refreshInvestigationHistory();
    } catch (err) {
      setActionResult(err instanceof Error ? err.message : "Investigation failed");
    } finally {
      setBusyAction(null);
    }
  };

  const eligibleCases = cases.filter((c) => {
    if (queueScope === "escalate") return c.decision === "escalate";
    if (queueScope === "flagged") return c.decision === "escalate" || c.decision === "inspect";
    return true;
  });

  const updateStage = (
    idx: number,
    status: ProcessingStageItem["status"],
    detailText?: string,
  ) => {
    setStages((prev) =>
      prev.map((item, i) =>
        i === idx
          ? { ...item, status, detail: detailText ?? item.detail }
          : item,
      ),
    );
  };

  const waitWhilePaused = async () => {
    while (pauseRef.current && !stopRef.current) {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  };

  const startAutoInvestigation = async () => {
    const queue = eligibleCases.slice(0, batchLimit);
    if (queue.length === 0) {
      setAutoStatusMsg("No eligible cases match the selected queue scope.");
      return;
    }

    pauseRef.current = false;
    stopRef.current = false;
    setRunState("running");
    setProcessedCount(0);
    setTotalBatchCount(queue.length);
    setAutoResults([]);
    setAutoStatusMsg(`Running sequential auto-investigation over ${queue.length} queued case(s)…`);

    let hadFatalFailure = false;

    for (let i = 0; i < queue.length; i += 1) {
      if (stopRef.current) break;
      await waitWhilePaused();
      if (stopRef.current) break;

      const item = queue[i];
      setStages(buildDefaultStages());
      setCurrentCase({
        caseItem: item,
        investigationStatus: "in_progress",
        currentStageLabel: "1. Fetch Case & Telemetry",
        stageProgressPct: 15,
        processingInfo: `Loading payload for ${item.return_id} (${item.category} · ${item.fulfilment_centre})…`,
      });

      try {
        updateStage(0, "running", `Fetching payload for ${item.return_id}`);
        const caseDetailRes = await apiClient.getWorkspaceCaseDetail(item.return_id);
        updateStage(0, "completed", `Payload & SHAP loaded for ${item.return_id}`);

        if (stopRef.current) break;
        await waitWhilePaused();
        if (stopRef.current) break;

        updateStage(1, "running", "Invoking ReturnInvestigationAgent (tool-calling + counterfactual probe)");
        setCurrentCase({
          caseItem: item,
          investigationStatus: "agent_running",
          currentStageLabel: "2. Execute Investigation Agent",
          stageProgressPct: 50,
          processingInfo: `Running ReturnInvestigationAgent on ${item.return_id} (Stage-1: ${item.decision}, P(abusive)=${(item.confidence * 100).toFixed(1)}%)…`,
        });

        const inv = await apiClient.createInvestigation({
          return_id: item.return_id,
          payload: caseDetailRes.payload,
          trigger_reason: `auto_investigation_queue_${item.decision}`,
          include_counterfactual_probe: true,
        });
        updateStage(1, "completed", `Agent completed (${inv.agent_execution_mode})`);

        updateStage(2, "running", "Compiling structured report & tool trace");
        setCurrentCase({
          caseItem: item,
          investigationStatus: inv.status,
          currentStageLabel: "3. Compile Structured Report",
          stageProgressPct: 80,
          processingInfo: `Report ${inv.latest_report?.id ?? "compiled"} · ${inv.tool_trace.length} tool call(s) executed.`,
        });
        updateStage(2, "completed", `${inv.tool_trace.length} tool steps recorded`);

        updateStage(3, "running", "Recording result & refreshing history");
        const entry: AutoInvestigationResultEntry = {
          returnId: item.return_id,
          investigationId: inv.id,
          status: inv.status,
          outcome: inv.latest_report?.escalation_recommended
            ? "Escalation recommended"
            : "Standard review",
          escalationRecommended: inv.latest_report?.escalation_recommended ?? null,
          humanReviewRequired: inv.human_review_required,
          executionMode: inv.agent_execution_mode,
          modelUsed: inv.llm_model,
          summary:
            inv.latest_report?.executive_summary ||
            "Investigation completed with human review preserved.",
          toolSteps: inv.tool_trace.length,
          source: "auto",
          timestamp: inv.completed_at ?? inv.updated_at,
          raw: inv,
        };
        setAutoResults((prev) => [entry, ...prev]);
        updateStage(3, "completed", "Saved to session results & history");
        setCurrentCase({
          caseItem: item,
          investigationStatus: inv.status,
          currentStageLabel: "Completed",
          stageProgressPct: 100,
          processingInfo: entry.summary,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Auto-investigation failed";
        updateStage(1, "failed", msg);
        setAutoResults((prev) => [
          {
            returnId: item.return_id,
            investigationId: null,
            status: "failed",
            outcome: "Failed",
            escalationRecommended: null,
            humanReviewRequired: true,
            executionMode: null,
            modelUsed: null,
            summary: msg,
            toolSteps: 0,
            source: "auto",
            timestamp: new Date().toISOString(),
            error: msg,
          },
          ...prev,
        ]);
        if (i === 0 && queue.length === 1) {
          hadFatalFailure = true;
        }
      } finally {
        setProcessedCount(i + 1);
      }
    }

    refreshInvestigationHistory();
    setCurrentCase(null);
    if (stopRef.current) {
      setRunState("completed");
      setAutoStatusMsg("Auto investigation stopped by reviewer.");
    } else if (hadFatalFailure) {
      setRunState("failed");
      setAutoStatusMsg("Auto investigation failed on the queued case.");
    } else {
      setRunState("completed");
      setAutoStatusMsg(`Completed auto-investigation batch (${queue.length} case(s) processed).`);
    }
  };

  const pauseAutoInvestigation = () => {
    pauseRef.current = true;
    setRunState("paused");
    setAutoStatusMsg("Paused after current step completes. Click Resume to continue.");
  };

  const resumeAutoInvestigation = () => {
    pauseRef.current = false;
    setRunState("running");
    setAutoStatusMsg("Resuming auto-investigation queue…");
  };

  const stopAutoInvestigation = () => {
    stopRef.current = true;
    pauseRef.current = false;
    setRunState("stopping");
    setAutoStatusMsg("Stopping after current case completes…");
  };

  const sourceByReturnId = new Map<string, "auto" | "manual">();
  for (const inv of orgInvestigations) {
    if (!sourceByReturnId.has(inv.return_id)) {
      sourceByReturnId.set(inv.return_id, classifyInvestigationSource(inv));
    }
  }

  const displayedCases = cases.filter((row) => {
    if (analysisFilter === "all") return true;
    return sourceByReturnId.get(row.return_id) === analysisFilter;
  });

  const succeededCount = autoResults.filter((r) => !r.error).length;
  const failedCount = autoResults.filter((r) => Boolean(r.error)).length;

  const runCounterfactual = async () => {
    if (!detail) return;
    setBusyAction("counterfactual");
    setActionResult(null);
    try {
      const res = await apiClient.analyzeCounterfactuals({
        payload: detail.payload,
        scenarios: [
          {
            scenario_name: "if_prompt_return_3_days_upi",
            modifications: { reason_text: "size chhota hai exchange kar do", refund_method: "exchange" },
          },
        ],
      });
      setCounterfactualData(res);
      setActionResult(`Counterfactual simulation ${String(res.counterfactual_id)} completed (hypothetical).`);
    } catch (err) {
      setActionResult(err instanceof Error ? err.message : "Counterfactual failed");
    } finally {
      setBusyAction(null);
    }
  };

  const runDossier = async () => {
    if (!detail) return;
    setBusyAction("dossier");
    setActionResult(null);
    try {
      if (!detail.investigations.length && !investigationData) {
        await apiClient.analyzePrediction(detail.payload);
      }
      const res = await apiClient.generateDossier({
        return_id: detail.case.return_id,
      });
      setDossierData(res);
      setActionResult(`Dispute Dossier ${String(res.id)} compiled (SHA-256 checksum verified).`);
    } catch (err) {
      setActionResult(err instanceof Error ? err.message : "Dossier generation failed");
    } finally {
      setBusyAction(null);
    }
  };

  const shapFeatures = detail?.shap_abusive?.top_features ?? [];
  const maxAbsShap = Math.max(0.05, ...shapFeatures.map((f) => Math.abs(f.shap_value)));

  return (
    <>
      <LiveNotice>{`Showing ${cases.length} of ${total.toLocaleString()} scored R2 test cases. Click any return ID to compute live SHAP TreeExplainer attributions and run investigation workflows.`}</LiveNotice>
      <div className="filter-toolbar">
        <label className="filter-search"><span aria-hidden="true">⌕</span><input aria-label="Search investigations" placeholder="Search return_id, customer_id, product_id, or complaint text" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        <select aria-label="Filter by decision" value={decisionFilter} onChange={(e) => setDecisionFilter(e.target.value)}>
          <option value="all">All decisions</option>
          <option value="escalate">Escalate</option>
          <option value="inspect">Inspect</option>
          <option value="auto_approve">Auto-approve</option>
        </select>
        <select aria-label="Filter by investigation mode" value={analysisFilter} onChange={(e) => setAnalysisFilter(e.target.value as InvestigationSourceFilter)}>
          <option value="all">All analysis modes</option>
          <option value="auto">Auto-investigated</option>
          <option value="manual">Manual investigated</option>
        </select>
        <button className="secondary-button" type="button" onClick={() => setAutoOpen(!autoOpen)}>
          Auto Mode {autoOpen ? "▾" : "▸"}
        </button>
        <button className="secondary-button" type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}>Advanced filters <span aria-hidden="true">{filtersOpen ? "−" : "+"}</span></button>
      </div>
      {filtersOpen && (
        <div className="advanced-filters">
          <label>Product category
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="all">All categories</option>
              {categories.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
            </select>
          </label>
          <span>Filtering live across {total.toLocaleString()} matching scored cases.</span>
        </div>
      )}
      {autoOpen && (
        <section className="panel-card auto-investigation-shell" aria-label="Auto Investigation Mode">
          <SectionTitle
            title="Auto Investigation Mode"
            detail="Batch-run the ReturnInvestigationAgent across queued returns with live stage tracking and human-review preservation."
            action={<span className="preview-chip">AGENT AUTOMATION</span>}
          />
          <AutoInvestigationControl
            runState={runState}
            queueScope={queueScope}
            onQueueScopeChange={setQueueScope}
            batchLimit={batchLimit}
            onBatchLimitChange={setBatchLimit}
            eligibleCount={eligibleCases.length}
            onStart={startAutoInvestigation}
            onPause={pauseAutoInvestigation}
            onResume={resumeAutoInvestigation}
            onStop={stopAutoInvestigation}
          />
          <AutoInvestigationProgress
            runState={runState}
            processedCount={processedCount}
            totalCount={totalBatchCount}
            succeededCount={succeededCount}
            failedCount={failedCount}
            statusMessage={autoStatusMsg}
          />
          <div className="auto-live-grid">
            <CurrentProcessingCase currentCase={currentCase} runState={runState} />
            <ProcessingStageTracker stages={stages} />
          </div>
          <AutoInvestigationResults results={autoResults} onSelectReturn={selectCase} />
          <InvestigationHistory
            investigations={orgInvestigations}
            loading={historyLoading}
            onRefresh={refreshInvestigationHistory}
            onSelectReturn={selectCase}
          />
        </section>
      )}
      <div className="workspace-grid investigation-columns">
        <section className="panel-card table-panel">
          <SectionTitle title="Scored return cases" detail={`${displayedCases.length} shown · ${total.toLocaleString()} matching cases`} action={<span className="preview-chip">LIVE R2</span>} />
          {!displayedCases.length ? (
            <EmptyState title="No matching cases" description="Try clearing the search box or filters." compact />
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr><th>Return ID</th><th>Item / Reason</th><th>Decision</th><th>P(abusive)</th><th>Date</th></tr></thead>
                <tbody>{displayedCases.map((row) => (
                  <tr key={row.return_id} className={selectedId === row.return_id ? "selectable-row" : ""}>
                    <td>
                      <button className="case-id-button" type="button" onClick={() => selectCase(row.return_id)}>{row.return_id}</button>
                      <small>{row.customer_id} · {row.fulfilment_centre}</small>
                    </td>
                    <td>
                      {row.sub_category} (₹{Math.round(row.item_price_inr).toLocaleString()})
                      <small>{row.customer_reason.slice(0, 48)}{row.customer_reason.length > 48 ? "…" : ""}</small>
                    </td>
                    <td><span className={`case-status ${decisionStatusClass(row.decision)}`}>{formatDecisionLabel(row.decision)}</span></td>
                    <td>{(row.confidence * 100).toFixed(1)}%</td>
                    <td>{row.return_request_date}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>

        <section className="panel-card case-detail-panel">
          {loadingDetail || !detail ? (
            <EmptyState title="Select a case" description="Loading live SHAP attributions and case metadata…" compact />
          ) : (
            <>
              <SectionTitle title={`Case ${detail.case.return_id}`} detail={`${detail.case.title || detail.case.sub_category} · ${detail.case.category}`} />
              <div className="case-detail-top">
                <span className={`case-status ${decisionStatusClass(detail.case.decision)}`}>{formatDecisionLabel(detail.case.decision)}</span>
                <span className="preview-chip">{detail.case.predicted_class}</span>
              </div>
              <div className="detail-stat-grid">
                <div><small>Calibrated P(abusive)</small><strong>{(detail.case.confidence * 100).toFixed(2)}%</strong></div>
                <div><small>Order / Item Price</small><strong>₹{Math.round(detail.case.order_value_inr).toLocaleString()} / ₹{Math.round(detail.case.item_price_inr).toLocaleString()}</strong></div>
                <div><small>Delivery → Return</small><strong>{detail.case.days_since_delivery} days ({detail.case.payment_method})</strong></div>
                <div><small>Customer / Size</small><strong>{detail.case.customer_id} · {detail.case.size_ordered}</strong></div>
              </div>
              <div className="classification-note">
                <strong>Customer Reason & Model Justification</strong>
                <p>&ldquo;{detail.case.customer_reason}&rdquo;</p>
                <p style={{ marginTop: 6 }}>{detail.case.justification}</p>
              </div>
              <div className="detail-divider" />
              <SectionTitle title="Live SHAP TreeExplainer" detail={detail.shap_abusive?.summary || "Feature impact on P(abusive)"} />
              <div className="explainability-list">
                {shapFeatures.map((f) => {
                  const pct = Math.min(100, Math.round((Math.abs(f.shap_value) / maxAbsShap) * 100));
                  const color = f.impact_direction === "increases_risk" ? "#c26c4a" : "#398ec4";
                  return (
                    <div key={f.feature}>
                      <span title={`${f.feature}=${String(f.value)}`}>{f.feature} ({String(f.value).slice(0, 12)})</span>
                      <span className="factor-track"><i style={{ width: `${pct}%`, background: color }} /></span>
                      <strong>{f.shap_value >= 0 ? "+" : ""}{f.shap_value.toFixed(3)}</strong>
                    </div>
                  );
                })}
              </div>
              <div className="detail-divider" />
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <button className="primary-button" type="button" disabled={busyAction !== null} onClick={runInvestigation}>
                  {busyAction === "investigate" ? "Investigating…" : "Run AI Investigation"}
                </button>
                <button className="secondary-button" type="button" disabled={busyAction !== null} onClick={runCounterfactual}>
                  {busyAction === "counterfactual" ? "Simulating…" : "Counterfactual Probe"}
                </button>
                <button className="secondary-button" type="button" disabled={busyAction !== null} onClick={runDossier}>
                  {busyAction === "dossier" ? "Compiling…" : "Generate Dossier"}
                </button>
              </div>
              {actionResult && <p className="inline-status" role="status">{actionResult}</p>}
              {investigationData && (() => {
                const rep = (investigationData.latest_report as Record<string, unknown> | undefined) || {};
                const supporting = Array.isArray(rep.supporting_signals) ? rep.supporting_signals.map(String) : [];
                const mitigating = Array.isArray(rep.mitigating_signals) ? rep.mitigating_signals.map(String) : [];
                const gaps = Array.isArray(rep.evidence_gaps) ? rep.evidence_gaps.map(String) : [];
                const nextSteps = Array.isArray(rep.recommended_next_steps) ? rep.recommended_next_steps.map(String) : [];
                const trace = Array.isArray(investigationData.tool_trace) ? (investigationData.tool_trace as Record<string, unknown>[]) : [];
                return (
                  <div className="timeline-preview investigation-report-card">
                    <strong>Investigation Report ({String(investigationData.id)})</strong>
                    <span>
                      Status: {String(investigationData.status)} · Mode: {String(investigationData.agent_execution_mode)}
                      {investigationData.llm_model ? ` · Model: ${String(investigationData.llm_model)}` : ""}
                    </span>
                    <p><strong>Summary:</strong> {String(rep.executive_summary || "")}</p>
                    {Boolean(rep.risk_assessment) && rep.risk_assessment !== "see_executive_summary" && (
                      <p><strong>Risk Assessment:</strong> {String(rep.risk_assessment)}</p>
                    )}
                    {supporting.length > 0 && (
                      <div className="report-section">
                        <strong>Why Flagged / Escalation Points</strong>
                        <ul>{supporting.map((pt, i) => <li key={`sup-${i}`}>{pt}</li>)}</ul>
                      </div>
                    )}
                    {mitigating.length > 0 && (
                      <div className="report-section">
                        <strong>Mitigating Factors</strong>
                        <ul>{mitigating.map((pt, i) => <li key={`mit-${i}`}>{pt}</li>)}</ul>
                      </div>
                    )}
                    {gaps.length > 0 && (
                      <div className="report-section">
                        <strong>Evidence Gaps</strong>
                        <ul>{gaps.map((pt, i) => <li key={`gap-${i}`}>{pt}</li>)}</ul>
                      </div>
                    )}
                    {nextSteps.length > 0 && (
                      <div className="report-section">
                        <strong>Recommended Next Steps</strong>
                        <ol>{nextSteps.map((pt, i) => <li key={`step-${i}`}>{pt}</li>)}</ol>
                      </div>
                    )}
                    {trace.length > 0 && (
                      <span style={{ marginTop: 4 }}>
                        Agent tools executed ({trace.length}): {trace.map((t) => String(t.tool_name)).join(" → ")}
                      </span>
                    )}
                  </div>
                );
              })()}
              {counterfactualData && (
                <div className="timeline-preview">
                  <strong>Counterfactual Simulation ({String(counterfactualData.counterfactual_id)})</strong>
                  <span>{String(counterfactualData.hypothetical_disclaimer)}</span>
                  {Array.isArray(counterfactualData.scenarios) && counterfactualData.scenarios.map((sc: Record<string, unknown>) => (
                    <p key={String(sc.scenario_name)}>{String(sc.explanation)}</p>
                  ))}
                </div>
              )}
              {dossierData && (
                <div className="timeline-preview">
                  <strong>Dispute Dossier ({String(dossierData.id)})</strong>
                  <span>SHA-256: {String(dossierData.dossier_checksum).slice(0, 24)}…</span>
                  <p>{String(dossierData.summary)}</p>
                </div>
              )}
            </>
          )}
        </section>
      </div>
      <DecisionPipeline
        inputs={{
          caseDetail: detail,
          prediction: livePrediction,
          decisionEval,
          explanation: liveExplanation,
          modelInfo,
          pendingReturnId: selectedId,
          isLoadingCase: loadingDetail,
          isRunningPrediction: runningLivePipeline,
          isRunningDecision: runningDecision,
          isRunningShap: runningShap,
          caseError,
          predictionError,
          decisionError,
          shapError,
        }}
        onRunLivePipeline={runLivePipeline}
        onGenerateShapForClass={generateShapForClass}
      />
    </>
  );
}

function GrievanceIntelligence() {
  const [language, setLanguage] = useState("English");
  const [category, setCategory] = useState("Women Ethnic");
  const [subCategory, setSubCategory] = useState("kurta");
  const [itemPrice, setItemPrice] = useState("1349");
  const [daysSinceDelivery, setDaysSinceDelivery] = useState("4");
  const [paymentMethod, setPaymentMethod] = useState("upi");
  const [complaint, setComplaint] = useState("size bahut chhota hai, exchange kar do L mein");
  const [draft, setDraft] = useState("");
  const [prediction, setPrediction] = useState<PredictionAnalyzeResponse | null>(null);
  const [explanationOverride, setExplanationOverride] = useState<ExplanationGenerateResponse | null>(null);
  const [updatingShap, setUpdatingShap] = useState(false);
  const [shapError, setShapError] = useState<string | null>(null);
  const [overview, setOverview] = useState<WorkspaceOverview | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [complaintNotice, setComplaintNotice] = useState("");

  useEffect(() => {
    apiClient.getWorkspaceOverview().then(setOverview).catch(() => { });
  }, []);

  const messages: Record<string, Record<string, string>> = {
    English: {
      genuine_fit: "Thank you for sharing your fit feedback. We are sorry this size did not fit as expected. Your return/exchange has been prioritized for quick resolution.",
      genuine_quality: "Thank you for reporting the product quality issue. We apologize for the defect and have logged your claim for immediate quality review.",
      genuine_wrong_item: "We are sorry you received an item different from your order. We have flagged this for warehouse pick-pack verification and swift replacement.",
      abusive: "Thank you for your return request. Our team is performing a standard parcel verification check before finalizing your refund.",
    },
    Hinglish: {
      genuine_fit: "Fit feedback share karne ke liye thank you. Humein afsos hai ki size sahi nahi aaya. Aapka exchange/return fast-track kar diya gaya hai.",
      genuine_quality: "Product quality issue batane ke liye thank you. Is defect ke liye humein khed hai; aapki return request priority review mein hai.",
      genuine_wrong_item: "Galat item milne ke liye humein khed hai. Hum warehouse dispatch record verify karke jaldi replacement/refund process karenge.",
      abusive: "Aapki return request receive ho gayi hai. Refund finalize karne se pehle standard warehouse parcel verification kiya ja raha hai.",
    },
    "Hindi · transliterated": {
      genuine_fit: "Apna fit feedback dene ke liye dhanyavaad. Humein khed hai ki naap sahi nahi tha. Aapka return ya exchange jald poora kiya jayega.",
      genuine_quality: "Product ki gunvatta ki samasya batane ke liye dhanyavaad. Is asuvidha ke liye kshama chahte hain; aapke daave ki samiksha ki ja rahi hai.",
      genuine_wrong_item: "Aapke order se alag samaan pahunchne ke liye humein khed hai. Warehouse jaanch ke baad uchit samadhan diya jayega.",
      abusive: "Aapki return request praapt ho gayi hai. Refund poora karne se pehle maanak parcel jaanch ki ja rahi hai.",
    },
  };

  const handleAnalyze = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!complaint.trim()) {
      setComplaintNotice("Enter complaint text before running AI classification.");
      return;
    }
    setComplaintNotice("");
    setSubmitting(true);
    try {
      const now = new Date();
      const delDays = 3;
      const dsd = Math.max(0, Number(daysSinceDelivery) || 4);
      const deliveredAt = new Date(now.getTime() - dsd * 86400000);
      const placedAt = new Date(deliveredAt.getTime() - delDays * 86400000);
      const accountAt = new Date(now.getTime() - 240 * 86400000);
      const price = Math.max(100, Number(itemPrice) || 1299);

      const res = await apiClient.analyzePrediction({
        return_request: {
          return_id: `RET-LIVE-${Date.now().toString().slice(-6)}`,
          reason_code: "general_return",
          reason_text: complaint.trim(),
          requested_at: now.toISOString(),
          return_channel: "portal",
          requested_refund_amount: price,
          fulfilment_centre: "FC-DEL-1",
          days_since_delivery: dsd,
        },
        customer: {
          customer_id: "CUS-LIVE-PORTAL",
          account_created_at: accountAt.toISOString(),
          total_orders_count: 6,
          total_returns_count: 1,
          returns_last_30d: 0,
          returns_last_90d: 1,
          lifetime_spend: price * 5,
          lifetime_refund_amount: price,
          country_code: "IN",
          city_tier: "2",
        },
        order: {
          order_id: `ORD-LIVE-${Date.now().toString().slice(-6)}`,
          order_placed_at: placedAt.toISOString(),
          delivered_at: deliveredAt.toISOString(),
          total_amount: price,
          currency: "INR",
          payment_method: paymentMethod,
          items_in_order: 1,
          delivery_days: delDays,
          discount_pct: 15,
        },
        order_item: {
          order_item_id: "ITEM-LIVE-1",
          quantity_ordered: 1,
          quantity_returned: 1,
          unit_price: price,
          size_ordered: "M",
        },
        product: {
          product_id: "PRD-LIVE-SAMPLE",
          sku: "SKU-LIVE-1",
          category,
          subcategory: subCategory,
        },
      });
      setPrediction(res);
      setExplanationOverride(null);
      setShapError(null);
      const clsKey = res.predicted_class || "genuine_fit";
      setDraft(messages[language][clsKey] || messages[language].genuine_fit);
    } catch (err) {
      setComplaintNotice(err instanceof Error ? err.message : "Prediction request failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleChangeShapTargetClass = async (targetClass: string) => {
    if (!prediction?.prediction_id) return;
    setUpdatingShap(true);
    setShapError(null);
    try {
      const res = await apiClient.generateExplanation({
        prediction_id: prediction.prediction_id,
        target_class: targetClass,
        top_k: 8,
      });
      setExplanationOverride(res);
    } catch (err) {
      setShapError(err instanceof Error ? err.message : "Failed to compute SHAP for target class");
    } finally {
      setUpdatingShap(false);
    }
  };

  const activeClassKey = prediction?.predicted_class || "genuine_fit";
  const abuseProbPct = prediction?.class_probabilities ? Math.round(prediction.class_probabilities.abusive * 100) : 0;

  return (
    <>
      <LiveNotice>Connected to live POST /api/v1/predictions/analyze (trained CatBoost + multilingual English/Hinglish/Hindi TF-IDF + SHAP).</LiveNotice>
      <div className="workspace-grid two-columns">
        <ChartCard title="Live class distribution" description="Observed R2 test predictions" points={overview?.complaint_distribution ?? []} kind="donut" unit="cases" badge="LIVE R2" />
        <ChartCard title="Abuse confidence bands" description="Calibrated P(abusive) histogram" points={overview?.confidence_distribution ?? []} kind="bars" unit="cases" xLabel="Band" yLabel="Returns" badge="CALIBRATED" />
      </div>
      <section className="panel-card">
        <SectionTitle title="Live Complaint & Return Analyzer" detail="Submit any English, Hinglish, or Hindi complaint with order context to run the trained model." />
        <form className="complaint-input-form" onSubmit={handleAnalyze}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 9 }}>
            <label className="field-label">Category
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                <option>Women Ethnic</option><option>Women Western</option><option>Men Ethnic</option><option>Men Western</option><option>Footwear</option>
              </select>
            </label>
            <label className="field-label">Sub-category<input value={subCategory} onChange={(e) => setSubCategory(e.target.value)} /></label>
            <label className="field-label">Item price (INR)<input type="number" min="1" value={itemPrice} onChange={(e) => setItemPrice(e.target.value)} /></label>
            <label className="field-label">Days since delivery / Payment
              <div style={{ display: "flex", gap: 6 }}>
                <input type="number" min="0" max="60" value={daysSinceDelivery} onChange={(e) => setDaysSinceDelivery(e.target.value)} />
                <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                  <option value="upi">UPI</option><option value="cod">COD</option><option value="card">Card</option><option value="wallet">Wallet</option>
                </select>
              </div>
            </label>
          </div>
          <label className="field-label">Complaint text (English, Hinglish, or Hindi)
            <textarea rows={3} value={complaint} onChange={(e) => setComplaint(e.target.value)} placeholder="Example: size bahut chhota hai, exchange kar do L mein" />
          </label>
          <div className="complaint-input-actions">
            <span>Runs full preprocessing → multilingual NLP → CatBoost → SHAP → Cost Decision Engine.</span>
            <button className="primary-button" type="submit" disabled={submitting}>{submitting ? "Analyzing…" : "Classify with ReturnIQ AI"}</button>
          </div>
          {complaintNotice && <p className="inline-status" role="status">{complaintNotice}</p>}
        </form>
        {prediction && (
          <div className="classification-result" role="status">
            <div>
              <small>LIVE MODEL PREDICTION · {prediction.model_version}</small>
              <strong>Class: {prediction.predicted_class} · Recommended: {prediction.recommended_action}</strong>
              <p>
                NLP status: {prediction.nlp_findings.nlp_status} ({prediction.nlp_findings.model_name}) · Theme: {prediction.nlp_findings.inferred_reason_theme || "—"}
              </p>
              {prediction.class_probabilities && (
                <p>
                  Fit: {(prediction.class_probabilities.genuine_fit * 100).toFixed(1)}% · Quality: {(prediction.class_probabilities.genuine_quality * 100).toFixed(1)}% · Wrong item: {(prediction.class_probabilities.genuine_wrong_item * 100).toFixed(1)}% · Abusive: {(prediction.class_probabilities.abusive * 100).toFixed(1)}%
                </p>
              )}
            </div>
            <div className="confidence-unavailable">
              <span>Abuse risk P(abusive)</span>
              <div><i style={{ width: `${Math.max(3, abuseProbPct)}%`, height: "100%", background: abuseProbPct >= 42 ? "#c26c4a" : "#398ec4" }} /></div>
              <strong>{abuseProbPct}%</strong>
              <small>{prediction.human_review_required ? "Human review preserved" : "Auto-approve eligible"}</small>
            </div>
          </div>
        )}
      </section>
      {(prediction || submitting || complaintNotice) && (
        <DecisionPipeline
          title="Live Complaint Decision Pipeline"
          subtitle="Real-time execution trace for your submitted return complaint"
          inputs={{
            prediction,
            explanation: explanationOverride,
            pendingReturnId: prediction?.prediction_id ?? null,
            pendingReasonText: complaint.trim(),
            isRunningPrediction: submitting,
            isRunningShap: updatingShap,
            predictionError: complaintNotice || null,
            shapError,
          }}
        />
      )}
      <LiveExplanationPanel
        prediction={prediction}
        explanationOverride={explanationOverride}
        complaintText={complaint}
        onChangeTargetClass={handleChangeShapTargetClass}
        isUpdatingShap={updatingShap}
        shapError={shapError}
      />
      <section className="panel-card message-studio">
        <SectionTitle title="Resolution Message Studio" detail="Tone-matched response template aligned with the predicted grievance class and language." />
        <div className="language-tabs" role="group" aria-label="Response language">
          {["English", "Hinglish", "Hindi · transliterated"].map((item) => (
            <button key={item} type="button" className={language === item ? "active" : ""} onClick={() => { setLanguage(item); setDraft(messages[item][activeClassKey] || messages[item].genuine_fit); }}>{item}</button>
          ))}
        </div>
        <label className="field-label">Draft customer resolution<textarea aria-label="Resolution message draft" rows={4} value={draft || messages[language][activeClassKey] || messages[language].genuine_fit} onChange={(e) => setDraft(e.target.value)} /></label>
        <div className="message-actions">
          <span>Template: {language} · {activeClassKey}</span>
          <button className="secondary-button" type="button" onClick={() => setDraft(messages[language][activeClassKey] || messages[language].genuine_fit)}>Reset to predicted template</button>
        </div>
      </section>
    </>
  );
}

function AnalyticsReports() {
  const [period, setPeriod] = useState("all");
  const [grouping, setGrouping] = useState("monthly");
  const [analytics, setAnalytics] = useState<{
    total_filtered_returns: number;
    trend: { label: string; value: number }[];
    categories: { label: string; value: number }[];
    performance: Record<string, unknown>;
  } | null>(null);
  const [overview, setOverview] = useState<WorkspaceOverview | null>(null);

  useEffect(() => {
    apiClient.getWorkspaceOverview().then(setOverview).catch(() => { });
  }, []);

  useEffect(() => {
    let active = true;
    apiClient.getWorkspaceAnalytics(period, grouping).then((res) => { if (active) setAnalytics(res); }).catch(() => { });
    return () => { active = false; };
  }, [period, grouping]);

  const perf = analytics?.performance ?? {};

  return (
    <>
      <LiveNotice>Live analytics aggregated from 60,000 R2 returns and verified temporal validation results. Export downloads submission/R2_predictions.csv directly.</LiveNotice>
      <div className="report-toolbar">
        <label>Date range<select value={period} onChange={(e) => setPeriod(e.target.value)}><option value="all">Full R2 range</option><option value="180d">Last 180 days</option><option value="90d">Last 90 days</option><option value="30d">Last 30 days</option></select></label>
        <label>Trend interval<select value={grouping} onChange={(e) => setGrouping(e.target.value)}><option value="monthly">Monthly</option><option value="daily">Daily (last 30d)</option></select></label>
        <a className="secondary-button" href={apiClient.getExportCsvUrl()} download="R2_predictions.csv">Export R2 predictions CSV <span aria-hidden="true">↓</span></a>
      </div>
      <div className="period-note">Showing <strong>{analytics ? analytics.total_filtered_returns.toLocaleString() : "…"}</strong> returns for range <strong>{period}</strong> · Interval: <strong>{grouping}</strong>.</div>
      <div className="workspace-grid two-columns">
        <ChartCard title={`${grouping === "monthly" ? "Monthly" : "Daily"} return trend`} description="Observed return request counts" points={analytics?.trend ?? []} kind="line" unit="requests" xLabel={grouping} yLabel="Returns" badge="LIVE TREND" />
        <ChartCard title="Decision distribution" description="Scored R2 test decisions" points={overview?.decision_distribution ?? []} kind="donut" unit="cases" badge="LIVE MODEL" />
        <ChartCard title="Product category breakdown" description="Returns across fashion categories" points={analytics?.categories ?? []} kind="bars" unit="returns" xLabel="Category" yLabel="Returns" badge="LIVE DATA" />
        <section className="panel-card performance-panel">
          <SectionTitle title="Temporal Validation Performance" detail="Measured on May–June 2026 holdout (9,515 returns)" />
          <div className="health-metrics">
            <div><small>Primary score (est.)</small><strong>{String(perf.estimated_primary_score_with_size_chart ?? "—")}</strong></div>
            <div><small>Multiclass accuracy</small><strong>{typeof perf.multiclass_accuracy === "number" ? `${(perf.multiclass_accuracy * 100).toFixed(2)}%` : "—"}</strong></div>
            <div><small>Average precision</small><strong>{String(perf.average_precision ?? "—")}</strong></div>
            <div><small>Brier / ECE</small><strong>{`${String(perf.brier ?? "—")} / ${String(perf.ece_10_bins ?? "—")}`}</strong></div>
            <div><small>Flag Prec / Recall</small><strong>{`${String(perf.flag_precision ?? "—")} / ${String(perf.flag_recall ?? "—")}`}</strong></div>
          </div>
        </section>
      </div>
    </>
  );
}

function ProductIntelligence() {
  const [data, setData] = useState<Awaited<ReturnType<typeof apiClient.getWorkspaceProducts>> | null>(null);
  const [productId, setProductId] = useState("");
  const [productDetail, setProductDetail] = useState<Awaited<ReturnType<typeof apiClient.getProductInsights>> | null>(null);
  const [lookupError, setLookupError] = useState("");

  useEffect(() => {
    apiClient.getWorkspaceProducts().then((res) => {
      setData(res);
      if (res.size_chart_top5.length) {
        setProductId(res.size_chart_top5[0].product_id);
      }
    }).catch(() => { });
  }, []);

  const searchProduct = async (pid: string) => {
    if (!pid.trim()) return;
    setLookupError("");
    try {
      const res = await apiClient.getProductInsights(pid.trim().toUpperCase());
      setProductDetail(res);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : "Product lookup failed");
    }
  };

  return (
    <>
      <LiveNotice>Size-chart analysis across 975 catalog products and 1,851 size chart entries identifies the 5 products causing the most genuine fit-related returns.</LiveNotice>
      <section className="panel-card table-panel" style={{ marginBottom: 14 }}>
        <SectionTitle title="Top 5 Size-Chart Correction Products (R2_size_chart_top5.csv)" detail="Products with highest fit-return concentration and size-chart measurement discrepancy vs sub-category median" action={<span className="preview-chip">TOP 5 FIT ISSUES</span>} />
        <div className="table-scroll">
          <table className="data-table">
            <thead><tr><th>Rank</th><th>Product ID</th><th>Title / Brand</th><th>Fit Returns (Train)</th><th>Test Fit Cues</th><th>Chart Deviation</th></tr></thead>
            <tbody>{(data?.size_chart_top5 ?? []).map((p) => (
              <tr key={p.product_id}>
                <td><strong>#{p.rank}</strong></td>
                <td><button className="case-id-button" type="button" onClick={() => { setProductId(p.product_id); searchProduct(p.product_id); }}>{p.product_id}</button><small>{p.size_chart_id}</small></td>
                <td>{p.title}<small>{p.brand} · {p.category} / {p.sub_category}</small></td>
                <td>{p.fit_train} / {p.tot_train} ({(p.fit_share_train * 100).toFixed(1)}%)</td>
                <td>{p.fit_kw_test} / {p.tot_test} test</td>
                <td>+{p.size_chart_abs_dev_cm.toFixed(1)} cm</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>
      <form className="customer-search panel-card" onSubmit={(e) => { e.preventDefault(); searchProduct(productId); }}>
        <label className="filter-search"><span aria-hidden="true">⌕</span><input aria-label="Inspect product ID" placeholder="Enter product ID (e.g. PRD-YIME3XJ6)" value={productId} onChange={(e) => setProductId(e.target.value)} /></label>
        <button className="primary-button" type="submit">Inspect product insights</button>
      </form>
      {lookupError && <p className="inline-status">{lookupError}</p>}
      {productDetail && (
        <section className="panel-card" style={{ marginBottom: 14 }}>
          <SectionTitle title={`Live Insights: ${productDetail.product_id}`} detail={productDetail.notes} />
          <div className="health-metrics">
            <div><small>Analyzed test returns</small><strong>{productDetail.total_analyzed_returns}</strong></div>
            <div><small>Fit issue share</small><strong>{productDetail.fit_issue_share !== null ? `${(productDetail.fit_issue_share * 100).toFixed(1)}%` : "—"}</strong></div>
            <div><small>Quality / Wrong share</small><strong>{productDetail.quality_defect_share !== null ? `${(productDetail.quality_defect_share * 100).toFixed(1)}% / ${((productDetail.wrong_item_share ?? 0) * 100).toFixed(1)}%` : "—"}</strong></div>
          </div>
          <ul className="suggestion-list" style={{ marginTop: 10 }}>
            {productDetail.recommended_product_actions.map((act) => <li key={act}>{act}</li>)}
          </ul>
        </section>
      )}
      <div className="workspace-grid two-columns">
        <ChartCard title="Returns by fashion category" description="Observed R2 catalog distribution" points={data?.category_breakdown ?? []} kind="bars" unit="returns" xLabel="Category" yLabel="Returns" badge="LIVE CATALOG" />
        <ChartCard title="Fit-related grievance signals" description="Breakdown of fit complaint cues" points={data?.fit_signals ?? []} kind="bars" unit="mentions" xLabel="Fit signal" yLabel="Mentions" badge="FIT NLP" />
      </div>
    </>
  );
}

function CustomerInsights() {
  const [reference, setReference] = useState("");
  const [samples, setSamples] = useState<Awaited<ReturnType<typeof apiClient.getSampleCustomers>>["customers"]>([]);
  const [profile, setProfile] = useState<Awaited<ReturnType<typeof apiClient.getCustomerProfile>> | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiClient.getSampleCustomers().then((res) => {
      setSamples(res.customers);
      if (res.customers.length) {
        setReference(res.customers[0].customer_id);
      }
    }).catch(() => { });
  }, []);

  const lookupCustomer = async (cid: string) => {
    if (!cid.trim()) return;
    setError("");
    try {
      const res = await apiClient.getCustomerProfile(cid.trim().toUpperCase());
      setProfile(res);
    } catch (err) {
      setProfile(null);
      setError(err instanceof Error ? err.message : "Customer not found");
    }
  };

  return (
    <>
      <LiveNotice>Search any of the 20,205 R2 customer IDs or click a sample multi-return customer below to inspect their chronological return history.</LiveNotice>
      <form className="customer-search panel-card" onSubmit={(e) => { e.preventDefault(); lookupCustomer(reference); }}>
        <label className="filter-search"><span aria-hidden="true">⌕</span><input aria-label="Customer reference" placeholder="Enter customer ID (e.g. CUS-4H9TQ2WA)" value={reference} onChange={(e) => setReference(e.target.value)} /></label>
        <button className="primary-button" type="submit">Search customer</button>
      </form>
      {samples.length > 0 && (
        <div className="language-tabs" aria-label="Sample multi-return customers">
          {samples.slice(0, 6).map((c) => (
            <button key={c.customer_id} type="button" className={profile?.customer_id === c.customer_id ? "active" : ""} onClick={() => { setReference(c.customer_id); lookupCustomer(c.customer_id); }}>
              {c.customer_id} ({c.test_returns} test)
            </button>
          ))}
        </div>
      )}
      {error && <div className="inline-status" role="status">{error}</div>}
      {profile ? (
        <section className="demo-customer-profile">
          <div className="customer-summary-grid">
            <article className="panel-card"><small>CUSTOMER TENURE</small><strong>{profile.tenure_days ?? "—"} days</strong></article>
            <article className="panel-card"><small>PRIOR ORDERS / CITY TIER</small><strong>{profile.prior_orders_count ?? "—"} · Tier {String(profile.city_tier ?? "—")}</strong></article>
            <article className="panel-card"><small>PRIOR RETURN RATE</small><strong>{profile.prior_return_rate !== null && profile.prior_return_rate !== undefined ? `${(profile.prior_return_rate * 100).toFixed(1)}%` : "New"}</strong></article>
          </div>
          <section className="panel-card">
            <SectionTitle title={`Return timeline (${profile.total_logged_returns} logged)`} detail={`Signup: ${profile.signup_date ?? "—"} · ${profile.privacy_note}`} />
            <div className="customer-timeline">
              {profile.returns.map((ev) => (
                <article key={String(ev.return_id)}>
                  <time>{String(ev.return_request_date)}</time>
                  <div>
                    <strong>{String(ev.return_id)} · {String(ev.sub_category)} (₹{String(ev.item_price_inr)}) · {String(ev.decision || ev.label || "recorded")}</strong>
                    <p>&ldquo;{String(ev.customer_reason)}&rdquo;</p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </section>
      ) : (
        <EmptyState title="Select or search a customer" description="Click any customer chip above or search a CUS-* ID to view live history." />
      )}
      <section className="privacy-note"><span>◇</span><div><strong>Privacy-first review</strong><p>Return frequency is context, not a fraud label. Do not infer wrongdoing from customer history alone.</p></div></section>
    </>
  );
}

function AICopilot() {
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<{ question: string; answer: string; mode: string; modelUsed?: string | null; citations: string[] }[]>([]);
  const [asking, setAsking] = useState(false);
  const [availableModels, setAvailableModels] = useState<string[]>([
    "openai/gpt-oss-120b",
    "qwen/qwen3.8-27b",
    "openai/gpt-oss-20b",
  ]);
  const [selectedModel, setSelectedModel] = useState("openai/gpt-oss-120b");
  const prompts = [
    "Which top 5 products need size chart correction?",
    "Summarize validation calibration and precision/recall metrics",
    "Explain why RET-SOP4UCW0 was escalated",
  ];

  useEffect(() => {
    apiClient.getModelInfo().then((info) => {
      if (info.llm_available_models?.length) {
        setAvailableModels(info.llm_available_models);
        setSelectedModel((prev) =>
          info.llm_available_models!.includes(prev) ? prev : (info.llm_model || info.llm_available_models![0]),
        );
      } else if (info.llm_model) {
        setSelectedModel(info.llm_model);
      }
    }).catch(() => { });
  }, []);

  const submitQuestion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const q = question.trim();
    if (!q || asking) return;
    setAsking(true);
    setQuestion("");
    try {
      const res = await apiClient.askCopilot(q, selectedModel);
      setTurns((prev) => [
        ...prev,
        { question: q, answer: res.answer, mode: res.mode, modelUsed: res.model_used, citations: res.citations },
      ]);
    } catch (err) {
      setTurns((prev) => [...prev, { question: q, answer: err instanceof Error ? err.message : "Backend error", mode: "error", citations: [] }]);
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="copilot-layout">
      <section className="copilot-chat panel-card">
        <header className="copilot-header">
          <span className="copilot-avatar">IQ</span>
          <div><strong>ReturnIQ Copilot</strong><small>Connected to POST /api/v1/workspace/copilot</small></div>
          <select
            aria-label="Select Groq LLM model"
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            style={{
              marginLeft: "auto",
              minHeight: 28,
              padding: "0 8px",
              border: "1px solid #dfe9f0",
              borderRadius: 6,
              color: "#57758a",
              background: "#fff",
              fontSize: 9,
            }}
          >
            {availableModels.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <span className="case-status status-resolved" style={{ marginLeft: 0 }}>LIVE</span>
        </header>
        <div className="chat-transcript" aria-live="polite">
          {!turns.length && (
            <div className="copilot-welcome">
              <span>✧</span><h2>Ask about any case, product, or metric</h2>
              <p>Ask for a specific <code>RET-XXXXXXXX</code> case ID, <code>PRD-XXXXXXXX</code> product ID, or model metrics.</p>
            </div>
          )}
          {turns.map((turn, idx) => (
            <div className="chat-turn" key={`${idx}-${turn.question}`}>
              <div className="user-message"><span>You</span><p>{turn.question}</p></div>
              <div className="pending-message">
                <span>IQ</span>
                <div>
                  <p style={{ whiteSpace: "pre-line" }}>{turn.answer}</p>
                  <small style={{ display: "block", marginTop: 6, color: "#7f94a2" }}>
                    {[turn.modelUsed ? `Model: ${turn.modelUsed}` : `Mode: ${turn.mode}`, turn.citations.length ? `Sources: ${turn.citations.join(", ")}` : ""].filter(Boolean).join(" · ")}
                  </small>
                </div>
              </div>
            </div>
          ))}
        </div>
        <form className="chat-composer" onSubmit={submitQuestion}>
          <textarea aria-label="Ask ReturnIQ Copilot" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask about a RET-* case ID, size-chart top 5, or model metrics…" rows={2} />
          <button className="primary-button" type="submit" disabled={!question.trim() || asking}>{asking ? "…" : "Send ↑"}</button>
        </form>
        <small className="composer-disclaimer">Answers are grounded directly in live backend model metadata, SHAP explanations, and R2 datasets.</small>
      </section>
      <aside className="copilot-aside panel-card">
        <SectionTitle title="Suggested prompts" detail="Click to populate question." />
        <div className="prompt-list">{prompts.map((prompt) => <button key={prompt} type="button" onClick={() => setQuestion(prompt)}>{prompt}<span aria-hidden="true">↗</span></button>)}</div>
      </aside>
    </div>
  );
}

function AuditTrail() {
  const [audit, setAudit] = useState<Awaited<ReturnType<typeof apiClient.getAuditTrail>> | null>(null);

  useEffect(() => {
    apiClient.getAuditTrail().then(setAudit).catch(() => { });
  }, []);

  return (
    <>
      <LiveNotice>{`Live audit trail from backend repository (${audit?.events.length ?? 0} session events · ${audit?.predictions_count ?? 0} predictions · ${audit?.investigations_count ?? 0} investigations).`}</LiveNotice>
      <section className="panel-card audit-panel">
        <SectionTitle title="Live Decision & Investigation Audit Log" detail={`Model ${audit?.model_version ?? "—"} · Trigger predictions or investigations in Studio to append events`} action={<span className="case-status status-resolved">LIVE AUDIT</span>} />
        <div className="audit-table-header"><span>Return / Event</span><span>Actor</span><span>Action change</span><span>Timestamp</span></div>
        {!audit?.events.length ? (
          <EmptyState title="No session audit events yet" description="Analyze a complaint in Grievance Intelligence or run an investigation in Investigation Studio to record live audit entries." compact />
        ) : (
          <div className="demo-audit-events">
            {audit.events.map((ev) => (
              <article key={ev.id}>
                <div><strong>{ev.return_id}</strong><small>{ev.event_type} · {ev.rationale.slice(0, 64)}</small></div>
                <span>{ev.actor_id}</span>
                <span>{ev.previous_action ? `${ev.previous_action} → ${ev.new_action ?? "updated"}` : (ev.new_action ?? ev.event_type)}</span>
                <time>{new Date(ev.created_at).toLocaleString()}</time>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function Settings() {
  const initial = getWorkspaceSettings();
  const [apiBaseUrl, setApiBaseUrl] = useState(initial.apiBaseUrl);
  const [organizationId, setOrganizationId] = useState(initial.organizationId);
  const [displayName, setDisplayName] = useState(initial.displayName);
  const [compactTables, setCompactTables] = useState(initial.compactTables);
  const [reduceMotion, setReduceMotion] = useState(initial.reduceMotion);
  const [savedNotice, setSavedNotice] = useState("");
  const [modelInfo, setModelInfo] = useState<ModelInfo | null>(null);
  const [platforms, setPlatforms] = useState<{ platform: string; display_name: string; webhooks_supported: boolean }[]>([]);

  useEffect(() => {
    apiClient.getModelInfo().then(setModelInfo).catch(() => { });
    apiClient.listIntegrations().then((r) => setPlatforms(r.platforms)).catch(() => { });
  }, []);

  const saveSettings = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    saveWorkspaceSettings({ apiBaseUrl, organizationId, displayName, compactTables, reduceMotion });
    setSavedNotice("Settings saved locally and API client reconnected.");
  };

  return (
    <>
      <LiveNotice>Configure ReturnIQ FastAPI connection, organization isolation header (X-Organization-ID), and inspect active platform integrations.</LiveNotice>
      <form onSubmit={saveSettings} className="settings-layout">
        <section className="panel-card settings-card">
          <SectionTitle title="Backend API & Organization" detail="Persisted in browser localStorage" />
          <div className="settings-fields">
            <label className="field-label">FastAPI Base URL<input value={apiBaseUrl} onChange={(e) => setApiBaseUrl(e.target.value)} /></label>
            <label className="field-label">X-Organization-ID<input value={organizationId} onChange={(e) => setOrganizationId(e.target.value)} /></label>
            <label className="field-label">Reviewer Display Name<input value={displayName} onChange={(e) => setDisplayName(e.target.value)} /></label>
          </div>
        </section>
        <section className="panel-card settings-card">
          <SectionTitle title="Loaded Model & Integration Adapters" detail="Live GET /api/v1/model/info & /api/v1/integrations" />
          <div className="health-metrics" style={{ marginBottom: 12 }}>
            <div><small>Model status</small><strong>{modelInfo?.model_status ?? "Offline"}</strong></div>
            <div><small>Model version</small><strong>{modelInfo?.model_version ?? "—"}</strong></div>
            <div><small>Features</small><strong>{modelInfo ? `${modelInfo.feature_names.length} active` : "—"}</strong></div>
            <div><small>LLM provider</small><strong>{modelInfo?.llm_provider ?? "groq"}</strong></div>
            <div><small>Primary LLM model</small><strong>{modelInfo?.llm_model ?? "openai/gpt-oss-120b"}</strong></div>
            <div><small>Usable fallback models</small><strong>{modelInfo?.llm_fallback_models?.length ? modelInfo.llm_fallback_models.join(", ") : "qwen/qwen3.8-27b, openai/gpt-oss-20b"}</strong></div>
            <div><small>Groq API key</small><strong>{modelInfo?.llm_configured ? "Configured" : "Key not set"}</strong></div>
          </div>
          <div className="settings-security">
            <strong>Supported E-commerce Connectors</strong>
            <p>{platforms.length ? platforms.map((p) => `${p.display_name} (${p.platform})`).join(" · ") : "Connect backend to view adapters"}</p>
          </div>
        </section>
        <section className="panel-card settings-card">
          <SectionTitle title="Display Preferences" detail="Applied to current workspace session." />
          <label className="preference-row"><span><strong>Compact tables</strong><small>Denser row spacing</small></span><input type="checkbox" checked={compactTables} onChange={(e) => setCompactTables(e.target.checked)} /></label>
          <label className="preference-row"><span><strong>Reduce motion</strong><small>Also respects system preference</small></span><input type="checkbox" checked={reduceMotion} onChange={(e) => setReduceMotion(e.target.checked)} /></label>
        </section>
        <div className="settings-footer"><button className="primary-button" type="submit">Save & reconnect</button><SignOutButton className="secondary-button" /></div>
        {savedNotice && <p className="inline-status" role="status">{savedNotice}</p>}
      </form>
    </>
  );
}

export default function WorkspacePage({ page }: { page: WorkspaceKey }) {
  let content;
  switch (page) {
    case "overview": content = <Overview />; break;
    case "global-intelligence": content = <GlobalIntelligence />; break;
    case "investigation-studio": content = <InvestigationStudio />; break;
    case "escalation-agent": content = <EscalationAgentWorkspace />; break;
    case "grievance-intelligence": content = <GrievanceIntelligence />; break;
    case "analytics-reports": content = <AnalyticsReports />; break;
    case "product-intelligence": content = <ProductIntelligence />; break;
    case "customer-insights": content = <CustomerInsights />; break;
    case "ai-copilot": content = <AICopilot />; break;
    case "audit-trail": content = <AuditTrail />; break;
    case "settings": content = <Settings />; break;
  }
  return <div className="workspace-page"><PageHeader page={page} />{content}</div>;
}
