"use client";

import { useState, type ChangeEvent } from "react";
import { useAppData } from "@/components/app-provider";
import { backupFilename, parseBackup, serializeBackup } from "@/lib/backup";
import { csvFilename, packagesCsv } from "@/lib/csv";
import { downloadText } from "@/lib/download";
import type { AppData } from "@/lib/types";

type PendingChange = { kind: "import"; filename: string; data: AppData } | { kind: "reset" };

export function BackupScreen() {
  const { data, updateData, resetData } = useAppData();
  const [pending, setPending] = useState<PendingChange>();
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean }>();
  const [reading, setReading] = useState(false);

  if (!data) return <p className="empty-state">データを読み込んでいます。</p>;

  const currentData = data;

  function exportJson() {
    downloadText(
      serializeBackup(currentData),
      backupFilename(new Date()),
      "application/json;charset=utf-8",
    );
  }

  function exportCsv() {
    downloadText(packagesCsv(currentData), csvFilename(new Date()), "text/csv;charset=utf-8");
  }

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    setPending(undefined);
    setFeedback(undefined);
    setReading(true);

    try {
      const text = await file.text().catch(() => {
        throw new Error("ファイルを読み込めませんでした。");
      });
      const restoredData = parseBackup(text, new Date());
      setPending({ kind: "import", filename: file.name, data: restoredData });
    } catch (error) {
      setFeedback({
        message: error instanceof Error ? error.message : "バックアップを読み込めませんでした。",
        error: true,
      });
    } finally {
      setReading(false);
    }
  }

  function applyChange() {
    if (!pending) return;

    if (pending.kind === "import") {
      updateData(pending.data);
      setFeedback({ message: "バックアップから復元しました。" });
    } else {
      resetData();
      setFeedback({ message: "既定のデモデータに戻しました。" });
    }

    setPending(undefined);
  }

  function startReset() {
    setFeedback(undefined);
    setPending({ kind: "reset" });
  }

  return (
    <div className="stack">
      <div className="columns">
        <section className="surface backup-card" aria-labelledby="backup-export-title">
          <h2 id="backup-export-title" className="section-heading">
            データを書き出す
          </h2>
          <p className="muted">
            復元用のJSONには、すべての受領記録と宛先、担当、区分が含まれます。
          </p>
          <div className="button-row">
            <button className="button button-primary" type="button" onClick={exportJson}>
              バックアップを書き出す（JSON）
            </button>
            <button className="button button-secondary" type="button" onClick={exportCsv}>
              受領簿を書き出す（CSV）
            </button>
          </div>
        </section>
        <section className="surface backup-card" aria-labelledby="backup-import-title">
          <h2 id="backup-import-title" className="section-heading">
            バックアップを復元する
          </h2>
          <p className="muted">書き出したJSONファイルを選び、現在のデータと置き換えます。</p>
          <div className="button-row">
            <div className="backup-file-control">
              <input
                className="backup-file-input"
                id="backup-json-file"
                type="file"
                accept="application/json,.json"
                disabled={reading}
                onChange={readFile}
              />
              <label className="button button-secondary" htmlFor="backup-json-file">
                バックアップを読み込む（JSON）
              </label>
            </div>
          </div>
          {reading && (
            <p className="notice" role="status">
              ファイルを確認しています。
            </p>
          )}
          {pending?.kind === "import" && (
            <div className="backup-confirm">
              <p role="status">
                「{pending.filename}」の受領記録{" "}
                <span className="tabular">{pending.data.packages.length}</span>{" "}
                件で現在のデータを置き換えますか？
              </p>
              <div className="button-row">
                <button className="button button-primary" type="button" onClick={applyChange}>
                  復元する
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => setPending(undefined)}
                >
                  キャンセル
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
      {feedback && (
        <p
          className={feedback.error ? "notice notice-error" : "notice"}
          role={feedback.error ? "alert" : "status"}
        >
          {feedback.message}
        </p>
      )}
      <section className="surface backup-card" id="reset" aria-labelledby="backup-reset-title">
        <h2 id="backup-reset-title" className="section-heading">
          既定データに戻す
        </h2>
        <p className="muted">
          現在の記録を置き換え、その時点の日本時間を基準にデモデータを作り直します。
        </p>
        <div className="button-row">
          <button
            className="button button-danger"
            type="button"
            disabled={reading}
            aria-expanded={pending?.kind === "reset"}
            onClick={startReset}
          >
            既定データに戻す
          </button>
        </div>
        {pending?.kind === "reset" && (
          <div className="backup-confirm">
            <p role="status">今ある記録をすべて既定のデモデータに置き換えますか？</p>
            <div className="button-row">
              <button className="button button-danger" type="button" onClick={applyChange}>
                既定に戻す
              </button>
              <button
                className="button button-secondary"
                type="button"
                onClick={() => setPending(undefined)}
              >
                キャンセル
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
