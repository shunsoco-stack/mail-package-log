import { isUndelivered } from "./status";
import type { AppData, PackageRecord, Recipient, Result } from "./types";

function normalizedName(name: string): string {
  return name.trim().normalize("NFKC").toLocaleLowerCase("ja-JP");
}

function validateRecipient(
  data: AppData,
  recipient: Pick<Recipient, "name" | "kind">,
  existingId?: string,
): Result<Pick<Recipient, "name" | "kind">> {
  const name = recipient.name.trim();
  if (!name || (recipient.kind !== "person" && recipient.kind !== "department")) {
    return { ok: false, error: "宛先名と宛先の種類を入力してください。" };
  }

  const duplicate = data.recipients.some(
    (item) =>
      item.id !== existingId &&
      !item.archived &&
      normalizedName(item.name) === normalizedName(name),
  );
  if (duplicate) {
    return { ok: false, error: "同じ名前の宛先が登録されています。" };
  }

  return { ok: true, value: { name, kind: recipient.kind } };
}

export function addRecipient(data: AppData, recipient: Recipient): Result<AppData> {
  if (!recipient.id.trim() || data.recipients.some(({ id }) => id === recipient.id)) {
    return { ok: false, error: "宛先の識別子が重複しています。" };
  }

  const validated = validateRecipient(data, recipient);
  if (!validated.ok) {
    return validated;
  }

  return {
    ok: true,
    value: { ...data, recipients: [...data.recipients, { id: recipient.id, ...validated.value }] },
  };
}

export function updateRecipient(
  data: AppData,
  id: string,
  fields: Pick<Recipient, "name" | "kind">,
): Result<AppData> {
  if (!data.recipients.some((item) => item.id === id && !item.archived)) {
    return { ok: false, error: "宛先が見つかりません。" };
  }

  const validated = validateRecipient(data, fields, id);
  if (!validated.ok) {
    return validated;
  }

  return {
    ok: true,
    value: {
      ...data,
      recipients: data.recipients.map((item) =>
        item.id === id ? { ...item, ...validated.value } : item,
      ),
    },
  };
}

export function removeRecipient(data: AppData, id: string): Result<AppData> {
  if (!data.recipients.some((item) => item.id === id && !item.archived)) {
    return { ok: false, error: "宛先が見つかりません。" };
  }

  const receipts = data.packages.filter(({ recipientId }) => recipientId === id);
  if (receipts.some(isUndelivered)) {
    return { ok: false, error: "未渡しの受領物を渡すか、別の宛先に移してから削除してください。" };
  }

  const recipients =
    receipts.length > 0
      ? data.recipients.map((item): Recipient =>
          item.id === id ? { ...item, archived: true } : item,
        )
      : data.recipients.filter((item) => item.id !== id);

  return { ok: true, value: { ...data, recipients } };
}

export function countByPerson(
  packages: readonly PackageRecord[],
  id: string,
  role: "recipient" | "staff",
) {
  const counts = { held: 0, notified: 0, undelivered: 0, delivered: 0 };
  const reference = role === "recipient" ? "recipientId" : "staffId";

  for (const record of packages) {
    if (record[reference] !== id) {
      continue;
    }
    if (isUndelivered(record)) {
      counts.undelivered += 1;
    }
    if (record.status === "held" || record.status === "notified" || record.status === "delivered") {
      counts[record.status] += 1;
    }
  }

  return counts;
}
