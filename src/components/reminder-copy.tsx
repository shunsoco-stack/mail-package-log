"use client";

import { useState } from "react";
import { Icon } from "./icon";

export function ReminderCopy({ text }: { text: string }) {
  const [result, setResult] = useState<"copied" | "manual" | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setResult("copied");
    } catch {
      setResult("manual");
    }
  }

  return (
    <div className="reminder-copy">
      <button className="button button-secondary" type="button" onClick={() => void copy()}>
        <Icon name={result === "copied" ? "check" : "copy"} size={17} />
        {result === "copied" ? "コピーしました" : "催促文面をコピー"}
      </button>
      <span className="visually-hidden" role="status">
        {result === "copied" ? "催促文面をコピーしました" : ""}
      </span>
      {result === "manual" && (
        <label className="field manual-copy">
          <span>以下の文面を選択してコピーしてください</span>
          <textarea
            readOnly
            value={text}
            rows={3}
            onFocus={(event) => event.currentTarget.select()}
          />
        </label>
      )}
    </div>
  );
}
