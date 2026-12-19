"use client";

export type BehaviouralSignalItem = {
  code: string;
  category?: string;
  severity: string;
  description: string;
  value?: unknown;
};

export function BehaviouralSignalPanel({
  signals,
  hasPrediction,
}: {
  signals: BehaviouralSignalItem[];
  hasPrediction: boolean;
}) {
  if (!hasPrediction) {
    return (
      <div className="grievance-exp-empty">
        <strong>Behavioural signals unavailable</strong>
        <p>Run a live complaint prediction to inspect behavioural risk indicators.</p>
      </div>
    );
  }

  if (signals.length === 0) {
    return (
      <div className="grievance-exp-empty">
        <strong>No elevated behavioural risk signals</strong>
        <p>
          The behavioural analyzer evaluated customer tenure, return frequency, and order context and found no risk-increasing indicators.
        </p>
      </div>
    );
  }

  const riskIncreasing = signals.filter(
    (s) => s.severity.toLowerCase() === "high" || s.severity.toLowerCase() === "medium",
  );
  const lowOrMitigating = signals.filter(
    (s) => s.severity.toLowerCase() !== "high" && s.severity.toLowerCase() !== "medium",
  );

  return (
    <div className="grievance-behaviour-wrap">
      <div className="grievance-behaviour-col">
        <h5>Risk-Increasing Signals ({riskIncreasing.length})</h5>
        {riskIncreasing.length === 0 ? (
          <p className="grievance-unavailable-note">None triggered.</p>
        ) : (
          <ul className="grievance-signal-list">
            {riskIncreasing.map((sig) => (
              <li key={sig.code} className="signal-risk">
                <span className="case-status status-needs-review">{sig.severity}</span>
                <div>
                  <strong>{sig.code}</strong>
                  <p>{sig.description}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="grievance-behaviour-col">
        <h5>Low-Impact / Neutral Signals ({lowOrMitigating.length})</h5>
        {lowOrMitigating.length === 0 ? (
          <p className="grievance-unavailable-note">None triggered.</p>
        ) : (
          <ul className="grievance-signal-list">
            {lowOrMitigating.map((sig) => (
              <li key={sig.code} className="signal-safe">
                <span className="case-status status-resolved">{sig.severity}</span>
                <div>
                  <strong>{sig.code}</strong>
                  <p>{sig.description}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
