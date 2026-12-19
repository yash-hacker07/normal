"use client";

import type { AutoInvestigationResultEntry } from "./types";

export function AutoInvestigationResults({
  results,
  onSelectReturn,
}: {
  results: AutoInvestigationResultEntry[];
  onSelectReturn?: (returnId: string) => void;
}) {
  return (
    <section className="auto-results-card" aria-label="Auto investigation results">
      <div className="section-title">
        <div>
          <h3>Auto Investigation Results</h3>
          <p>Completed and failed investigation runs from this session</p>
        </div>
        <span className="preview-chip">{results.length} RUNS</span>
      </div>

      {results.length === 0 ? (
        <div className="auto-empty-box">
          <strong>No automated results yet</strong>
          <p>Click Start Auto Investigation above to run the agent across queued cases.</p>
        </div>
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Return ID</th>
                <th>Outcome</th>
                <th>Status</th>
                <th>Mode / Tools</th>
                <th>Summary</th>
              </tr>
            </thead>
            <tbody>
              {results.map((row) => (
                <tr key={`${row.returnId}-${row.timestamp}`}>
                  <td>
                    {onSelectReturn ? (
                      <button
                        type="button"
                        className="case-id-button"
                        onClick={() => onSelectReturn(row.returnId)}
                      >
                        {row.returnId}
                      </button>
                    ) : (
                      <strong>{row.returnId}</strong>
                    )}
                    <small>{row.investigationId ?? "No ID"}</small>
                  </td>
                  <td>
                    <span
                      className={`case-status ${
                        row.error
                          ? "status-needs-review"
                          : row.escalationRecommended
                            ? "status-needs-review"
                            : "status-resolved"
                      }`}
                    >
                      {row.outcome}
                    </span>
                    <small>
                      {row.humanReviewRequired ? "Human review preserved" : "Review optional"}
                    </small>
                  </td>
                  <td>{row.status}</td>
                  <td>
                    {row.executionMode ?? "—"}
                    <small>
                      {row.toolSteps} tool steps
                      {row.modelUsed ? ` · ${row.modelUsed}` : ""}
                    </small>
                  </td>
                  <td className="auto-summary-cell" title={row.error ?? row.summary}>
                    {row.error ? row.error : row.summary}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
