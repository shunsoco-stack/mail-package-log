import { datePart, isDateTime, japanDateTime } from "./dates";
import { isUndelivered } from "./status";
import type { AppData, PackageRecord } from "./types";

type BackupObject = Record<string, unknown>;

function isObject(value: unknown): value is BackupObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFilledText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isId(value: unknown): value is string {
  return isFilledText(value) && !/[\uD800-\uDFFF]/u.test(value);
}

function isNamedEntity(value: unknown): value is BackupObject & { id: string; name: string } {
  return isObject(value) && isId(value.id) && isFilledText(value.name);
}

function isRecipient(value: unknown): value is AppData["recipients"][number] {
  return (
    isNamedEntity(value) &&
    (value.kind === "person" || value.kind === "department") &&
    (value.archived === undefined || value.archived === true)
  );
}

function hasUniqueIds(values: readonly { id: string }[]): boolean {
  return new Set(values.map(({ id }) => id)).size === values.length;
}

function isRecordTime(value: unknown, earliest: string, latest?: string): value is string {
  return (
    typeof value === "string" &&
    isDateTime(value) &&
    value >= earliest &&
    (!latest || value <= latest)
  );
}

function isPackage(value: unknown, latest?: string): value is PackageRecord {
  if (
    !isObject(value) ||
    !isRecordTime(value.receivedAt, "0000-01-01T00:00", latest) ||
    !isId(value.id) ||
    !isFilledText(value.description) ||
    !isId(value.categoryId) ||
    !isId(value.recipientId) ||
    !isId(value.staffId) ||
    !isFilledText(value.location) ||
    typeof value.reference !== "string" ||
    typeof value.sender !== "string" ||
    typeof value.handling !== "string"
  ) {
    return false;
  }

  const { status, receivedAt, notifiedAt, deliveredAt, deliveredTo, proxyName, returnedAt } = value;

  if (
    notifiedAt !== undefined &&
    ((status !== "notified" && status !== "delivered" && status !== "returned") ||
      !isRecordTime(notifiedAt, receivedAt, latest))
  ) {
    return false;
  }

  const lastEventTime = typeof notifiedAt === "string" ? notifiedAt : receivedAt;

  if (status === "delivered") {
    return (
      isRecordTime(deliveredAt, lastEventTime, latest) &&
      (deliveredTo === "recipient" || deliveredTo === "proxy") &&
      (proxyName === undefined || (deliveredTo === "proxy" && isFilledText(proxyName))) &&
      returnedAt === undefined
    );
  }

  if (deliveredAt !== undefined || deliveredTo !== undefined || proxyName !== undefined) {
    return false;
  }

  if (status === "returned") {
    return isRecordTime(returnedAt, lastEventTime, latest);
  }

  return (
    returnedAt === undefined &&
    (status === "held" ||
      status === "notice" ||
      (status === "notified" && notifiedAt !== undefined))
  );
}

export function validateBackup(value: unknown, now?: Date): AppData {
  if (!isObject(value) || value.version !== 1) {
    throw new Error("このバックアップの形式には対応していません。");
  }

  const { packages, recipients, staff, categories } = value;
  const latest = now ? japanDateTime(now) : undefined;

  if (!Array.isArray(packages) || !packages.every((entry) => isPackage(entry, latest))) {
    throw new Error("受領物の情報、状態、または日時に誤りがあります。");
  }

  if (
    !Array.isArray(recipients) ||
    !recipients.every(isRecipient) ||
    !Array.isArray(staff) ||
    staff.length === 0 ||
    !staff.every(isNamedEntity) ||
    !Array.isArray(categories) ||
    categories.length === 0 ||
    !categories.every(isNamedEntity)
  ) {
    throw new Error("宛先、受領担当、または区分の情報に誤りがあります。");
  }

  if (![packages, recipients, staff, categories].every(hasUniqueIds)) {
    throw new Error("バックアップに重複したIDがあります。");
  }

  const recipientById = new Map(recipients.map((recipient) => [recipient.id, recipient]));
  const categoryIds = new Set(categories.map(({ id }) => id));
  const staffIds = new Set(staff.map(({ id }) => id));

  for (const entry of packages) {
    const recipient = recipientById.get(entry.recipientId);

    if (!recipient || !categoryIds.has(entry.categoryId) || !staffIds.has(entry.staffId)) {
      throw new Error("受領物が参照する宛先、受領担当、または区分が見つかりません。");
    }

    if (recipient.archived && isUndelivered(entry)) {
      throw new Error("無効になった宛先に未渡しの受領物が残っています。");
    }
  }

  return { version: 1, packages, recipients, staff, categories };
}

export function parseBackup(text: string, now?: Date): AppData {
  let value: unknown;

  try {
    value = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error("JSONを読み込めませんでした。バックアップファイルを確認してください。");
  }

  return validateBackup(value, now);
}

export function serializeBackup(data: AppData): string {
  return JSON.stringify(data, null, 2) + "\n";
}

export function backupFilename(now: Date): string {
  return "受領簿_バックアップ_" + datePart(japanDateTime(now)) + ".json";
}
