"use client";

import Link from "next/link";
import { useAppData } from "./app-provider";
import { Icon, type IconName } from "./icon";
import { PackageStatusBadge } from "./package-status";
import { ReminderCopy } from "./reminder-copy";
import { datePart, elapsedDays, timePart } from "@/lib/dates";
import { packageHref } from "@/lib/package-links";
import { sortPackages } from "@/lib/packages";
import { isReminderDue, isUndelivered, reminderText } from "@/lib/status";
import type { AppData, PackageRecord } from "@/lib/types";

type Summary = {
  name: string;
  value: number;
  note: string;
  href: string;
  icon: IconName;
  tone: string;
};

function SummaryCard({ summary }: { summary: Summary }) {
  return (
    <Link className="summary-card" href={summary.href} data-tone={summary.tone}>
      <div className="summary-label">
        <span className="summary-icon">
          <Icon name={summary.icon} size={21} />
        </span>
        {summary.name}
      </div>
      <div className="summary-bottom">
        <div>
          <div className="summary-value">
            <strong className="tabular">{summary.value}</strong>
            <span>件</span>
          </div>
          <small>{summary.note}</small>
        </div>
        <span className="summary-arrow">
          <Icon name="arrow" size={18} />
        </span>
      </div>
    </Link>
  );
}

function UndeliveredRow({
  record,
  data,
  now,
}: {
  record: PackageRecord;
  data: AppData;
  now: string;
}) {
  const recipient =
    data.recipients.find((person) => person.id === record.recipientId)?.name ?? "宛先未設定";
  const overdue = isReminderDue(record, now);
  const days = elapsedDays(record.receivedAt, now);

  return (
    <li className="queue-row">
      <div className="queue-main">
        <span className="package-icon">
          <Icon name="box" size={20} />
        </span>
        <div>
          <Link className="record-link" href={packageHref(record.id)}>
            {record.description}
          </Link>
          <div className="queue-meta">
            {recipient}
            <span aria-hidden="true"> / </span>
            {record.location}
          </div>
        </div>
      </div>
      <div className="queue-state">
        <span className="age-text tabular" data-overdue={overdue}>
          {days === 0 ? "当日" : days + "日経過"}
        </span>
        <PackageStatusBadge status={record.status} />
      </div>
      <ReminderCopy text={reminderText(record, recipient, now)} />
    </li>
  );
}

function TodayList({ records, data }: { records: PackageRecord[]; data: AppData }) {
  return (
    <section className="surface today-panel" aria-labelledby="today-heading">
      <div className="panel-header">
        <div>
          <h2 id="today-heading">今日届いたもの</h2>
          <p>受領時刻の新しい順</p>
        </div>
        <span className="panel-icon">
          <Icon name="inbox" size={21} />
        </span>
      </div>
      {records.length ? (
        <ul className="today-list">
          {records.map((record) => (
            <li key={record.id}>
              <Link href={packageHref(record.id)}>
                <time className="tabular" dateTime={record.receivedAt + ":00+09:00"}>
                  {timePart(record.receivedAt)}
                </time>
                <span>
                  <strong>{record.description}</strong>
                  <small>
                    {data.recipients.find((person) => person.id === record.recipientId)?.name}
                  </small>
                </span>
                <Icon name="chevron" size={16} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty-state">今日の受領記録はありません。</p>
      )}
    </section>
  );
}

export function Dashboard() {
  const { data, now } = useAppData();
  const day = datePart(now);
  const records = data ? sortPackages(data.packages) : [];
  const undelivered = records.filter(isUndelivered).reverse();
  const today = records.filter((record) => datePart(record.receivedAt) === day);
  const reminders = undelivered.filter((record) => isReminderDue(record, now));
  const noticeCount = records.filter((record) => record.status === "notice").length;
  const summaries: Summary[] = [
    {
      name: "未渡し",
      value: undelivered.length,
      note: "預かり中・本人へ連絡済み",
      href: "/packages/?view=undelivered",
      icon: "box",
      tone: "green",
    },
    {
      name: "今日届いたもの",
      value: today.length,
      note: "本日の受領件数",
      href: "/packages/?view=today",
      icon: "inbox",
      tone: "cream",
    },
    {
      name: "催促の目安",
      value: reminders.length,
      note: "受領日から2日以上の未渡し",
      href: "/packages/?view=reminder",
      icon: "bell",
      tone: "rust",
    },
  ];

  return (
    <>
      <header className="page-header dashboard-header">
        <div>
          {day && (
            <p className="date-line tabular">
              <Icon name="calendar" size={17} />
              <time dateTime={day}>{day}</time>
              <span>日本時間</span>
            </p>
          )}
          <h1>受付の受領状況</h1>
          <p className="page-intro">手渡しを待っている郵便や宅配物を確認できます。</p>
        </div>
        <Link className="button button-primary highlight-action" href="/packages/new">
          <Icon name="plus" size={20} />
          新規受領を登録
        </Link>
      </header>
      {!data ? (
        <p className="empty-state" role="status">
          受領簿を読み込んでいます。
        </p>
      ) : (
        <>
          <section className="summary-grid" aria-label="受領状況の件数">
            {summaries.map((summary) => (
              <SummaryCard key={summary.name} summary={summary} />
            ))}
          </section>
          <div className="dashboard-columns">
            <section className="surface queue-panel" aria-labelledby="queue-heading">
              <div className="panel-header">
                <div>
                  <h2 id="queue-heading">手渡し待ち</h2>
                  <p>預かり日が古いものから表示</p>
                </div>
                <Link className="text-action" href="/packages/?view=undelivered">
                  一覧へ
                  <Icon name="arrow" size={16} />
                </Link>
              </div>
              {undelivered.length ? (
                <ul className="queue-list">
                  {undelivered.map((record) => (
                    <UndeliveredRow key={record.id} record={record} data={data} now={now} />
                  ))}
                </ul>
              ) : (
                <p className="empty-state">手渡し待ちの受領物はありません。</p>
              )}
            </section>
            <div className="stack dashboard-aside">
              <TodayList records={today} data={data} />
              <Link className="notice-card" href="/packages/?view=notice">
                <span className="package-icon">
                  <Icon name="list" size={20} />
                </span>
                <span>
                  <strong>不在票のみ</strong>
                  <small>現物の預かりなし</small>
                </span>
                <strong className="tabular">
                  {noticeCount}
                  <small>件</small>
                </strong>
                <Icon name="chevron" size={16} />
              </Link>
            </div>
          </div>
        </>
      )}
    </>
  );
}
