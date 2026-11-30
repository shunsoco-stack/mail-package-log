import { addDays, datePart, japanDateTime, timePart } from "./dates";
import { SEED_RECORDS, type SeedMoment } from "./seed-records";
import type { AppData, PackageRecord } from "./types";

export const DEMO_OFFICE = "（架空）東口企画";

export const SEED_PACKAGE_IDS = SEED_RECORDS.map(({ id }) => id);

const ROSTER: Pick<AppData, "categories" | "recipients" | "staff"> = {
  categories: [
    { id: "mail", name: "郵便" },
    { id: "parcel", name: "宅配" },
    { id: "other", name: "その他" },
  ],
  recipients: [
    { id: "meetings", name: "会議運営班", kind: "department" },
    { id: "production", name: "制作担当", kind: "person" },
    { id: "accounts", name: "経理担当", kind: "person" },
    { id: "project", name: "企画室", kind: "department" },
    { id: "records", name: "資料担当", kind: "person" },
    { id: "clerical", name: "庶務ユニット", kind: "department" },
  ],
  staff: [
    { id: "late", name: "夕方受付" },
    { id: "general", name: "総務当番" },
    { id: "morning", name: "受付担当" },
  ],
};

function minutesBefore(currentTime: string, minutes: number): string {
  const [hour, minute] = currentTime.split(":").map(Number);
  const earlierMinute = Math.max(0, hour * 60 + minute - minutes);
  const earlierHour = Math.floor(earlierMinute / 60);
  const minuteInHour = earlierMinute - earlierHour * 60;
  return `${String(earlierHour).padStart(2, "0")}:${String(minuteInHour).padStart(2, "0")}`;
}

function atMoment(now: string, moment: SeedMoment): string {
  const currentTime = timePart(now);
  if (moment.day === 0 && moment.time > currentTime) {
    const earlierTime = minutesBefore(currentTime, moment.minutesBeforeOpen ?? 0);
    return `${datePart(now)}T${earlierTime}`;
  }

  return `${addDays(now, moment.day)}T${moment.time}`;
}

export function createSeed(now: Date): AppData {
  const current = japanDateTime(now);
  const packages: PackageRecord[] = SEED_RECORDS.map(
    ({ received, notification, delivery, returned, reference, sender, handling, ...record }) => ({
      ...record,
      receivedAt: atMoment(current, received),
      reference: reference ?? "",
      sender: sender ?? "",
      handling: handling ?? "",
      ...(notification ? { notifiedAt: atMoment(current, notification) } : {}),
      ...(delivery ? { deliveredAt: atMoment(current, delivery) } : {}),
      ...(returned ? { returnedAt: atMoment(current, returned) } : {}),
    }),
  );

  return {
    version: 1,
    packages,
    categories: ROSTER.categories.map((category) => ({ ...category })),
    recipients: ROSTER.recipients.map((recipient) => ({ ...recipient })),
    staff: ROSTER.staff.map((member) => ({ ...member })),
  };
}
