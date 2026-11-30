"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Icon } from "./icon";
import type { AppData, PackageInput, PackageRecord } from "@/lib/types";

type InitialStatus = "held" | "notice";

type PackageFormProps = {
  data: AppData;
  now: string;
  record?: PackageRecord;
  onSave: (input: PackageInput, initialStatus: InitialStatus) => string | null;
  cancel: ReactNode;
};

export function PackageForm({ data, now, record, onSave, cancel }: PackageFormProps) {
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const submitting = useRef(false);
  const [initialStatus, setInitialStatus] = useState<InitialStatus>("held");
  const isNotice = record ? record.status === "notice" : initialStatus === "notice";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    const fields = new FormData(event.currentTarget);

    function get(name: keyof PackageInput) {
      return String(fields.get(name) ?? "");
    }

    const input: PackageInput = {
      receivedAt: get("receivedAt"),
      categoryId: get("categoryId"),
      description: get("description"),
      recipientId: get("recipientId"),
      staffId: get("staffId"),
      location: get("location"),
      reference: get("reference"),
      sender: get("sender"),
      handling: get("handling"),
    };

    const saveError = onSave(input, initialStatus);
    if (saveError) {
      submitting.current = false;
      setError(saveError);
    } else {
      setError("");
      setSubmitted(true);
    }
  }

  return (
    <form className="stack package-edit-form" onSubmit={submit}>
      <section className="surface form-section" aria-labelledby="receive-heading">
        <h2 id="receive-heading">受領内容</h2>
        <div className="form-grid">
          <label className="field">
            <span>
              受領日時 <small>日本時間</small>
            </span>
            <input
              type="datetime-local"
              name="receivedAt"
              defaultValue={record?.receivedAt ?? now}
              max={record && record.receivedAt > now ? record.receivedAt : now}
              required
            />
          </label>
          <label className="field">
            <span>区分</span>
            <select name="categoryId" defaultValue={record?.categoryId ?? ""} required>
              <option value="" disabled>
                区分を選択
              </option>
              {data.categories.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="field field-wide">
            <span>内容のメモ</span>
            <input
              name="description"
              placeholder="例：書類の入った封筒"
              defaultValue={record?.description}
              maxLength={100}
              required
            />
          </label>
          <label className="field">
            <span>宛先</span>
            <select name="recipientId" defaultValue={record?.recipientId ?? ""} required>
              <option value="" disabled>
                宛先を選択
              </option>
              {data.recipients
                .filter((person) => !person.archived || person.id === record?.recipientId)
                .map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
            </select>
          </label>
          <label className="field">
            <span>受領した担当者</span>
            <select name="staffId" defaultValue={record?.staffId ?? ""} required>
              <option value="" disabled>
                担当者を選択
              </option>
              {data.staff.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          {!record && (
            <label className="field">
              <span>登録時の状態</span>
              <select
                value={initialStatus}
                onChange={(event) => setInitialStatus(event.target.value as InitialStatus)}
              >
                <option value="held">預かり中</option>
                <option value="notice">不在票のみ（現物はなし）</option>
              </select>
            </label>
          )}
          <label className="field">
            <span>{isNotice ? "不在票の置き場所" : "預かり場所"}</span>
            <input
              name="location"
              list="storage-locations"
              placeholder="例：総務棚"
              defaultValue={record?.location}
              maxLength={100}
              required
            />
          </label>
          <datalist id="storage-locations">
            <option value="受付カウンター" />
            <option value="総務棚" />
            <option value="受付の保冷庫" />
            <option value="書類トレー" />
          </datalist>
        </div>
      </section>
      <section className="surface form-section" aria-labelledby="optional-heading">
        <h2 id="optional-heading">
          補足情報 <small className="muted">任意</small>
        </h2>
        <div className="form-grid">
          <label className="field">
            <span>照会番号</span>
            <input
              name="reference"
              placeholder="例：MPL-A17"
              defaultValue={record?.reference}
              maxLength={100}
            />
          </label>
          <label className="field">
            <span>差出人・送り主のメモ</span>
            <input
              name="sender"
              placeholder="例：印刷業者から"
              defaultValue={record?.sender}
              maxLength={100}
            />
          </label>
          <label className="field field-wide">
            <span>取り扱いメモ</span>
            <textarea
              name="handling"
              rows={3}
              placeholder="例：要冷蔵"
              defaultValue={record?.handling}
              maxLength={300}
            />
          </label>
        </div>
      </section>
      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}
      <div className="button-row form-actions">
        {cancel}
        <button className="button button-primary" type="submit" disabled={submitted}>
          <Icon name="check" size={19} />
          {record ? "変更を保存" : "受領を登録"}
        </button>
      </div>
    </form>
  );
}
