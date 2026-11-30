"use client";

import { useState } from "react";
import { useAppData } from "@/components/app-provider";
import { getStats } from "@/lib/stats";

type BreakdownRow = { id: string; name: string; count: number };

function Breakdown({
  id,
  title,
  rows,
}: {
  id: string;
  title: string;
  rows: readonly BreakdownRow[];
}) {
  const maximum = rows.reduce((largest, row) => Math.max(largest, row.count), 1);

  return (
    <section className="surface stats-breakdown" aria-labelledby={id}>
      <h2 id={id} className="section-heading">
        {title}
      </h2>
      {rows.length ? (
        <ul className="stats-bar-list">
          {rows.map((row) => (
            <li key={row.id}>
              <div className="stats-bar-label">
                <span>{row.name}</span>
                <span className="tabular">
                  <strong>{row.count}</strong> 件
                </span>
              </div>
              <div className="stats-bar-track" aria-hidden="true">
                <div
                  className="stats-bar-fill"
                  style={{ width: (row.count / maximum) * 100 + "%" }}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty-state">この期間に該当する受領記録はありません。</p>
      )}
    </section>
  );
}

export function StatsScreen() {
  const { data } = useAppData();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  if (!data) return <p className="empty-state">データを読み込んでいます。</p>;

  const invalidRange = Boolean(from && to && from > to);
  const stats = invalidRange
    ? null
    : getStats(data, { from: from || undefined, to: to || undefined });
  const rangeLabel = from || to ? (from || "初日") + " ～ " + (to || "最終日") : "全期間";

  return (
    <div className="stack">
      <section className="surface stats-range" aria-labelledby="stats-period-title">
        <div className="secondary-section-header">
          <h2 id="stats-period-title" className="section-heading">
            集計期間
          </h2>
          <button
            className="button button-secondary"
            type="button"
            disabled={!from && !to}
            onClick={() => {
              setFrom("");
              setTo("");
            }}
          >
            全期間に戻す
          </button>
        </div>
        <div className="form-grid">
          <label className="field">
            <span>開始日</span>
            <input
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              aria-invalid={invalidRange}
              aria-describedby={invalidRange ? "stats-period-error" : undefined}
            />
          </label>
          <label className="field">
            <span>終了日</span>
            <input
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              aria-invalid={invalidRange}
              aria-describedby={invalidRange ? "stats-period-error" : undefined}
            />
          </label>
        </div>
        {invalidRange && (
          <p id="stats-period-error" className="notice notice-error" role="alert">
            終了日は開始日以降を指定してください。
          </p>
        )}
      </section>
      {stats && (
        <>
          <section className="surface stats-overview" aria-labelledby="stats-overview-title">
            <div className="secondary-section-header">
              <h2 id="stats-overview-title" className="section-heading">
                受領の状況
              </h2>
              <p className="muted tabular">{rangeLabel}</p>
            </div>
            <dl className="stats-totals" aria-live="polite">
              <div>
                <dt>受領記録</dt>
                <dd className="tabular">
                  <strong>{stats.total}</strong> 件
                </dd>
              </div>
              <div>
                <dt>未渡し</dt>
                <dd className="tabular">
                  <strong>{stats.undelivered}</strong> 件
                </dd>
              </div>
              <div>
                <dt>渡し済み</dt>
                <dd className="tabular">
                  <strong>{stats.delivered}</strong> 件
                </dd>
              </div>
            </dl>
          </section>
          <div className="columns">
            <Breakdown id="categories-breakdown-title" title="区分別" rows={stats.byCategory} />
            <Breakdown id="recipients-breakdown-title" title="宛先別" rows={stats.byRecipient} />
          </div>
        </>
      )}
    </div>
  );
}
