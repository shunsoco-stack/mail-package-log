import { datePart, isDateTime } from "./dates";
import { isUndelivered } from "./status";
import type {
  AppData,
  Category,
  PackageFilters,
  PackageInput,
  PackageRecord,
  PackageStatus,
  Result,
  StatusChange,
} from "./types";

const STATUS_TRANSITIONS: Record<PackageStatus, readonly PackageStatus[]> = {
  held: ["notified", "delivered", "returned", "notice"],
  notified: ["delivered", "returned", "held"],
  delivered: [],
  notice: ["held"],
  returned: [],
};

export function nextStatuses(status: PackageStatus): readonly PackageStatus[] {
  return Object.hasOwn(STATUS_TRANSITIONS, status) ? STATUS_TRANSITIONS[status] : [];
}

function normalizeSearch(value: string): string {
  return value.normalize("NFKC").trim().toLocaleLowerCase("ja-JP");
}

function validateInput(
  data: AppData,
  input: PackageInput,
  now: string,
  existing?: PackageRecord,
): Result<PackageInput> {
  if (
    !isDateTime(input.receivedAt) ||
    (input.receivedAt > now && input.receivedAt !== existing?.receivedAt)
  ) {
    return { ok: false, error: "受領日時は現在までの日時を入力してください。" };
  }

  const description = input.description.trim();
  const location = input.location.trim();
  if (!description || !location) {
    return { ok: false, error: "内容と預かり場所を入力してください。" };
  }

  if (!data.categories.some((category) => category.id === input.categoryId)) {
    return { ok: false, error: "区分を選択してください。" };
  }

  const recipient = data.recipients.find(({ id }) => id === input.recipientId);
  if (!recipient || (recipient.archived && recipient.id !== existing?.recipientId)) {
    return { ok: false, error: "有効な宛先を選択してください。" };
  }

  if (!data.staff.some(({ id }) => id === input.staffId)) {
    return { ok: false, error: "受領担当を選択してください。" };
  }

  return {
    ok: true,
    value: {
      receivedAt: input.receivedAt,
      categoryId: input.categoryId,
      description,
      recipientId: input.recipientId,
      staffId: input.staffId,
      location,
      reference: input.reference.trim(),
      sender: input.sender.trim(),
      handling: input.handling.trim(),
    },
  };
}

function replacePackage(data: AppData, replacement: PackageRecord): Result<AppData> {
  return {
    ok: true,
    value: {
      ...data,
      packages: data.packages.map((record) =>
        record.id === replacement.id ? replacement : record,
      ),
    },
  };
}

export function registerPackage(
  data: AppData,
  input: PackageInput,
  now: string,
  id: string,
  initialStatus: "held" | "notice" = "held",
): Result<AppData> {
  if (!id.trim() || data.packages.some((record) => record.id === id)) {
    return { ok: false, error: "受領物の識別子が重複しています。" };
  }

  if (initialStatus !== "held" && initialStatus !== "notice") {
    return { ok: false, error: "新規登録の状態を選択してください。" };
  }

  const validated = validateInput(data, input, now);
  if (!validated.ok) {
    return validated;
  }

  return {
    ok: true,
    value: {
      ...data,
      packages: [{ ...validated.value, id, status: initialStatus }, ...data.packages],
    },
  };
}

export function updatePackage(
  data: AppData,
  id: string,
  input: PackageInput,
  now: string,
): Result<AppData> {
  const record = data.packages.find((item) => item.id === id);
  if (!record) {
    return { ok: false, error: "受領物が見つかりません。" };
  }

  const validated = validateInput(data, input, now, record);
  if (!validated.ok) {
    return validated;
  }

  const hasEarlierEvent = [record.notifiedAt, record.deliveredAt, record.returnedAt].some(
    (eventAt) => eventAt && eventAt < validated.value.receivedAt,
  );
  if (hasEarlierEvent) {
    return { ok: false, error: "受領日時は記録済みの連絡・渡し・返送日時以前にしてください。" };
  }

  return replacePackage(data, { ...record, ...validated.value });
}

