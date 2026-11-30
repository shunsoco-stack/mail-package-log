import { elapsedDays, formatDateTime } from "./dates";
import type { PackageRecord, PackageStatus } from "./types";

export const STATUS_LABELS: Record<PackageStatus, string> = {
  held: "預かり中",
  notified: "本人へ連絡済み",
  delivered: "渡し済み",
  notice: "不在票のみ（現物はなし）",
  returned: "差出人へ返送",
};

export const REMINDER_AFTER_DAYS = 2;

export function isUndelivered(record: Pick<PackageRecord, "status">): boolean {
  return record.status === "held" || record.status === "notified";
}

export function isReminderDue(
  record: Pick<PackageRecord, "status" | "receivedAt">,
  now: string,
): boolean {
  return isUndelivered(record) && elapsedDays(record.receivedAt, now) >= REMINDER_AFTER_DAYS;
}

export function reminderText(record: PackageRecord, recipientName: string, now: string): string {
  const days = elapsedDays(record.receivedAt, now);
  const wait = days > 0 ? `（受領から${days}日）` : "";

  return [
    `${recipientName} 様`,
    `${formatDateTime(record.receivedAt)}に受領した「${record.description}」を${record.location}でお預かりしています${wait}。`,
    "お手すきの際にお受け取りください。",
  ].join("\n");
}
