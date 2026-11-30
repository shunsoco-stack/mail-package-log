"use client";

import { useRef, useState, type FormEvent } from "react";
import { useAppData } from "./app-provider";
import { Icon } from "./icon";
import { japanDateTime } from "@/lib/dates";
import { changePackageStatus, nextStatuses } from "@/lib/packages";
import { STATUS_LABELS } from "@/lib/status";
import type { AppData, PackageRecord, PackageStatus, StatusChange } from "@/lib/types";

export function StatusForm({
  record,
  data,
  now,
  onSaved,
}: {
  record: PackageRecord;
  data: AppData;
  now: string;
  onSaved: () => void;
}) {
  const { updateData } = useAppData();
  const [nextStatus, setNextStatus] = useState<PackageStatus | "">("");
  const [recipientChoice, setRecipientChoice] = useState<"recipient" | "proxy">("recipient");
  const [error, setError] = useState("");
  const choices = nextStatuses(record.status);
  const submitted = useRef(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!nextStatus || submitted.current) return;
    const fields = new FormData(event.currentTarget);
    const change: StatusChange = { status: nextStatus };

    if (nextStatus === "delivered") {
      change.at = String(fields.get("deliveryAt") ?? "");
      change.deliveredTo = recipientChoice;
      if (recipientChoice === "proxy") change.proxyName = String(fields.get("proxyName") ?? "");
    }

    const result = changePackageStatus(data, record.id, change, japanDateTime(new Date()));
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const saveError = updateData(result.value);
    if (saveError) {
      setError(saveError);
      return;
    }
    submitted.current = true;
    onSaved();
  }

  return (
    <section className="surface detail-section" aria-labelledby="status-heading">
      <h2 id="status-heading">状態の変更</h2>
      {choices.length ? (
        <form className="status-form" onSubmit={submit}>
          <label className="field">
            <span>変更先の状態</span>
            <select
              value={nextStatus}
              required
              onChange={(event) => {
                setNextStatus(event.target.value as PackageStatus | "");
                setError("");
              }}
            >
              <option value="">状態を選択</option>
              {choices.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </label>
          {nextStatus === "delivered" && (
            <>
              <label className="field">
                <span>
                  渡した日時 <small>日本時間</small>
                </span>
                <input
                  name="deliveryAt"
                  type="datetime-local"
                  defaultValue={now}
                  min={record.notifiedAt ?? record.receivedAt}
                  max={now}
                  required
                />
              </label>
              <label className="field">
                <span>渡した相手</span>
                <select
                  value={recipientChoice}
                  onChange={(event) =>
                    setRecipientChoice(event.target.value as "recipient" | "proxy")
                  }
                >
                  <option value="recipient">宛先本人</option>
                  <option value="proxy">代理</option>
                </select>
              </label>
              {recipientChoice === "proxy" && (
                <label className="field">
                  <span>
                    代理の方のメモ <small>任意</small>
                  </span>
                  <input name="proxyName" maxLength={100} placeholder="例：同じ部署の担当者" />
                </label>
              )}
            </>
          )}
          {error && (
            <p className="notice notice-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="button button-primary" disabled={!nextStatus}>
            <Icon name="check" size={18} />
            状態を更新
          </button>
        </form>
      ) : (
        <p className="muted">この受領物の取り扱いは完了しています。</p>
      )}
    </section>
  );
}
