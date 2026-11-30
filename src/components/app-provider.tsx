"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { japanDateTime } from "@/lib/dates";
import { createSeed } from "@/lib/seed";
import { loadStoredData, saveStoredData, STORAGE_KEY } from "@/lib/storage";
import type { AppData } from "@/lib/types";

type AppState = {
  data: AppData | null;
  now: string;
  storageNotice: string;
  canExport: boolean;
  updateData: (data: AppData) => string | null;
  replaceData: (data: AppData) => string | null;
  resetData: () => string | null;
};

const AppContext = createContext<AppState | null>(null);

const readError =
  "ブラウザーの保存データにアクセスできません。ストレージの設定を確認してページを開き直してください。";
const recoveryNotice =
  "保存済みの受領簿を読み込めません。デモデータを表示しています。バックアップから復元するか、既定データに戻してください。";
const saveError =
  "ブラウザーに保存できませんでした。ストレージの使用設定や空き容量を確認して、もう一度お試しください。";
const conflictError =
  "別のタブで受領簿が変更されました。この画面の内容を確認して、もう一度操作してください。";

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData | null>(null);
  const [now, setNow] = useState("");
  const [storageNotice, setStorageNotice] = useState("");
  const storedValue = useRef<string | null | undefined>(undefined);
  const needsRecovery = useRef(false);

  function readData() {
    const currentTime = new Date();
    setNow(japanDateTime(currentTime));

    try {
      const storage = window.localStorage;
      const saved = storage.getItem(STORAGE_KEY);
      const { data, recovered } = loadStoredData({ getItem: () => saved }, currentTime);
      storedValue.current = saved;
      needsRecovery.current = recovered;
      setData(data);
      setStorageNotice(recovered ? recoveryNotice : "");

      if (saved === null) {
        try {
          storedValue.current = saveStoredData(storage, data);
        } catch {
          setStorageNotice(saveError);
        }
      }
    } catch {
      storedValue.current = undefined;
      needsRecovery.current = true;
      setData((current) => current ?? createSeed(currentTime));
      setStorageNotice(readError);
    }
  }

  useEffect(() => {
    const initialRead = window.setTimeout(readData, 0);

    function refreshClock() {
      setNow(japanDateTime(new Date()));
    }

    function syncStorage(event: StorageEvent) {
      if (event.key === STORAGE_KEY || event.key === null) {
        readData();
      }
    }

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

  function persistData(nextData: AppData, replace = false) {
    if (needsRecovery.current && !replace) {
      return "変更を保存できません。バックアップ画面で復元するか、既定データに戻してください。";
    }

    try {
      const storage = window.localStorage;
      if (storage.getItem(STORAGE_KEY) !== storedValue.current) {
        readData();
        return conflictError;
      }
      storedValue.current = saveStoredData(storage, nextData);
    } catch {
      return saveError;
    }

    needsRecovery.current = false;
    setData(nextData);
    setStorageNotice("");
    return null;
  }

  function resetData() {
    const currentTime = new Date();
    const error = persistData(createSeed(currentTime), true);
    if (!error) setNow(japanDateTime(currentTime));
    return error;
  }

  return (
    <AppContext.Provider
      value={{
        data,
        now,
        storageNotice,
        canExport: storageNotice !== recoveryNotice && storageNotice !== readError,
        updateData: persistData,
        replaceData: (nextData) => persistData(nextData, true),
        resetData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function StorageNotice() {
  const { storageNotice } = useAppData();
  return storageNotice ? (
    <p className="notice notice-error storage-message" role="alert">
      {storageNotice}
    </p>
  ) : null;
}

export function useAppData() {
  const context = useContext(AppContext);
  if (!context) throw new Error("受領簿のデータを読み込めません。");
  return context;
}
