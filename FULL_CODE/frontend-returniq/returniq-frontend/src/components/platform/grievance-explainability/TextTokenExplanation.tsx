"use client";

import type { PredictionAnalyzeResponse } from "@/services/api-client";

export function TextTokenExplanation({
  complaintText,
  nlpFindings,
}: {
  complaintText: string;
  nlpFindings: PredictionAnalyzeResponse["nlp_findings"] | null;
}) {
  if (!nlpFindings || nlpFindings.nlp_status === "unavailable") {
    return (
      <div className="grievance-exp-empty">
        <strong>Text explanation unavailable</strong>
        <p>No multilingual NLP findings are available for this complaint.</p>
      </div>
    );
  }

  const keyPhrases = nlpFindings.key_phrases ?? [];
  const lowerPhrases = keyPhrases.map((p) => p.toLowerCase());
  const words = complaintText.trim().split(/\s+/).filter(Boolean);

  return (
    <div className="grievance-text-wrap">
      <div className="grievance-meta-grid">
        <div>
          <small>NLP Status</small>
          <strong>{nlpFindings.nlp_status}</strong>
        </div>
        <div>
          <small>Detected Language / Script</small>
          <strong>
            {nlpFindings.detected_language ?? "Unavailable"} / {nlpFindings.script_type ?? "Unavailable"}
          </strong>
        </div>
        <div>
          <small>Inferred Reason Theme</small>
          <strong>{nlpFindings.inferred_reason_theme ?? "Unavailable"}</strong>
        </div>
        <div>
          <small>NLP Risk Score</small>
          <strong>
            {nlpFindings.nlp_risk_score !== null && nlpFindings.nlp_risk_score !== undefined
              ? `${(nlpFindings.nlp_risk_score * 100).toFixed(1)}%`
              : "Unavailable"}
          </strong>
        </div>
      </div>

      <div className="grievance-token-box">
        <div className="grievance-token-head">
          <strong>Submitted Complaint &amp; Highlighted Signal Tokens</strong>
          <small>
            {keyPhrases.length > 0
              ? `${keyPhrases.length} key phrase(s) extracted by NLP`
              : "No key_phrases returned by backend NLP analyzer"}
          </small>
        </div>
        <p className="grievance-token-stream">
          {words.length === 0 ? (
            <span className="grievance-unavailable-note">No complaint text provided.</span>
          ) : (
            words.map((word, idx) => {
              const clean = word.toLowerCase().replace(/[.,!?;:'"()]/g, "");
              const isHighlighted =
                clean.length > 1 &&
                lowerPhrases.some((phrase) => phrase.includes(clean) || clean.includes(phrase));
              return (
                <span
                  key={`${word}-${idx}`}
                  className={isHighlighted ? "grievance-token is-highlighted" : "grievance-token"}
                >
                  {word}{" "}
                </span>
              );
            })
          )}
        </p>
        {keyPhrases.length > 0 && (
          <div className="grievance-phrase-list">
            {keyPhrases.map((phrase) => (
              <span key={phrase} className="preview-chip">
                {phrase}
              </span>
            ))}
          </div>
        )}
      </div>

      {nlpFindings.notes && (
        <p className="grievance-nlp-note">{nlpFindings.notes}</p>
      )}
    </div>
  );
}
