"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { japanDateTime } from "@/lib/dates";
import { createSeed } from "@/lib/seed";
import { loadStoredData, saveStoredData, STORAGE_KEY } from "@/lib/storage";
import type { AppData } from "@/lib/types";

type AppState = {
  data: AppData | null;
  now: string;
  updateData: (data: AppData) => void;
  resetData: () => void;
};

const AppContext = createContext<AppState | null>(null);

const saveError =
  "ブラウザーに保存できませんでした。画面を閉じる前にバックアップを書き出してください。";

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData | null>(null);
  const [now, setNow] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    function readData() {
      const currentTime = new Date();
      setNow(japanDateTime(currentTime));

      try {
        const storage = window.localStorage;
        const hasSavedData = storage.getItem(STORAGE_KEY) !== null;
        const { data, recovered } = loadStoredData(storage, currentTime);
        setData(data);
        if (recovered) setMessage("保存データを読み取れなかったため、既定データに戻しました。");
        if (!hasSavedData || recovered) saveStoredData(storage, data);
      } catch {
        setData((current) => current ?? createSeed(currentTime));
        setMessage(saveError);
      }
    }

    function refreshClock() {
      setNow(japanDateTime(new Date()));
    }

    function syncStorage(event: StorageEvent) {
      if (event.key === STORAGE_KEY || event.key === null) readData();
    }

    const initialRead = window.setTimeout(readData, 0);
    const clock = window.setInterval(refreshClock, 15_000);
    window.addEventListener("focus", refreshClock);
    window.addEventListener("storage", syncStorage);

    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    return () => {
      window.clearTimeout(initialRead);
      window.clearInterval(clock);
      window.removeEventListener("focus", refreshClock);
      window.removeEventListener("storage", syncStorage);
    };
  }, []);

  function updateData(nextData: AppData) {
    setData(nextData);
    try {
      saveStoredData(window.localStorage, nextData);
    } catch {
      setMessage(saveError);
    }
  }

  function resetData() {
    const currentTime = new Date();
    setNow(japanDateTime(currentTime));
    updateData(createSeed(currentTime));
  }

  return (
    <AppContext.Provider value={{ data, now, updateData, resetData }}>
      {message && (
        <div className="storage-message" role="alert">
          <span>{message}</span>
          <button type="button" onClick={() => setMessage("")}>
            閉じる
          </button>
        </div>
      )}
      {children}
    </AppContext.Provider>
  );
}

export function useAppData() {
  const context = useContext(AppContext);
  if (!context) throw new Error("受領簿のデータを読み込めません。");
  return context;
}
