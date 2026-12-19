"use client";

import type {
  AdaptiveEvidenceResponse,
  EvidenceChainResponse,
} from "@/services/api-client";

const CATEGORY_LABELS: Record<string, string> = {
  product_photo: "Product photo",
  packaging_photo: "Packaging photo",
  delivery_record: "Delivery record",
  carrier_pod: "Carrier proof of delivery",
  warehouse_inspection: "Warehouse inspection",
  serial_verification: "Serial verification",
  unboxing_video: "Unboxing video",
  invoice_copy: "Invoice copy",
};

function formatEvidenceCategory(raw: string): string {
  return CATEGORY_LABELS[raw] ?? raw.replace(/_/g, " ");
}

function mapInspectionStatus(outcome: string): { label: string; cls: string } {
  const low = outcome.toLowerCase();
  if (low === "verified" || low === "passed" || low === "authentic") {
    return { label: "Verified", cls: "esc-ev-verified" };
  }
  if (low === "failed" || low === "tampered" || low === "mismatch") {
    return { label: "Missing / Mismatch", cls: "esc-ev-missing" };
  }
  return { label: "Submitted", cls: "esc-ev-submitted" };
}

export function EvidenceReviewPanel({
  evidenceChain,
  adaptiveEvidence,
  loading,
}: {
  evidenceChain: EvidenceChainResponse | null;
  adaptiveEvidence: AdaptiveEvidenceResponse | null;
  loading: boolean;
}) {
  const records = evidenceChain?.evidence_records ?? [];
  const requests = evidenceChain?.evidence_requests ?? [];
  const recommendations = adaptiveEvidence?.recommendations ?? [];

  return (
    <section className="esc-panel" aria-label="Evidence Review">
      <div className="esc-panel-head">
        <div>
          <span className="pipeline-details-kicker">CHAIN OF CUSTODY &amp; ADAPTIVE REQUESTS</span>
          <h3>Evidence Review</h3>
        </div>
        <span className="preview-chip">
          {records.length} RECEIVED · {requests.length} REQUESTED
        </span>
      </div>

      {loading && !evidenceChain && !adaptiveEvidence ? (
        <div className="esc-empty-box">
          <strong>Loading evidence chain…</strong>
        </div>
      ) : (
        <div className="esc-evidence-grid">
          <div className="esc-evidence-col">
            <h4>Received &amp; Verified Evidence ({records.length})</h4>
            {records.length === 0 ? (
              <p className="esc-muted">No evidence records submitted for this return yet.</p>
            ) : (
              <ul className="esc-evidence-list">
                {records.map((rec) => {
                  const st = mapInspectionStatus(rec.inspection_outcome);
                  return (
                    <li key={rec.id}>
                      <div className="esc-ev-top">
                        <strong>{formatEvidenceCategory(rec.evidence_type)}</strong>
                        <span className={`esc-ev-badge ${st.cls}`}>{st.label}</span>
                      </div>
                      <p>{rec.title}</p>
                      <small>
                        Source: {rec.source} · Captured {new Date(rec.captured_at).toLocaleString()}
                      </small>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="esc-evidence-col">
            <h4>
              Requested &amp; Recommended Evidence ({requests.length + recommendations.filter((r) => !r.already_collected).length})
            </h4>
            {requests.length === 0 && recommendations.length === 0 ? (
              <p className="esc-muted">No adaptive evidence requests recorded.</p>
            ) : (
              <ul className="esc-evidence-list">
                {requests.map((req) => (
                  <li key={req.id}>
                    <div className="esc-ev-top">
                      <strong>{formatEvidenceCategory(req.evidence_type)}</strong>
                      <span
                        className={`esc-ev-badge ${
                          req.status === "fulfilled"
                            ? "esc-ev-verified"
                            : req.status === "expired"
                              ? "esc-ev-missing"
                              : "esc-ev-pending"
                        }`}
                      >
                        {req.status === "fulfilled"
                          ? "Submitted"
                          : req.status === "expired"
                            ? "Missing"
                            : "Pending"}
                      </span>
                    </div>
                    <p>{req.instructions}</p>
                    <small>Priority: {req.priority} · {req.rationale}</small>
                  </li>
                ))}
                {recommendations
                  .filter((rec) => !rec.already_collected)
                  .map((rec) => (
                    <li key={`rec-${rec.evidence_type}`}>
                      <div className="esc-ev-top">
                        <strong>{formatEvidenceCategory(rec.evidence_type)}</strong>
                        <span className="esc-ev-badge esc-ev-missing">Missing (Recommended)</span>
                      </div>
                      <p>{rec.instructions}</p>
                      <small>Priority: {rec.priority} · {rec.rationale}</small>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
