"use client";

import { useRef, useState, type FormEvent } from "react";
import { useAppData } from "@/components/app-provider";
import { CategoryDirectory } from "@/components/category-directory";
import { ConfirmationDialog } from "@/components/confirmation-dialog";
import { addRecipient, countByPerson, removeRecipient, updateRecipient } from "@/lib/people";
import { createEntityId } from "@/lib/entity-id";
import type { Recipient, RecipientKind } from "@/lib/types";

type Feedback = { message: string; error?: boolean; recipientId?: string };

const kindLabels: Record<RecipientKind, string> = { person: "個人", department: "部署" };

const newRecipient = Symbol("newRecipient");

function DirectoryCounts({
  held,
  notified,
  delivered,
}: {
  held: number;
  notified: number;
  delivered: number;
}) {
  return (
    <dl className="directory-counts">
      <div>
        <dt>預かり中</dt>
        <dd className="tabular">{held}</dd>
      </div>
      <div>
        <dt>連絡済み</dt>
        <dd className="tabular">{notified}</dd>
      </div>
      <div>
        <dt>渡し済み</dt>
        <dd className="tabular">{delivered}</dd>
      </div>
    </dl>
  );
}

function RecipientForm({
  recipient,
  onSave,
  onCancel,
}: {
  recipient?: Recipient;
  onSave: (name: string, kind: RecipientKind) => void;
  onCancel: () => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "");
    const kind = formData.get("kind") === "department" ? "department" : "person";
    onSave(name, kind);
  }

  return (
    <form className="directory-form" onSubmit={submit}>
      <div className="form-grid">
        <label className="field">
          <span>宛先名</span>
          <input name="name" defaultValue={recipient?.name} required />
        </label>
        <label className="field">
          <span>宛先の種類</span>
          <select name="kind" defaultValue={recipient?.kind ?? "department"}>
            <option value="department">部署</option>
            <option value="person">個人</option>
          </select>
        </label>
      </div>
      <div className="button-row">
        <button className="button button-primary" type="submit">
          {recipient ? "変更を保存" : "宛先を追加"}
        </button>
        <button className="button button-secondary" type="button" onClick={onCancel}>
          キャンセル
        </button>
      </div>
    </form>
  );
}

function DirectoryFeedback({ feedback }: { feedback?: Feedback }) {
  if (!feedback) return null;

  return (
    <p
      className={feedback.error ? "notice notice-error" : "notice"}
      role={feedback.error ? "alert" : "status"}
    >
      {feedback.message}
    </p>
  );
}