export function changePackageStatus(
  data: AppData,
  id: string,
  change: StatusChange,
  now: string,
): Result<AppData> {
  const record = data.packages.find((item) => item.id === id);
  if (!record) {
    return { ok: false, error: "受領物が見つかりません。" };
  }

  if (!nextStatuses(record.status).includes(change.status)) {
    return { ok: false, error: "現在の状態からその状態へは変更できません。" };
  }

  if (
    isUndelivered(change) &&
    !data.recipients.some((recipient) => recipient.id === record.recipientId && !recipient.archived)
  ) {
    return { ok: false, error: "先に現在利用できる宛先へ変更してください。" };
  }

  if (change.status === "held" || change.status === "notice") {
    const receipt = { ...record, status: change.status };
    delete receipt.notifiedAt;
    return replacePackage(data, receipt);
  }

  const at = change.status === "delivered" ? change.at : (change.at ?? now);
  const earliest = record.notifiedAt ?? record.receivedAt;
  if (!isDateTime(at) || at < earliest || at > now) {
    return { ok: false, error: "日時は受領または連絡の後から現在までの範囲で入力してください。" };
  }

  switch (change.status) {
    case "notified":
      return replacePackage(data, { ...record, status: "notified", notifiedAt: at });
    case "returned":
      return replacePackage(data, { ...record, status: "returned", returnedAt: at });
    case "delivered": {
      const { deliveredTo } = change;
      if (deliveredTo !== "recipient" && deliveredTo !== "proxy") {
        return { ok: false, error: "渡した相手を選択してください。" };
      }

      const proxyName = deliveredTo === "proxy" ? change.proxyName?.trim() : undefined;
      return replacePackage(data, {
        ...record,
        status: "delivered",
        deliveredAt: at,
        deliveredTo,
        ...(proxyName ? { proxyName } : {}),
      });
    }
  }
}

export function filterPackages(
  packages: readonly PackageRecord[],
  filters: PackageFilters,
): PackageRecord[] {
  const query = normalizeSearch(filters.query ?? "");
  return packages.filter((record) => {
    const receivedDay = datePart(record.receivedAt);
    return (
      (!filters.recipientId || record.recipientId === filters.recipientId) &&
      (!filters.status || record.status === filters.status) &&
      (!filters.categoryId || record.categoryId === filters.categoryId) &&
      (!filters.from || receivedDay >= filters.from) &&
      (!filters.to || receivedDay <= filters.to) &&
      (!query ||
        [
          record.reference,
          record.description,
          record.sender,
          record.handling,
          record.location,
        ].some((value) => normalizeSearch(value).includes(query)))
    );
  });
}

export function sortPackages(packages: readonly PackageRecord[]): PackageRecord[] {
  return [...packages].sort((first, second) => second.receivedAt.localeCompare(first.receivedAt));
}

export function addCategory(data: AppData, category: Category): Result<AppData> {
  const name = category.name.trim();
  if (!category.id.trim() || !name) {
    return { ok: false, error: "区分名を入力してください。" };
  }

  const duplicate = data.categories.some(
    (item) => item.id === category.id || normalizeSearch(item.name) === normalizeSearch(name),
  );
  if (duplicate) {
    return { ok: false, error: "同じ区分が登録されています。" };
  }

  return {
    ok: true,
    value: { ...data, categories: [...data.categories, { id: category.id, name }] },
  };
}

export function renameCategory(data: AppData, id: string, newName: string): Result<AppData> {
  if (!data.categories.some((category) => category.id === id)) {
    return { ok: false, error: "区分が見つかりません。" };
  }

  const name = newName.trim();
  if (!name) {
    return { ok: false, error: "区分名を入力してください。" };
  }

  const duplicate = data.categories.some(
    (category) => category.id !== id && normalizeSearch(category.name) === normalizeSearch(name),
  );
  if (duplicate) {
    return { ok: false, error: "同じ区分が登録されています。" };
  }

  return {
    ok: true,
    value: {
      ...data,
      categories: data.categories.map((category) =>
        category.id === id ? { ...category, name } : category,
      ),
    },
  };
}
