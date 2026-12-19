"use client";

import { useState } from "react";
import type { InvestigationPublic } from "@/services/api-client";
import {
  classifyInvestigationSource,
  type InvestigationSourceFilter,
} from "./types";

export function InvestigationHistory({
  investigations,
  loading,
  onRefresh,
  onSelectReturn,
}: {
  investigations: InvestigationPublic[];
  loading?: boolean;
  onRefresh?: () => void;
  onSelectReturn?: (returnId: string) => void;
}) {
  const [sourceFilter, setSourceFilter] = useState<InvestigationSourceFilter>("all");

  const counts = investigations.reduce(
    (acc, inv) => {
      const src = classifyInvestigationSource(inv);
      acc[src] += 1;
      return acc;
    },
    { auto: 0, manual: 0 },
  );

  const filtered = investigations.filter((inv) => {
    if (sourceFilter === "all") return true;
    return classifyInvestigationSource(inv) === sourceFilter;
  });

  return (
    <section className="auto-history-card" aria-label="Investigation history">
      <div className="section-title">
        <div>
          <h3>Investigation History</h3>
          <p>Filter organization investigations by automated vs. manual origin</p>
        </div>
        <div className="auto-history-actions">
          <div className="auto-filter-pills" role="group" aria-label="Filter by investigation source">
            <button
              type="button"
              className={sourceFilter === "all" ? "active" : ""}
              onClick={() => setSourceFilter("all")}
            >
              All ({investigations.length})
            </button>
            <button
              type="button"
              className={sourceFilter === "auto" ? "active" : ""}
              onClick={() => setSourceFilter("auto")}
            >
              Auto-investigated ({counts.auto})
            </button>
            <button
              type="button"
              className={sourceFilter === "manual" ? "active" : ""}
              onClick={() => setSourceFilter("manual")}
            >
              Manual ({counts.manual})
            </button>
          </div>
          {onRefresh && (
            <button
              type="button"
              className="secondary-button"
              disabled={loading}
              onClick={onRefresh}
            >
              {loading ? "Refreshing…" : "Refresh"}
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="auto-empty-box">
          <strong>No matching investigations</strong>
          <p>
            {investigations.length === 0
              ? "Run an AI Investigation or Auto Investigation to populate history."
              : "No investigations match the selected filter."}
          </p>
        </div>
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Return ID</th>
                <th>Source</th>
                <th>Status</th>
                <th>Outcome</th>
                <th>Mode</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, 20).map((inv) => {
                const source = classifyInvestigationSource(inv);
                const escRec = inv.latest_report?.escalation_recommended;
                return (
                  <tr key={inv.id}>
                    <td>
                      {onSelectReturn ? (
                        <button
                          type="button"
                          className="case-id-button"
                          onClick={() => onSelectReturn(inv.return_id)}
                        >
                          {inv.return_id}
                        </button>
                      ) : (
                        <strong>{inv.return_id}</strong>
                      )}
                      <small>{inv.id}</small>
                    </td>
                    <td>
                      <span
                        className={`case-status ${
                          source === "auto" ? "status-in-progress" : "status-resolved"
                        }`}
                      >
                        {source === "auto" ? "Auto" : "Manual"}
                      </span>
                    </td>
                    <td>{inv.status}</td>
                    <td>
                      {escRec === true
                        ? "Escalation recommended"
                        : escRec === false
                          ? "Standard review"
                          : "—"}
                    </td>
                    <td>{inv.agent_execution_mode}</td>
                    <td>{new Date(inv.updated_at).toLocaleString()}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
