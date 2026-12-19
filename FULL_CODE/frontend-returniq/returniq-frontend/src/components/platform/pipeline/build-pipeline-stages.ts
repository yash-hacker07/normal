import type {
  PipelineExecutionInputs,
  PipelineKeyValue,
  PipelineMetric,
  PipelineRoutingSummary,
  PipelineShapSnapshot,
  PipelineStageData,
  PipelineStageStatus,
} from "./types";

function pct(val: number | null | undefined, digits = 1): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "Unavailable";
  return `${(val * 100).toFixed(digits)}%`;
}

function num(val: unknown, suffix = ""): string {
  if (val === null || val === undefined || val === "") return "Unavailable";
  const parsed = typeof val === "number" ? val : Number(val);
  if (Number.isNaN(parsed)) return "Unavailable";
  return `${parsed}${suffix}`;
}

function strOrUnavailable(val: unknown): PipelineKeyValue["value"] {
  if (val === null || val === undefined || val === "") return "Unavailable";
  return String(val);
}

function kv(label: string, val: unknown): PipelineKeyValue {
  const unavailable = val === null || val === undefined || val === "";
  return {
    label,
    value: unavailable ? "Unavailable" : String(val),
    unavailable,
  };
}

function getNestedRecord(
  obj: Record<string, unknown> | null | undefined,
  key: string,
): Record<string, unknown> | null {
  if (!obj) return null;
  const val = obj[key];
  return val && typeof val === "object" && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

export function buildDecisionRoutingSummary(
  input: PipelineExecutionInputs,
): PipelineRoutingSummary {
  const { caseDetail, prediction, decisionEval, isLoadingCase, isRunningPrediction, isRunningDecision, caseError, predictionError, decisionError } = input;

  const selectedRoute =
    decisionEval?.recommended_action ??
    prediction?.recommended_action ??
    caseDetail?.case.decision ??
    null;

  const actionExpectedCosts =
    decisionEval?.action_expected_costs?.length
      ? decisionEval.action_expected_costs
      : prediction?.action_expected_costs ?? [];

  const expectedCost =
    decisionEval?.expected_cost ?? prediction?.expected_cost ?? null;

  return {
    selectedRoute,
    expectedCost,
    currency: decisionEval?.currency ?? (actionExpectedCosts.length ? "cost_units" : null),
    actionExpectedCosts,
    humanReviewRequired:
      decisionEval?.human_review_required ??
      prediction?.human_review_required ??
      true,
    policyNote:
      decisionEval?.policy_note ??
      prediction?.policy_note ??
      null,
    rationale:
      decisionEval?.rationale ??
      caseDetail?.case.justification ??
      null,
    engineVersion:
      decisionEval?.decision_engine_version ??
      prediction?.decision_engine_version ??
      input.modelInfo?.decision_engine_version ??
      null,
    costMatrixVersion:
      decisionEval?.cost_matrix_version ??
      input.modelInfo?.cost_matrix_version ??
      null,
    isPending: Boolean(isLoadingCase || isRunningPrediction || isRunningDecision),
    errorMessage: decisionError || predictionError || caseError || null,
  };
}

export function buildPipelineStages(
  input: PipelineExecutionInputs,
): PipelineStageData[] {
  const {
    caseDetail,
    prediction,
    decisionEval,
    explanation,
    modelInfo,
    pendingReturnId,
    pendingReasonText,
    isLoadingCase,
    isRunningPrediction,
    isRunningDecision,
    isRunningShap,
    caseError,
    predictionError,
    decisionError,
    shapError,
  } = input;

  const c = caseDetail?.case ?? null;
  const payload = caseDetail?.payload ?? null;
  const reqObj = getNestedRecord(payload, "return_request");
  const custObj = getNestedRecord(payload, "customer");
  const orderObj = getNestedRecord(payload, "order");
  const itemObj = getNestedRecord(payload, "order_item");
  const prodObj = getNestedRecord(payload, "product");

  const hasAnyRecord = Boolean(c || payload || prediction);
  const isFetchingOrRunning = Boolean(isLoadingCase || isRunningPrediction);
  const topError = predictionError || caseError || null;

  const probs =
    prediction?.class_probabilities ??
    caseDetail?.live_probabilities ??
    (c
      ? {
          abusive: c.prob_abusive,
          genuine_quality: c.prob_genuine_quality,
          genuine_fit: c.prob_genuine_fit,
          genuine_wrong_item: c.prob_genuine_wrong_item,
        }
      : null);

  const predictedClass =
    prediction?.predicted_class ?? c?.predicted_class ?? null;

  const analyzedAt = prediction?.analyzed_at ?? null;
  const requestTimestamp =
    (reqObj?.requested_at ? String(reqObj.requested_at) : null) ??
    c?.return_request_date ??
    null;

  const resolvedModelVersion =
    prediction?.model_version ?? modelInfo?.model_version ?? null;

  // Stage 1: Return Request Received
  const s1Status: PipelineStageStatus = caseError
    ? "failed"
    : predictionError && !hasAnyRecord
      ? "failed"
      : isLoadingCase
        ? "processing"
        : hasAnyRecord
          ? "completed"
          : "pending";

  const stage1: PipelineStageData = {
    id: "return_request_received",
    stepNumber: 1,
    name: "Return Request Received",
    shortLabel: "Request",
    description:
      "Ingests the return claim, order metadata, item pricing, and customer-submitted return reason.",
    status: s1Status,
    availability: s1Status === "failed" ? "failed" : hasAnyRecord ? "available" : "unavailable",
    availabilityNote:
      !hasAnyRecord && s1Status === "pending"
        ? "Select a return case or submit a live return to inspect pipeline execution."
        : undefined,
    timestamp: requestTimestamp,
    timestampLabel: requestTimestamp ? "Return requested_at" : undefined,
    summaryLine: hasAnyRecord
      ? `${c?.return_id ?? pendingReturnId ?? "Live claim"} · ${c?.category ?? strOrUnavailable(prodObj?.category)}`
      : s1Status === "processing"
        ? "Loading return payload…"
        : s1Status === "failed"
          ? "Failed to load return request"
          : "Awaiting return selection",
    inputs: [
      kv("Return ID", c?.return_id ?? pendingReturnId),
      kv("Order ID", c?.order_id ?? orderObj?.order_id),
      kv("Customer ID", c?.customer_id ?? custObj?.customer_id),
      kv("Product ID", c?.product_id ?? prodObj?.product_id),
    ],
    outputs: [
      kv("Category / Sub-category", c ? `${c.category} / ${c.sub_category}` : prodObj?.category),
      kv("Item Price (INR)", c ? `₹${Math.round(c.item_price_inr).toLocaleString()}` : itemObj?.unit_price),
      kv("Payment Method", c?.payment_method ?? orderObj?.payment_method),
      kv("Fulfilment Centre", c?.fulfilment_centre ?? reqObj?.fulfilment_centre),
      kv("Customer Reason", c?.customer_reason ?? reqObj?.reason_text ?? pendingReasonText),
    ],
    metrics: [],
    errorMessage: caseError ?? undefined,
  };

  // Stage 2: Input Validation & Preprocessing
  const hasPreprocessedData = Boolean(c || payload || prediction);
  const s2Status: PipelineStageStatus = topError && !hasPreprocessedData
    ? "failed"
    : isFetchingOrRunning && !hasPreprocessedData
      ? "processing"
      : hasPreprocessedData
        ? "completed"
        : "pending";

  const stage2: PipelineStageData = {
    id: "input_validation_preprocessing",
    stepNumber: 2,
    name: "Input Validation & Preprocessing",
    shortLabel: "Preprocess",
    description:
      "Validates schema constraints, normalizes dates, computes delivery intervals, and cleans multilingual return text.",
    status: s2Status,
    availability:
      s2Status === "failed"
        ? "failed"
        : hasPreprocessedData
          ? analyzedAt
            ? "available"
            : "partial"
          : "unavailable",
    availabilityNote:
      hasPreprocessedData && !analyzedAt
        ? "Preprocessed fields are present from the workspace payload; per-stage execution timestamp is only returned when running live POST /api/v1/predictions/analyze."
        : undefined,
    timestamp: analyzedAt,
    timestampLabel: analyzedAt ? "Live pipeline analyzed_at" : undefined,
    summaryLine: hasPreprocessedData
      ? `${num(c?.days_since_delivery ?? reqObj?.days_since_delivery, "d")} post-delivery · ${num(c?.delivery_days ?? orderObj?.delivery_days, "d")} transit`
      : s2Status === "processing"
        ? "Validating & normalizing payload…"
        : s2Status === "failed"
          ? "Validation failed"
          : "Waiting for request",
    inputs: [
      kv("Order Date", c?.order_date ?? orderObj?.order_placed_at),
      kv("Delivery Date", c?.delivery_date ?? orderObj?.delivered_at),
      kv("Return Request Date", requestTimestamp),
      kv("Size Ordered", c?.size_ordered ?? itemObj?.size_ordered),
    ],
    outputs: [
      kv("Days Since Delivery", c?.days_since_delivery ?? reqObj?.days_since_delivery),
      kv("Delivery Transit Days", c?.delivery_days ?? orderObj?.delivery_days),
      kv("Items in Order", c?.items_in_order ?? orderObj?.items_in_order),
      kv("Discount (%)", c?.discount_pct ?? orderObj?.discount_pct),
    ],
    metrics: [],
    errorMessage: topError && !hasPreprocessedData ? topError : undefined,
  };

  // Stage 3: Feature Engineering
  const featureCount = modelInfo?.feature_names?.length ?? null;
  const hasFeatureOutputs = Boolean(
    c?.size_chart_mean_dev_cm !== undefined || probs || prediction,
  );
  const s3Status: PipelineStageStatus = topError && !hasFeatureOutputs
    ? "failed"
    : isFetchingOrRunning && !hasFeatureOutputs
      ? "processing"
      : hasFeatureOutputs
        ? prediction?.is_mock
          ? "skipped"
          : "completed"
        : "pending";

  const stage3: PipelineStageData = {
    id: "feature_engineering",
    stepNumber: 3,
    name: "Feature Engineering",
    shortLabel: "Features",
    description:
      "Constructs causal numeric, categorical, temporal, and size-chart measurement deviation features.",
    status: s3Status,
    availability:
      s3Status === "failed"
        ? "failed"
        : hasFeatureOutputs
          ? "available"
          : "unavailable",
    availabilityNote:
      s3Status === "skipped"
        ? "Runtime is in mock_development mode; trained R2 feature pipeline was not executed."
        : undefined,
    timestamp: analyzedAt,
    timestampLabel: analyzedAt ? "Live pipeline analyzed_at" : undefined,
    summaryLine: hasFeatureOutputs
      ? `${featureCount ? `${featureCount} features` : "Causal features"} · Size dev ${c?.size_chart_mean_dev_cm !== undefined && c?.size_chart_mean_dev_cm !== null ? `${c.size_chart_mean_dev_cm} cm` : "N/A"}`
      : s3Status === "processing"
        ? "Building feature vector…"
        : "Waiting for preprocessing",
    inputs: [
      kv("Category / Brand", c ? `${c.category}${c.brand ? ` · ${c.brand}` : ""}` : prodObj?.category),
      kv("Fabric / Fit Type", c ? `${c.fabric || "—"} / ${c.fit_type || "—"}` : undefined),
      kv("Size Ordered", c?.size_ordered ?? itemObj?.size_ordered),
    ],
    outputs: [
      kv("Model Feature Count", featureCount !== null ? `${featureCount} model features` : undefined),
      kv(
        "Size-Chart Mean Deviation",
        c?.size_chart_mean_dev_cm !== undefined && c?.size_chart_mean_dev_cm !== null
          ? `${c.size_chart_mean_dev_cm} cm`
          : undefined,
      ),
      kv("Model Version", resolvedModelVersion),
    ],
    metrics: [],
    errorMessage: topError && !hasFeatureOutputs ? topError : undefined,
  };

  // Stage 4: ML Classification (CatBoost)
  const mlNotLoaded =
    prediction?.prediction_status === "model_not_loaded" ||
    modelInfo?.model_status === "model_not_loaded";
  const s4Status: PipelineStageStatus = predictionError
    ? "failed"
    : isRunningPrediction || (isLoadingCase && !probs)
      ? "processing"
      : mlNotLoaded
        ? "skipped"
        : probs && predictedClass
          ? "completed"
          : caseError
            ? "failed"
            : "pending";

  const s4Metrics: PipelineMetric[] = probs
    ? [
        { label: "Predicted Class", value: predictedClass ?? "Unavailable" },
        {
          label: "P(abusive)",
          value: pct(probs.abusive),
          tone: probs.abusive >= 0.4167 ? "risk" : "safe",
        },
        { label: "P(genuine_fit)", value: pct(probs.genuine_fit) },
        { label: "P(genuine_quality)", value: pct(probs.genuine_quality) },
        { label: "P(genuine_wrong_item)", value: pct(probs.genuine_wrong_item) },
      ]
    : [];

  const stage4: PipelineStageData = {
    id: "ml_classification",
    stepNumber: 4,
    name: "ML Classification (CatBoost)",
    shortLabel: "CatBoost",
    description:
      "Multi-class CatBoost gradient boosted decision trees predicting abusive vs. genuine grievance classes.",
    status: s4Status,
    availability:
      s4Status === "failed"
        ? "failed"
        : probs
          ? "available"
          : "unavailable",
    availabilityNote: mlNotLoaded
      ? "CatBoost artifact is not loaded; classification skipped."
      : undefined,
    timestamp: analyzedAt,
    timestampLabel: analyzedAt ? "Live pipeline analyzed_at" : undefined,
    summaryLine: probs
      ? `${predictedClass ?? "Classified"} · P(abusive) ${pct(probs.abusive)}`
      : s4Status === "processing"
        ? "Scoring CatBoost ensemble…"
        : s4Status === "failed"
          ? "Classification failed"
          : "Waiting for features",
    inputs: [
      kv("Classifier", modelInfo?.is_trained || c ? "CatBoost MultiClass" : undefined),
      kv("Model Version", resolvedModelVersion),
      kv("Classes", modelInfo?.classes?.join(", ") || "abusive, genuine_quality, genuine_fit, genuine_wrong_item"),
    ],
    outputs: [
      kv("Top Predicted Class", predictedClass),
      kv("Prediction Status", prediction?.prediction_status ?? (c ? modelInfo?.model_status ?? "trained" : undefined)),
      kv("P(genuine_fit)", probs ? pct(probs.genuine_fit, 2) : undefined),
      kv("P(genuine_quality)", probs ? pct(probs.genuine_quality, 2) : undefined),
      kv("P(genuine_wrong_item)", probs ? pct(probs.genuine_wrong_item, 2) : undefined),
      kv("P(abusive)", probs ? pct(probs.abusive, 2) : undefined),
    ],
    metrics: s4Metrics,
    errorMessage: predictionError ?? (caseError && !probs ? caseError : undefined),
  };

  // Stage 5: Multilingual NLP Analysis
  const nlp = prediction?.nlp_findings ?? null;
  const nlpSkipped =
    nlp !== null &&
    (nlp.nlp_status === "model_not_loaded" || nlp.nlp_status === "unavailable");
  const s5Status: PipelineStageStatus = predictionError
    ? "failed"
    : isRunningPrediction || (isLoadingCase && !hasAnyRecord)
      ? "processing"
      : nlpSkipped
        ? "skipped"
        : nlp
          ? "completed"
          : c
            ? "completed"
            : caseError
              ? "failed"
              : "pending";

  const nlpMetrics: PipelineMetric[] = nlp
    ? [
        { label: "NLP Status", value: nlp.nlp_status },
        { label: "Detected Language", value: nlp.detected_language ?? "Unavailable" },
        { label: "Inferred Theme", value: nlp.inferred_reason_theme ?? "Unavailable" },
        {
          label: "NLP Risk Score",
          value: pct(nlp.nlp_risk_score),
          tone: (nlp.nlp_risk_score ?? 0) >= 0.5 ? "risk" : "default",
        },
      ]
    : [];

  const stage5: PipelineStageData = {
    id: "multilingual_nlp",
    stepNumber: 5,
    name: "Multilingual NLP Analysis",
    shortLabel: "NLP",
    description:
      "Analyzes English, Hinglish, and Hindi complaint text with multilingual TF-IDF + LogisticRegression risk signals.",
    status: s5Status,
    availability:
      s5Status === "failed"
        ? "failed"
        : nlp
          ? "available"
          : c
            ? "partial"
            : "unavailable",
    availabilityNote:
      !nlp && c
        ? "The workspace case snapshot scores text on the backend but does not return detailed NLP token/language fields. Click \"Run Live Pipeline\" to retrieve full nlp_findings from POST /api/v1/predictions/analyze."
        : nlpSkipped
          ? nlp?.notes ?? "NLP analyzer reported model_not_loaded / unavailable."
          : undefined,
    timestamp: analyzedAt,
    timestampLabel: analyzedAt ? "Live pipeline analyzed_at" : undefined,
    summaryLine: nlp
      ? `${nlp.detected_language ?? "Text"} · ${nlp.inferred_reason_theme ?? nlp.nlp_status}`
      : c
        ? `Reason text scored (${modelInfo?.nlp_model_name ?? "multilingual NLP"})`
        : s5Status === "processing"
          ? "Analyzing complaint text…"
          : "Waiting for text input",
    inputs: [
      kv("Customer Reason", c?.customer_reason ?? reqObj?.reason_text ?? pendingReasonText),
      kv("NLP Model", nlp?.model_name ?? modelInfo?.nlp_model_name),
    ],
    outputs: nlp
      ? [
          kv("NLP Status", nlp.nlp_status),
          kv("Detected Language", nlp.detected_language),
          kv("Script Type", nlp.script_type),
          kv("Word / Char Count", `${nlp.word_count} words / ${nlp.text_length} chars`),
          kv("Inferred Reason Theme", nlp.inferred_reason_theme),
          kv("Reason Consistency", nlp.reason_code_consistency),
          kv("NLP Risk Score", pct(nlp.nlp_risk_score, 2)),
          kv("Notes", nlp.notes),
        ]
      : [
          kv("NLP Status", modelInfo?.nlp_status),
          kv("Detailed NLP Findings", "Unavailable in case snapshot — run live pipeline for token breakdown"),
        ],
    metrics: nlpMetrics,
    errorMessage: predictionError ?? undefined,
  };

  // Stage 6: Customer Behaviour Analysis
  const indicators =
    prediction?.risk_indicators ?? caseDetail?.behavioural_indicators ?? null;
  const hasBehaviourData = Boolean(indicators !== null || c);
  const s6Status: PipelineStageStatus = predictionError && !hasBehaviourData
    ? "failed"
    : isFetchingOrRunning && !hasBehaviourData
      ? "processing"
      : indicators !== null
        ? "completed"
        : caseError
          ? "failed"
          : "pending";

  const stage6: PipelineStageData = {
    id: "customer_behaviour",
    stepNumber: 6,
    name: "Customer Behaviour Analysis",
    shortLabel: "Behaviour",
    description:
      "Evaluates customer tenure, historical return rate, order frequency, and non-punitive behavioural indicators.",
    status: s6Status,
    availability:
      s6Status === "failed"
        ? "failed"
        : indicators !== null
          ? "available"
          : "unavailable",
    timestamp: analyzedAt,
    timestampLabel: analyzedAt ? "Live pipeline analyzed_at" : undefined,
    summaryLine:
      indicators !== null
        ? `${indicators.length} indicator${indicators.length === 1 ? "" : "s"} · Prior orders ${c?.prior_orders_count ?? custObj?.total_orders_count ?? "—"}`
        : s6Status === "processing"
          ? "Evaluating customer history…"
          : "Waiting for customer record",
    inputs: [
      kv("Customer ID", c?.customer_id ?? custObj?.customer_id),
      kv("Customer Tenure (days)", c?.customer_tenure_days),
      kv("Prior Orders Count", c?.prior_orders_count ?? custObj?.total_orders_count),
      kv(
        "Prior Return Rate",
        c?.prior_return_rate !== null && c?.prior_return_rate !== undefined
          ? pct(c.prior_return_rate, 1)
          : undefined,
      ),
      kv("City Tier", c?.city_tier ?? custObj?.city_tier),
    ],
    outputs: [
      kv(
        "Triggered Indicators",
        indicators !== null ? `${indicators.length} signal(s) detected` : undefined,
      ),
    ],
    indicators: indicators
      ? indicators.map((ind) => ({
          code: ind.code,
          severity: ind.severity,
          description: ind.description,
        }))
      : [],
    metrics:
      indicators !== null
        ? [
            {
              label: "Indicators",
              value: String(indicators.length),
              tone: indicators.length > 0 ? "risk" : "safe",
            },
            {
              label: "Prior Return Rate",
              value:
                c?.prior_return_rate !== null && c?.prior_return_rate !== undefined
                  ? pct(c.prior_return_rate)
                  : "Unavailable",
            },
          ]
        : [],
    errorMessage: predictionError && !hasBehaviourData ? predictionError : undefined,
  };

  // Stage 7: Probability Calibration & Risk Fusion
  const calibratedConfidence =
    prediction?.confidence ?? c?.confidence ?? probs?.abusive ?? null;
  const s7Status: PipelineStageStatus = predictionError
    ? "failed"
    : isRunningPrediction || (isLoadingCase && !probs)
      ? "processing"
      : prediction?.is_mock
        ? "skipped"
        : probs
          ? "completed"
          : caseError
            ? "failed"
            : "pending";

  const stage7: PipelineStageData = {
    id: "probability_calibration",
    stepNumber: 7,
    name: "Probability Calibration & Risk Fusion",
    shortLabel: "Calibration",
    description:
      "Applies probability calibration and fuses ML, NLP, and behavioural risk signals into calibrated class probabilities.",
    status: s7Status,
    availability:
      s7Status === "failed"
        ? "failed"
        : probs
          ? "available"
          : "unavailable",
    timestamp: analyzedAt,
    timestampLabel: analyzedAt ? "Live pipeline analyzed_at" : undefined,
    summaryLine:
      calibratedConfidence !== null
        ? `Calibrated P(abusive) ${pct(calibratedConfidence, 2)}${modelInfo?.calibration_method ? ` (${modelInfo.calibration_method})` : ""}`
        : s7Status === "processing"
          ? "Calibrating probabilities…"
          : "Waiting for ML + NLP + Behaviour",
    inputs: [
      kv("Calibration Method", modelInfo?.calibration_method),
      kv(
        "Calibrator Loaded",
        modelInfo && modelInfo.calibrator_exists !== undefined
          ? modelInfo.calibrator_exists
            ? "Yes"
            : "No"
          : undefined,
      ),
    ],
    outputs: [
      kv("Calibrated P(abusive)", probs ? pct(probs.abusive, 2) : undefined),
      kv("Calibrated P(genuine_fit)", probs ? pct(probs.genuine_fit, 2) : undefined),
      kv("Calibrated P(genuine_quality)", probs ? pct(probs.genuine_quality, 2) : undefined),
      kv("Calibrated P(genuine_wrong_item)", probs ? pct(probs.genuine_wrong_item, 2) : undefined),
      kv("Overall Confidence", calibratedConfidence !== null ? pct(calibratedConfidence, 2) : undefined),
    ],
    metrics:
      calibratedConfidence !== null
        ? [
            {
              label: "Calibrated P(abusive)",
              value: pct(calibratedConfidence, 2),
              tone: calibratedConfidence >= 0.4167 ? "risk" : "safe",
            },
            {
              label: "Calibration Method",
              value: modelInfo?.calibration_method ?? "Configured on backend",
            },
          ]
        : [],
    errorMessage: predictionError ?? (caseError && !probs ? caseError : undefined),
  };

  // Stage 8: SHAP Explainability
  const activeShapRaw =
    explanation?.explanations ??
    prediction?.shap_explanations ??
    caseDetail?.shap_abusive ??
    caseDetail?.shap_predicted ??
    null;

  const shapSnapshot: PipelineShapSnapshot | null = activeShapRaw
    ? {
        explanationStatus: activeShapRaw.explanation_status,
        targetClass: activeShapRaw.target_class ?? "abusive",
        baseValue: activeShapRaw.base_value ?? null,
        summary: activeShapRaw.summary,
        topFeatures: activeShapRaw.top_features ?? [],
        isMock: activeShapRaw.is_mock,
      }
    : null;

  const shapUnavailableStatus =
    shapSnapshot !== null &&
    (shapSnapshot.explanationStatus === "unavailable" ||
      shapSnapshot.explanationStatus === "not_computed");

  const s8Status: PipelineStageStatus = shapError || (predictionError && !shapSnapshot)
    ? "failed"
    : isRunningShap || isRunningPrediction || (isLoadingCase && !shapSnapshot)
      ? "processing"
      : shapUnavailableStatus
        ? "skipped"
        : shapSnapshot
          ? "completed"
          : caseError
            ? "failed"
            : "pending";

  const shapTimestamp = explanation?.generated_at ?? analyzedAt ?? null;
  const topShapDriver = shapSnapshot?.topFeatures[0] ?? null;

  const stage8: PipelineStageData = {
    id: "shap_explainability",
    stepNumber: 8,
    name: "SHAP Explainability",
    shortLabel: "SHAP",
    description:
      "Computes live TreeSHAP feature attributions showing which signals increased or decreased abuse risk.",
    status: s8Status,
    availability:
      s8Status === "failed"
        ? "failed"
        : shapSnapshot && !shapUnavailableStatus
          ? "available"
          : "unavailable",
    availabilityNote: shapUnavailableStatus
      ? shapSnapshot?.summary || "SHAP attributions were not computed for this prediction."
      : undefined,
    timestamp: shapTimestamp,
    timestampLabel: explanation?.generated_at
      ? "SHAP generated_at"
      : analyzedAt
        ? "Live pipeline analyzed_at"
        : undefined,
    summaryLine:
      shapSnapshot && !shapUnavailableStatus
        ? `${shapSnapshot.topFeatures.length} drivers · Top: ${topShapDriver ? `${topShapDriver.feature} (${topShapDriver.shap_value >= 0 ? "+" : ""}${topShapDriver.shap_value.toFixed(3)})` : "computed"}`
        : s8Status === "processing"
          ? "Computing TreeSHAP attributions…"
          : s8Status === "failed"
            ? "SHAP computation failed"
            : "Waiting for model output",
    inputs: [
      kv("Target Class", shapSnapshot?.targetClass),
      kv("Base Value", shapSnapshot?.baseValue !== null && shapSnapshot?.baseValue !== undefined ? shapSnapshot.baseValue.toFixed(4) : undefined),
    ],
    outputs: [
      kv("Explanation Status", shapSnapshot?.explanationStatus),
      kv("Top Feature Count", shapSnapshot ? String(shapSnapshot.topFeatures.length) : undefined),
      kv("Summary", shapSnapshot?.summary),
    ],
    metrics:
      shapSnapshot && !shapUnavailableStatus
        ? [
            { label: "Status", value: shapSnapshot.explanationStatus },
            { label: "Target Class", value: shapSnapshot.targetClass ?? "abusive" },
            {
              label: "Base Value",
              value:
                shapSnapshot.baseValue !== null && shapSnapshot.baseValue !== undefined
                  ? shapSnapshot.baseValue.toFixed(4)
                  : "Unavailable",
            },
          ]
        : [],
    shapSnapshot,
    errorMessage: shapError ?? (predictionError && !shapSnapshot ? predictionError : undefined),
  };

  // Stage 9: Cost-Sensitive Decision Engine
  const routing = buildDecisionRoutingSummary(input);
  const hasDecisionEval = Boolean(
    decisionEval || (prediction?.recommended_action && prediction.action_expected_costs?.length),
  );
  const s9Status: PipelineStageStatus = decisionError || (predictionError && !hasDecisionEval)
    ? "failed"
    : isRunningDecision || isRunningPrediction
      ? "processing"
      : hasDecisionEval
        ? "completed"
        : c?.decision
          ? "completed"
          : caseError
            ? "failed"
            : "pending";

  const stage9: PipelineStageData = {
    id: "cost_decision_engine",
    stepNumber: 9,
    name: "Cost-Sensitive Decision Engine",
    shortLabel: "Cost Engine",
    description:
      "Minimizes expected business & customer-friction cost across auto_approve, inspect, and escalate under the 10:1 asymmetry matrix.",
    status: s9Status,
    availability:
      s9Status === "failed"
        ? "failed"
        : hasDecisionEval
          ? "available"
          : c?.decision
            ? "partial"
            : "unavailable",
    availabilityNote:
      !hasDecisionEval && c?.decision
        ? "Decision action is available from the scored case snapshot; awaiting standalone expected-cost breakdown from POST /api/v1/decisions/evaluate."
        : undefined,
    timestamp: analyzedAt,
    timestampLabel: analyzedAt ? "Live pipeline analyzed_at" : undefined,
    summaryLine: routing.selectedRoute
      ? `${routing.selectedRoute}${routing.expectedCost !== null ? ` · E[cost] ${routing.expectedCost.toFixed(4)}` : ""}`
      : s9Status === "processing"
        ? "Evaluating cost matrix…"
        : s9Status === "failed"
          ? "Decision evaluation failed"
          : "Waiting for calibrated probabilities",
    inputs: [
      kv("P(abusive)", probs ? pct(probs.abusive, 2) : undefined),
      kv("Cost Matrix Version", routing.costMatrixVersion),
      kv("Decision Engine Version", routing.engineVersion),
    ],
    outputs: [
      kv("Recommended Action", routing.selectedRoute),
      kv(
        "Minimum Expected Cost",
        routing.expectedCost !== null ? routing.expectedCost.toFixed(4) : undefined,
      ),
      ...routing.actionExpectedCosts.map((cItem) =>
        kv(`E[cost | ${cItem.action}]`, cItem.expected_cost.toFixed(4)),
      ),
      kv("Rationale", routing.rationale),
    ],
    metrics: routing.actionExpectedCosts.map((item) => ({
      label: item.action,
      value: item.expected_cost.toFixed(4),
      tone: item.action === routing.selectedRoute ? "safe" : "default",
    })),
    errorMessage: decisionError ?? (predictionError && !hasDecisionEval ? predictionError : undefined),
  };

  // Stage 10: Final Decision Routing
  const latestInv = caseDetail?.investigations?.[0] as Record<string, unknown> | undefined;
  const latestAudit = caseDetail?.audit_history?.[0] as Record<string, unknown> | undefined;
  const routingTimestamp =
    (latestAudit?.created_at ? String(latestAudit.created_at) : null) ??
    (latestInv?.completed_at ? String(latestInv.completed_at) : null) ??
    analyzedAt ??
    null;

  const s10Status: PipelineStageStatus = routing.errorMessage && !routing.selectedRoute
    ? "failed"
    : routing.isPending
      ? "processing"
      : routing.selectedRoute
        ? "completed"
        : "pending";

  const stage10: PipelineStageData = {
    id: "final_decision_routing",
    stepNumber: 10,
    name: "Final Decision Routing",
    shortLabel: "Routing",
    description:
      "Routes the return to auto_approve, inspect, or escalate while preserving human review and never auto-rejecting customers.",
    status: s10Status,
    availability:
      s10Status === "failed"
        ? "failed"
        : routing.selectedRoute
          ? "available"
          : "unavailable",
    timestamp: routingTimestamp,
    timestampLabel: latestAudit?.created_at
      ? "Latest audit event"
      : latestInv?.completed_at
        ? "Latest investigation completed_at"
        : analyzedAt
          ? "Live pipeline analyzed_at"
          : undefined,
    summaryLine: routing.selectedRoute
      ? `Routed to ${routing.selectedRoute} · Human review preserved`
      : s10Status === "processing"
        ? "Resolving final route…"
        : s10Status === "failed"
          ? "Routing failed"
          : "Waiting for cost engine",
    inputs: [
      kv("Selected Route", routing.selectedRoute),
      kv("Human Review Required", routing.selectedRoute ? (routing.humanReviewRequired ? "Yes (Mandatory)" : "No") : undefined),
    ],
    outputs: [
      kv("Final Queue", routing.selectedRoute),
      kv("Policy Guardrail", routing.policyNote ?? "Human review required — no automatic customer rejection."),
      kv("Logged Investigations", caseDetail ? String(caseDetail.investigations.length) : undefined),
      kv("Audit Events", caseDetail ? String(caseDetail.audit_history.length) : undefined),
    ],
    metrics: routing.selectedRoute
      ? [
          {
            label: "Selected Route",
            value: routing.selectedRoute,
            tone: routing.selectedRoute === "escalate" ? "risk" : routing.selectedRoute === "auto_approve" ? "safe" : "default",
          },
          {
            label: "Auto-Rejection",
            value: "Disabled (Human Review Preserved)",
            tone: "safe",
          },
        ]
      : [],
    errorMessage: routing.errorMessage && !routing.selectedRoute ? routing.errorMessage : undefined,
  };

  return [
    stage1,
    stage2,
    stage3,
    stage4,
    stage5,
    stage6,
    stage7,
    stage8,
    stage9,
    stage10,
  ];
}
