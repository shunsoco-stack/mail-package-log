"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useAppData } from "./app-provider";
import { Icon } from "./icon";
import { PackageForm } from "./package-form";
import { PackageStatusBadge } from "./package-status";
import { ReminderCopy } from "./reminder-copy";
import { StatusForm } from "./status-form";
import { datePart, elapsedDays, formatDateTime, japanDateTime } from "@/lib/dates";
import { updatePackage } from "@/lib/packages";
import { isReminderDue, isUndelivered, reminderText } from "@/lib/status";
import type { AppData, PackageRecord } from "@/lib/types";

function FieldValue({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children || "—"}</dd>
    </div>
  );
}

function DateTime({ value }: { value: string }) {
  return (
    <time className="tabular" dateTime={value + ":00+09:00"}>
      {formatDateTime(value)}
    </time>
  );
}

function ReceiptFields({ record, data }: { record: PackageRecord; data: AppData }) {
  return (
    <section className="surface detail-section" aria-labelledby="receipt-heading">
      <h2 id="receipt-heading">受領の記録</h2>
      <dl className="detail-grid">
        <FieldValue label="受領日時">
          <DateTime value={record.receivedAt} />
        </FieldValue>
        <FieldValue label="区分">
          {data.categories.find(({ id }) => id === record.categoryId)?.name}
        </FieldValue>
        <FieldValue label="宛先">
          {data.recipients.find(({ id }) => id === record.recipientId)?.name}
        </FieldValue>
        <FieldValue label="受領した担当者">
          {data.staff.find(({ id }) => id === record.staffId)?.name}
        </FieldValue>
        <FieldValue label={record.status === "notice" ? "不在票の置き場所" : "預かり場所"}>
          {record.location}
        </FieldValue>
        <FieldValue label="照会番号">{record.reference}</FieldValue>
        <FieldValue label="差出人・送り主のメモ">{record.sender}</FieldValue>
        <FieldValue label="取り扱いメモ">{record.handling}</FieldValue>
      </dl>
    </section>
  );
}

function History({ record }: { record: PackageRecord }) {
  return (
    <section className="surface detail-section" aria-labelledby="history-heading">
      <h2 id="history-heading">経過の記録</h2>
      <ol className="detail-timeline">
        <li>
          <strong>{record.status === "notice" ? "不在票を記録" : "受領"}</strong>
          <DateTime value={record.receivedAt} />
        </li>
        {record.notifiedAt && (
          <li>
            <strong>本人へ連絡</strong>
            <DateTime value={record.notifiedAt} />
          </li>
        )}
        {record.deliveredAt && (
          <li>
            <strong>手渡し</strong>
            <DateTime value={record.deliveredAt} />
            <small>
              {record.deliveredTo === "recipient"
                ? "宛先本人"
                : "代理" + (record.proxyName ? "（" + record.proxyName + "）" : "")}
            </small>
          </li>
        )}
        {record.returnedAt && (
          <li>
            <strong>差出人へ返送</strong>
            <DateTime value={record.returnedAt} />
          </li>
        )}
      </ol>
    </section>
  );
}

function RecordView({ record, data, now }: { record: PackageRecord; data: AppData; now: string }) {
  const { updateData } = useAppData();
  const [editing, setEditing] = useState(false);
  const [feedback, setFeedback] = useState("");
  const recipient = data.recipients.find(({ id }) => id === record.recipientId)?.name ?? "";
  const days = elapsedDays(record.receivedAt, now);
  const receivedAfterToday = datePart(record.receivedAt) > datePart(now);

  return (
    <>
      <header className="page-header">
        <div>
          <div className="detail-status-line">
            <PackageStatusBadge status={record.status} />
            {isUndelivered(record) && !receivedAfterToday && (
              <span className="age-text tabular" data-overdue={isReminderDue(record, now)}>
                {days === 0 ? "本日受領" : days + "日経過"}
              </span>
            )}
          </div>
          <h1>{record.description}</h1>
          <p className="page-intro">{recipient} 宛て</p>
        </div>
        {!editing && (
          <button
            type="button"
            className="button button-secondary"
            onClick={() => {
              setFeedback("");
              setEditing(true);
            }}
          >
            <Icon name="edit" size={18} />
            受領内容を編集
          </button>
        )}
      </header>
      {feedback && (
        <p className="notice success-notice" role="status">
          {feedback}
        </p>
      )}
      {editing ? (
        <PackageForm
          data={data}
          now={now}
          record={record}
          onSave={(input) => {
            const result = updatePackage(data, record.id, input, japanDateTime(new Date()));
            if (!result.ok) return result.error;
            const saveError = updateData(result.value);
            if (saveError) return saveError;
            setEditing(false);
            setFeedback("受領内容を保存しました。");
            return null;
          }}
          cancel={
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setEditing(false)}
            >
              キャンセル
            </button>
          }
        />
      ) : (
        <div className="detail-columns">
          <div className="stack">
            <ReceiptFields record={record} data={data} />
            <History record={record} />
          </div>
          <aside className="stack">
            <StatusForm
              key={record.status}
              record={record}
              data={data}
              now={now}
              onSaved={() => setFeedback("状態を更新しました。")}
            />
            {isUndelivered(record) && (
              <section className="surface detail-section">
                <h2>手渡しのご案内</h2>
                <p className="muted">宛先への連絡に使う文面をコピーできます。</p>
                <ReminderCopy text={reminderText(record, recipient, now)} />
              </section>
            )}
          </aside>
        </div>
      )}
    </>
  );
}

export function PackageDetail({ id }: { id: string }) {
  const { data, now } = useAppData();
  const record = data?.packages.find((item) => item.id === id);

  return (
    <>
      <Link className="back-link" href="/packages">
        <Icon name="back" size={17} />
        受領簿へ戻る
      </Link>
      {!data ? (
        <p className="empty-state" role="status">
          受領記録を読み込んでいます。
        </p>
      ) : record ? (
        <RecordView key={id} record={record} data={data} now={now} />
      ) : (
        <div className="surface detail-section">
          <h1>受領記録が見つかりません</h1>
          <p>リンク先の記録が、このブラウザーの受領簿にありません。一覧から探し直してください。</p>
        </div>
      )}
    </>
  );
}
