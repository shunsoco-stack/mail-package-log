import { parseBackup, serializeBackup, validateBackup } from "./backup";
import { createSeed } from "./seed";
import type { AppData } from "./types";

export const STORAGE_KEY = "mpl:v1";

export function loadStoredData(
  storage: Pick<Storage, "getItem">,
  now: Date,
): { data: AppData; recovered: boolean } {
  const saved = storage.getItem(STORAGE_KEY);

  if (saved === null) {
    return { data: createSeed(now), recovered: false };
  }

  try {
    // Do not pass now: a backward clock change must not wipe saved records.
    return { data: parseBackup(saved), recovered: false };
  } catch {
    return { data: createSeed(now), recovered: true };
  }
}

export function saveStoredData(storage: Pick<Storage, "setItem">, data: AppData): string {
  // Validate before replacing the only saved copy, even if the device clock moved back.
  validateBackup(data);
  const saved = serializeBackup(data);
  storage.setItem(STORAGE_KEY, saved);
  return saved;
}
