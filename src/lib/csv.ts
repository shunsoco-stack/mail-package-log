import { datePart, formatDateTime, japanDateTime } from "./dates";
import { STATUS_LABELS } from "./status";
import type { AppData, PackageRecord } from "./types";

const CSV_FIELDS = [
  "受領日時（日本時間）",
  "区分",
  "内容",
  "宛先",
  "受領担当",
  "預かり場所",
  "照会番号",
  "差出人・送り主",
  "取り扱いメモ",
  "状態",
  "連絡日時（日本時間）",
  "渡した日時（日本時間）",
  "渡した相手",
  "代理の受取人",
  "返送日時（日本時間）",
];

const DELIVERY_LABELS = { recipient: "宛先本人", proxy: "代理" };

function escapeCell(value: string): string {
  const safeValue =
    /^[\s\uFEFF]*[=+\-@]/u.test(value) || /^[\t\r\n]/u.test(value) ? "'" + value : value;
  return '"' + safeValue.replaceAll('"', '""') + '"';
}

function optionalTime(value: string | undefined): string {
  return value === undefined ? "" : formatDateTime(value);
}

export function packagesCsv(
  data: AppData,
  records: readonly PackageRecord[] = data.packages,
): string {
  const categories = new Map(data.categories.map(({ id, name }) => [id, name]));
  const recipients = new Map(data.recipients.map(({ id, name }) => [id, name]));
  const staff = new Map(data.staff.map(({ id, name }) => [id, name]));
  const rows = records.map((entry) => [
    formatDateTime(entry.receivedAt),
    categories.get(entry.categoryId) ?? "",
    entry.description,
    recipients.get(entry.recipientId) ?? "",
    staff.get(entry.staffId) ?? "",
    entry.location,
    entry.reference,
    entry.sender,
    entry.handling,
    STATUS_LABELS[entry.status],
    optionalTime(entry.notifiedAt),
    optionalTime(entry.deliveredAt),
    entry.deliveredTo ? DELIVERY_LABELS[entry.deliveredTo] : "",
    entry.proxyName ?? "",
    optionalTime(entry.returnedAt),
  ]);

  return (
    "\uFEFF" +
    [CSV_FIELDS, ...rows].map((row) => row.map(escapeCell).join(",")).join("\r\n") +
    "\r\n"
  );
}

export function csvFilename(now: Date): string {
  return "受領簿_" + datePart(japanDateTime(now)) + ".csv";
}