export function PeopleScreen() {
  const { data, updateData } = useAppData();
  const [editing, setEditing] = useState<string | typeof newRecipient | null>(null);
  const [feedback, setFeedback] = useState<Feedback>();
  const [pendingDelete, setPendingDelete] = useState<Recipient>();
  const addButton = useRef<HTMLButtonElement>(null);

  if (!data) return <p className="empty-state">データを読み込んでいます。</p>;

  const directory = data;

  function openEditor(id: string | typeof newRecipient | null) {
    setFeedback(undefined);
    setEditing(id);
  }

  function saveRecipient(name: string, kind: RecipientKind, id?: string) {
    const result = id
      ? updateRecipient(directory, id, { name, kind })
      : addRecipient(directory, { id: createEntityId("recipient"), name, kind });

    if (!result.ok) {
      setFeedback({ message: result.error, error: true, recipientId: id });
      return;
    }

    const saveError = updateData(result.value);
    if (saveError) {
      setFeedback({ message: saveError, error: true, recipientId: id });
      return;
    }
    setEditing(null);
    setFeedback({ message: id ? "宛先を更新しました。" : "宛先を追加しました。", recipientId: id });
  }

  function requestDelete(recipient: Recipient) {
    const result = removeRecipient(directory, recipient.id);
    if (!result.ok) {
      setFeedback({ message: result.error, error: true, recipientId: recipient.id });
      return;
    }
    setFeedback(undefined);
    setPendingDelete(recipient);
  }

  function confirmDelete() {
    if (!pendingDelete) return null;
    const result = removeRecipient(directory, pendingDelete.id);
    if (!result.ok) return result.error;

    const saveError = updateData(result.value);
    if (saveError) return saveError;
    setEditing(null);
    setFeedback({ message: "宛先を削除しました。" });
    return null;
  }

  function closeDelete() {
    if (
      pendingDelete &&
      !directory.recipients.some(({ id, archived }) => id === pendingDelete.id && !archived)
    ) {
      addButton.current?.focus();
    }
    setPendingDelete(undefined);
  }

  return (
    <div className="stack">
      <section className="surface directory-section" aria-labelledby="recipients-title">
        <div className="secondary-section-header">
          <div>
            <h2 id="recipients-title" className="section-heading">
              宛先
            </h2>
            <p className="muted">新規受領の登録で選ぶ部署と個人です。</p>
          </div>
          <button
            className="button button-primary"
            type="button"
            ref={addButton}
            aria-expanded={editing === newRecipient}
            onClick={() => openEditor(editing === newRecipient ? null : newRecipient)}
          >
            宛先を追加
          </button>
        </div>
        {editing === newRecipient && (
          <RecipientForm onSave={saveRecipient} onCancel={() => openEditor(null)} />
        )}
        <DirectoryFeedback feedback={feedback?.recipientId ? undefined : feedback} />
        {directory.recipients.length ? (
          <ul className="directory-list">
            {directory.recipients.map((recipient) => (
              <li key={recipient.id} className="directory-entry">
                <div className="directory-row">
                  <div className="directory-person">
                    <strong>{recipient.name}</strong>
                    <span className="chip">
                      {recipient.archived ? "削除済み" : kindLabels[recipient.kind]}
                    </span>
                  </div>
                  <DirectoryCounts
                    {...countByPerson(directory.packages, recipient.id, "recipient")}
                  />
                  {!recipient.archived && (
                    <div className="button-row directory-actions">
                      <button
                        className="button button-secondary"
                        type="button"
                        aria-label={recipient.name + "を編集"}
                        aria-expanded={editing === recipient.id}
                        onClick={() => openEditor(editing === recipient.id ? null : recipient.id)}
                      >
                        編集
                      </button>
                      <button
                        className="button button-secondary"
                        type="button"
                        aria-label={recipient.name + "を削除"}
                        aria-haspopup="dialog"
                        onClick={() => requestDelete(recipient)}
                      >
                        削除
                      </button>
                    </div>
                  )}
                </div>
                {editing === recipient.id && (
                  <RecipientForm
                    recipient={recipient}
                    onSave={(name, kind) => saveRecipient(name, kind, recipient.id)}
                    onCancel={() => openEditor(null)}
                  />
                )}
                {feedback?.recipientId === recipient.id && (
                  <DirectoryFeedback feedback={feedback} />
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty-state">宛先はまだありません。「宛先を追加」から登録できます。</p>
        )}
      </section>
      <div className="columns">
        <section className="surface directory-section" aria-labelledby="staff-title">
          <div className="secondary-section-header">
            <div>
              <h2 id="staff-title" className="section-heading">
                受領担当
              </h2>
              <p className="muted">担当者が受け取った記録の件数です。</p>
            </div>
          </div>
          <ul className="directory-list">
            {directory.staff.map((staff) => (
              <li key={staff.id} className="directory-entry">
                <div className="directory-row directory-row-staff">
                  <strong>{staff.name}</strong>
                  <DirectoryCounts {...countByPerson(directory.packages, staff.id, "staff")} />
                </div>
              </li>
            ))}
          </ul>
        </section>
        <CategoryDirectory data={directory} onChange={updateData} />
      </div>
      {pendingDelete && (
        <ConfirmationDialog
          title="宛先を削除する"
          confirmLabel="宛先を削除"
          onConfirm={confirmDelete}
          onClose={closeDelete}
        >
          「{pendingDelete.name}
          」を宛先から削除します。新規受領の登録時に、この宛先を選べなくなります。
        </ConfirmationDialog>
      )}
    </div>
  );
}
