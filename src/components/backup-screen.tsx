"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { useAppData } from "@/components/app-provider";
import { ConfirmationDialog } from "@/components/confirmation-dialog";
import { backupFilename, parseBackup, serializeBackup } from "@/lib/backup";
import { csvFilename, packagesCsv } from "@/lib/csv";
import { downloadText } from "@/lib/download";
import type { AppData } from "@/lib/types";

type PendingChange = { kind: "import"; filename: string; data: AppData } | { kind: "reset" };

export function BackupScreen() {
  const { data, canExport, replaceData, resetData } = useAppData();
  const [pending, setPending] = useState<PendingChange>();
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean }>();
  const [reading, setReading] = useState(false);
  const readingFile = useRef(false);

  if (!data)
    return (
      <p className="empty-state" role="status">
        受領簿を読み込んでいます。
      </p>
    );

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
    if (!file || readingFile.current) return;
    readingFile.current = true;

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
      readingFile.current = false;
      setReading(false);
    }
  }

  function applyChange() {
    if (!pending) return null;

    const isImport = pending.kind === "import";
    const saveError = isImport ? replaceData(pending.data) : resetData();
    if (saveError) return saveError;

    setFeedback({
      message: isImport ? "バックアップから復元しました。" : "既定のデモデータに戻しました。",
    });
    return null;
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
            <button
              className="button button-primary"
              type="button"
              onClick={exportJson}
              disabled={!canExport}
            >
              バックアップを書き出す（JSON）
            </button>
            <button
              className="button button-secondary"
              type="button"
              onClick={exportCsv}
              disabled={!canExport}
            >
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
            aria-haspopup="dialog"
            onClick={startReset}
          >
            既定データに戻す
          </button>
        </div>
      </section>
      {pending && (
        <ConfirmationDialog
          title={pending.kind === "import" ? "バックアップを復元する" : "既定データに戻す"}
          confirmLabel={pending.kind === "import" ? "復元する" : "既定に戻す"}
          onConfirm={applyChange}
          onClose={() => setPending(undefined)}
        >
          {pending.kind === "import"
            ? `現在のデータを「${pending.filename}」の受領記録（${pending.data.packages.length}件）と置き換えますか？`
            : "今ある受領記録や宛先、区分をデモデータに置き換えます。この操作は元に戻せません。"}
        </ConfirmationDialog>
      )}
    </div>
  );
}
