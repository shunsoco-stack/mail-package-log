"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRef, useState, type Ref } from "react";
import { useAppData } from "./app-provider";
import { Icon } from "./icon";
import { PackageStatusBadge } from "./package-status";
import { datePart, formatDateTime } from "@/lib/dates";
import { packagesCsv, csvFilename } from "@/lib/csv";
import { downloadText } from "@/lib/download";
import { packageHref } from "@/lib/package-links";
import { filterPackages, sortPackages } from "@/lib/packages";
import { isReminderDue, isUndelivered, STATUS_LABELS } from "@/lib/status";
import type { AppData, PackageFilters, PackageRecord, PackageStatus } from "@/lib/types";

const views = {
  undelivered: "未渡し",
  today: "今日届いたもの",
  reminder: "催促の目安",
  notice: "不在票のみ",
};

type ListView = keyof typeof views;

function ListFilters({
  filters,
  onChange,
  data,
  today,
  searchRef,
}: {
  filters: PackageFilters;
  searchRef: Ref<HTMLInputElement>;
  onChange: (filters: PackageFilters) => void;
  data: AppData;
  today: string;
}) {
  return (
    <section className="surface filters-panel" aria-labelledby="filter-heading">
      <h2 id="filter-heading">検索・絞り込み</h2>
      <label className="field search-field">
        <span>キーワード</span>
        <span className="search-control">
          <Icon name="search" size={20} />
          <input
            ref={searchRef}
            type="search"
            placeholder="照会番号、内容やメモを検索"
            value={filters.query ?? ""}
            onChange={(event) => onChange({ ...filters, query: event.target.value })}
          />
        </span>
      </label>
      <div className="filter-grid">
        <label className="field">
          <span>状態</span>
          <select
            value={filters.status ?? ""}
            onChange={(event) =>
              onChange({ ...filters, status: event.target.value as PackageStatus | "" })
            }
          >
            <option value="">すべての状態</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>区分</span>
          <select
            value={filters.categoryId ?? ""}
            onChange={(event) => onChange({ ...filters, categoryId: event.target.value })}
          >
            <option value="">すべての区分</option>
            {data.categories.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>宛先</span>
          <select
            value={filters.recipientId ?? ""}
            onChange={(event) => onChange({ ...filters, recipientId: event.target.value })}
          >
            <option value="">すべての宛先</option>
            {data.recipients.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>受領日（開始）</span>
          <input
            type="date"
            max={filters.to || today}
            value={filters.from ?? ""}
            onChange={(event) => onChange({ ...filters, from: event.target.value })}
          />
        </label>
        <label className="field">
          <span>受領日（終了）</span>
          <input
            type="date"
            min={filters.from || undefined}
            max={today}
            value={filters.to ?? ""}
            onChange={(event) => onChange({ ...filters, to: event.target.value })}
          />
        </label>
      </div>
    </section>
  );
}

function PackageTable({ data, records }: { data: AppData; records: PackageRecord[] }) {
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label="受領記録の表">
      <table className="data-table package-table">
        <caption className="visually-hidden">受領記録</caption>
        <thead>
          <tr>
            <th scope="col">内容・照会番号</th>
            <th scope="col">宛先</th>
            <th scope="col">区分</th>
            <th scope="col">受領日時</th>
            <th scope="col">状態</th>
            <th scope="col">
              <span className="visually-hidden">詳細</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {records.map((record) => {
            const recipient = data.recipients.find(({ id }) => id === record.recipientId)?.name;
            const category = data.categories.find(({ id }) => id === record.categoryId)?.name;
            return (
              <tr key={record.id}>
                <td className="package-table-title">
                  <span className="package-icon">
                    <Icon name="box" size={18} />
                  </span>
                  <div>
                    <Link className="record-link" href={packageHref(record.id)}>
                      {record.description}
                    </Link>
                    {record.reference && <small className="muted">{record.reference}</small>}
                  </div>
                </td>
                <td>{recipient}</td>
                <td>{category}</td>
                <td>
                  <time className="tabular" dateTime={record.receivedAt + ":00+09:00"}>
                    {formatDateTime(record.receivedAt)}
                  </time>
                </td>
                <td>
                  <PackageStatusBadge status={record.status} />
                </td>
                <td>
                  <Link
                    className="icon-link"
                    href={packageHref(record.id)}
                    aria-label={record.description + "の詳細"}
                  >
                    <Icon name="chevron" size={18} />
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function PackageCards({ data, records }: { data: AppData; records: PackageRecord[] }) {
  return (
    <ul className="package-cards">
      {records.map((record) => (
        <li key={record.id}>
          <Link href={packageHref(record.id)}>
            <span className="package-icon">
              <Icon name="box" size={18} />
            </span>
            <span className="package-card-body">
              <strong>{record.description}</strong>
              <span className="muted">
                {data.recipients.find(({ id }) => id === record.recipientId)?.name} /{" "}
                {data.categories.find(({ id }) => id === record.categoryId)?.name}
              </span>
              <time className="tabular muted" dateTime={record.receivedAt + ":00+09:00"}>
                {formatDateTime(record.receivedAt)}
              </time>
              <PackageStatusBadge status={record.status} />
            </span>
            <Icon name="chevron" size={18} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function filterView(records: PackageRecord[], view: ListView | null, now: string) {
  switch (view) {
    case "undelivered":
      return records.filter(isUndelivered);
    case "today":
      return records.filter((record) => datePart(record.receivedAt) === datePart(now));
    case "reminder":
      return records.filter((record) => isReminderDue(record, now));
    case "notice":
      return records.filter((record) => record.status === "notice");
    default:
      return records;
  }
}

function PackageResults({
  data,
  now,
  view,
}: {
  data: AppData;
  now: string;
  view: ListView | null;
}) {
  const { canExport } = useAppData();
  const [filters, setFilters] = useState<PackageFilters>({});
  const searchRef = useRef<HTMLInputElement>(null);
  const records = sortPackages(filterPackages(filterView(data.packages, view, now), filters));
  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <div className="stack">
      <ListFilters
        filters={filters}
        onChange={setFilters}
        data={data}
        today={datePart(now)}
        searchRef={searchRef}
      />
      <section className="surface results-panel" aria-labelledby="results-heading">
        <div className="panel-header results-header">
          <div>
            <h2 id="results-heading">
              {view ? views[view] : "受領記録"}{" "}
              <span className="count-chip tabular" aria-live="polite">
                {records.length}件
              </span>
            </h2>
            {view && (
              <Link className="text-action" href="/packages">
                すべての記録を表示
              </Link>
            )}
          </div>
          <div className="button-row">
            {hasFilters && (
              <button
                className="button button-secondary"
                type="button"
                onClick={() => {
                  setFilters({});
                  searchRef.current?.focus();
                }}
              >
                条件をクリア
              </button>
            )}
            <button
              type="button"
              className="button button-secondary"
              disabled={!canExport}
              onClick={() =>
                downloadText(
                  packagesCsv(data, records),
                  csvFilename(new Date()),
                  "text/csv;charset=utf-8",
                )
              }
            >
              <Icon name="download" size={18} />
              CSVを書き出す
            </button>
          </div>
        </div>
        {records.length > 0 ? (
          <>
            <PackageTable data={data} records={records} />
            <PackageCards data={data} records={records} />
          </>
        ) : (
          <p className="empty-state" role="status">
            {hasFilters
              ? "条件に一致する受領記録がありません。絞り込みを解除するか、検索条件を変えてください。"
              : view
                ? "この表示に該当する記録はありません。「すべての記録を表示」から一覧に戻れます。"
                : "受領記録はまだありません。「新規受領を登録」から最初の記録を作成できます。"}
          </p>
        )}
      </section>
    </div>
  );
}

export function PackageList() {
  const { data, now } = useAppData();
  const viewParam = useSearchParams().get("view");
  const view = viewParam && Object.hasOwn(views, viewParam) ? (viewParam as ListView) : null;

  return (
    <>
      <header className="page-header">
        <div>
          <h1>受領簿</h1>
          <p className="page-intro">郵便や宅配物の受領記録を検索できます。</p>
        </div>
        <Link className="button button-primary" href="/packages/new">
          <Icon name="plus" size={20} />
          新規受領を登録
        </Link>
      </header>
      {data ? (
        <PackageResults key={view ?? "all"} data={data} now={now} view={view} />
      ) : (
        <p className="empty-state" role="status">
          受領簿を読み込んでいます。
        </p>
      )}
    </>
  );
}
