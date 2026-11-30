const DAY_MS = 86_400_000;

const JAPAN_DATE_TIME = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Tokyo",
  calendar: "gregory",
  numberingSystem: "latn",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function japanDateTime(now: Date): string {
  const parts = JAPAN_DATE_TIME.formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value.padStart(4, "0");
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  const hour = parts.find((part) => part.type === "hour")?.value;
  const minute = parts.find((part) => part.type === "minute")?.value;

  return [year, month, day].join("-") + "T" + [hour, minute].join(":");
}

export function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  if (value.startsWith("0000-")) {
    return false;
  }

  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === value;
}

export function isDateTime(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) &&
    isDate(datePart(value))
  );
}

export function datePart(dateTime: string): string {
  return dateTime.slice(0, 10);
}

export function timePart(dateTime: string): string {
  return dateTime.slice(11, 16);
}

export function formatDateTime(dateTime: string): string {
  return datePart(dateTime) + " " + timePart(dateTime);
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(datePart(date)) + days * DAY_MS).toISOString().slice(0, 10);
}

export function elapsedDays(receivedAt: string, now: string): number {
  const receivedDay = Date.parse(datePart(receivedAt));
  const currentDay = Date.parse(datePart(now));
  return Math.max(0, (currentDay - receivedDay) / DAY_MS);
}
