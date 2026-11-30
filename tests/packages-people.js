/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const test = require("node:test");
const {
  addCategory,
  changePackageStatus,
  filterPackages,
  registerPackage,
  renameCategory,
  sortPackages,
  updatePackage,
} = require("../src/lib/packages.ts");
const {
  addRecipient,
  countByPerson,
  removeRecipient,
  updateRecipient,
} = require("../src/lib/people.ts");
const { getStats } = require("../src/lib/stats.ts");
const { validateBackup } = require("../src/lib/backup.ts");
const { fixture, input, now, nowText } = require("./fixtures.js");

function success(result) {
  assert.equal(result.ok, true, result.error);
  return result.value;
}

function failure(result) {
  assert.equal(result.ok, false);
  assert.ok(result.error.length > 0);
}

function record(data, id) {
  return data.packages.find((entry) => entry.id === id);
}

test("新規受領を預かり中で登録し、元の一覧を変更しない", () => {
  const data = fixture();
  const next = success(registerPackage(data, input, nowText, "new"));

  assert.deepEqual(record(next, "new"), { ...input, id: "new", status: "held" });
  assert.equal(data.packages.length, 5);
});

test("不在票として登録する", () => {
  const data = success(registerPackage(fixture(), input, nowText, "new", "notice"));

  assert.equal(record(data, "new").status, "notice");
});

const invalidInputs = [
  ["内容の空欄", { description: " " }],
  ["預かり場所の空欄", { location: "" }],
  ["未知の宛先", { recipientId: "missing" }],
  ["未知の受領担当", { staffId: "missing" }],
  ["未知の区分", { categoryId: "missing" }],
  ["未来の受領日時", { receivedAt: "2026-12-01T00:11" }],
  ["無効な受領日時", { receivedAt: "2026-12-01T24:00" }],
];

for (const [label, replacement] of invalidInputs) {
  test(label + "がある登録を拒否する", () => {
    failure(registerPackage(fixture(), { ...input, ...replacement }, nowText, "new"));
  });
}

test("重複する受領物IDの登録を拒否する", () => {
  failure(registerPackage(fixture(), input, nowText, "held"));
});

test("受領物のメモと預かり場所を変更する", () => {
  const updated = { ...input, description: "議事録", location: "総務棚" };
  const data = success(updatePackage(fixture(), "held", updated, nowText));

  assert.equal(record(data, "held").description, updated.description);
  assert.equal(record(data, "held").location, updated.location);
  assert.equal(record(data, "held").status, "held");
});

test("受領日時が連絡日時を越える編集を拒否する", () => {
  failure(updatePackage(fixture(), "notified", { ...input, receivedAt: nowText }, nowText));
});

test("存在しない受領物の編集を拒否する", () => {
  failure(updatePackage(fixture(), "missing", input, nowText));
});

test("本人連絡を現在時刻で記録する", () => {
  const data = success(changePackageStatus(fixture(), "held", { status: "notified" }, nowText));

  assert.equal(record(data, "held").status, "notified");
  assert.equal(record(data, "held").notifiedAt, nowText);
});

test("連絡済みから預かり中へ戻すと連絡時刻を解消する", () => {
  const data = success(changePackageStatus(fixture(), "notified", { status: "held" }, nowText));

  assert.equal(record(data, "notified").status, "held");
  assert.equal(record(data, "notified").notifiedAt, undefined);
  assert.deepEqual(validateBackup(data, now), data);
});

test("宛先本人への引き渡し日時を記録する", () => {
  const data = success(
    changePackageStatus(
      fixture(),
      "held",
      { status: "delivered", at: nowText, deliveredTo: "recipient" },
      nowText,
    ),
  );

  assert.equal(record(data, "held").deliveredTo, "recipient");
  assert.equal(record(data, "held").deliveredAt, nowText);
});

test("代理への引き渡し時に連絡時刻と代理メモを保持する", () => {
  const change = {
    status: "delivered",
    at: nowText,
    deliveredTo: "proxy",
    proxyName: " 受付代理 ",
  };
  const data = success(changePackageStatus(fixture(), "notified", change, nowText));
  const entry = record(data, "notified");

  assert.equal(entry.deliveredTo, "proxy");
  assert.equal(entry.proxyName, "受付代理");
  assert.equal(entry.notifiedAt, "2026-11-30T10:25");
  assert.deepEqual(validateBackup(data, now), data);
});

test("不在票を現物の預かり中に変更できる", () => {
  const data = success(changePackageStatus(fixture(), "notice", { status: "held" }, nowText));

  assert.equal(record(data, "notice").status, "held");
});

test("連絡済みから差出人への返送を記録する", () => {
  const data = success(changePackageStatus(fixture(), "notified", { status: "returned" }, nowText));

  assert.equal(record(data, "notified").returnedAt, nowText);
  assert.equal(record(data, "notified").notifiedAt, "2026-11-30T10:25");
  assert.deepEqual(validateBackup(data, now), data);
});

const delivered = { status: "delivered", at: nowText, deliveredTo: "recipient" };

const rejectedChanges = [
  ["引き渡し日時の欠落", "held", { status: "delivered", deliveredTo: "recipient" }],
  ["引き渡し相手の欠落", "held", { status: "delivered", at: nowText }],
  ["未来の引き渡し", "held", { ...delivered, at: "2026-12-01T00:11" }],
  ["受領より前の引き渡し", "held", { ...delivered, at: "2026-11-29T00:09" }],
  ["連絡より前の引き渡し", "notified", { ...delivered, at: "2026-11-30T10:24" }],
  ["不在票からそのまま引き渡し", "notice", delivered],
  ["渡し済みから預かり中", "delivered", { status: "held" }],
  ["返送済みから預かり中", "returned", { status: "held" }],
  ["存在しない受領物", "missing", { status: "notified" }],
];

for (const [label, id, change] of rejectedChanges) {
  test(label + "の状態変更を拒否する", () => {
    failure(changePackageStatus(fixture(), id, change, nowText));
  });
}

const filterCases = [
  ["照会番号の部分一致", { query: "Ｅ-黄" }, ["delivered"]],
  ["空白と英字の違いを吸収", { query: " te-青 " }, ["held"]],
  ["内容メモの部分一致", { query: "整理用" }, ["delivered"]],
  ["送り主メモの部分一致", { query: "資料室", status: "held" }, ["held"]],
  ["取り扱いメモの部分一致", { query: "水濡れ", categoryId: "parcel" }, ["held", "notified"]],
  ["預かり場所の部分一致", { query: "カウンター", status: "returned" }, ["returned"]],
  ["宛先と状態を組み合わせる", { recipientId: "general", status: "notified" }, ["notified"]],
  ["区分と宛先を組み合わせる", { categoryId: "mail", recipientId: "general" }, []],
  [
    "開始日と終了日を含む",
    { from: "2026-11-28", to: "2026-11-29" },
    ["held", "notified", "delivered", "returned"],
  ],
  ["同日の開始日と終了日に一致する", { from: "2026-12-01", to: "2026-12-01" }, ["notice"]],
  ["終了日だけで絞る", { to: "2026-11-28" }, ["delivered"]],
  ["開始日だけで絞る", { from: "2026-12-01" }, ["notice"]],
  ["該当しない文字列", { query: "教育室" }, []],
];

for (const [label, filters, expected] of filterCases) {
  test("検索で" + label, () => {
    const actual = filterPackages(fixture().packages, filters).map(({ id }) => id);

    assert.deepEqual(actual.sort(), [...expected].sort());
  });
}

test("最新の受領を先に並べ、元の配列の順序を保つ", () => {
  const { packages } = fixture();
  const sorted = sortPackages(packages);

  assert.equal(sorted[0].id, "notice");
  assert.equal(sorted.at(-1).id, "delivered");
  assert.equal(packages[0].id, "held");
});

test("区分を追加して登録に使用する", () => {
  const data = success(addCategory(fixture(), { id: "other", name: "その他" }));
  const registered = success(
    registerPackage(data, { ...input, categoryId: "other" }, nowText, "new"),
  );

  assert.equal(record(registered, "new").categoryId, "other");
});

test("区分の表示名を変えても既存レコードとの紐付けを保つ", () => {
  const data = success(renameCategory(fixture(), "parcel", "宅配便"));

  assert.equal(data.categories.find(({ id }) => id === "parcel").name, "宅配便");
  assert.equal(record(data, "held").categoryId, "parcel");
});

test("空白の区分名を拒否する", () => {
  failure(renameCategory(fixture(), "parcel", " "));
});

test("新しい宛先を登録する", () => {
  const recipient = { id: "studio", name: "制作室", kind: "department" };
  const data = success(addRecipient(fixture(), recipient));

  assert.deepEqual(
    data.recipients.find(({ id }) => id === "studio"),
    recipient,
  );
});

test("宛先の変更後も紐付く受領物を維持する", () => {
  const data = success(updateRecipient(fixture(), "general", { name: "総務担当", kind: "person" }));

  assert.equal(data.recipients.find(({ id }) => id === "general").name, "総務担当");
  assert.equal(record(data, "held").recipientId, "general");
});

for (const status of ["held", "notified"]) {
  test(status + " の受領物がある宛先は削除できない", () => {
    const data = fixture();
    data.packages = data.packages.filter((entry) => entry.status === status);

    failure(removeRecipient(data, "general"));
  });
}

test("履歴に紐付く宛先は非表示にして履歴を残す", () => {
  const data = success(removeRecipient(fixture(), "accounting"));

  assert.equal(data.recipients.find(({ id }) => id === "accounting").archived, true);
  assert.equal(record(data, "delivered").recipientId, "accounting");
  assert.deepEqual(validateBackup(data, now), data);
});

test("受領物に紐付いていない宛先を削除する", () => {
  const data = success(removeRecipient(fixture(), "unused"));

  assert.equal(
    data.recipients.some(({ id, archived }) => id === "unused" && !archived),
    false,
  );
});

test("無効な宛先へ新しく登録できない", () => {
  const data = success(removeRecipient(fixture(), "accounting"));

  failure(registerPackage(data, { ...input, recipientId: "accounting" }, nowText, "new"));
});

test("宛先ごとに未渡しと引き渡しの件数を数える", () => {
  const { packages } = fixture();

  assert.deepEqual(countByPerson(packages, "general", "recipient"), {
    held: 1,
    notified: 1,
    undelivered: 2,
    delivered: 0,
  });
  assert.deepEqual(countByPerson(packages, "accounting", "recipient"), {
    held: 0,
    notified: 0,
    undelivered: 0,
    delivered: 1,
  });
});

test("受領担当ごとに未渡しと引き渡しの件数を数える", () => {
  const { packages } = fixture();

  assert.deepEqual(countByPerson(packages, "desk", "staff"), {
    held: 1,
    notified: 1,
    undelivered: 2,
    delivered: 1,
  });
});

test("期間内の受領を区分と宛先で集計する", () => {
  const stats = getStats(fixture(), { from: "2026-11-28", to: "2026-11-29" });

  assert.equal(stats.total, 4);
  assert.equal(stats.undelivered, 2);
  assert.equal(stats.delivered, 1);
  assert.equal(stats.byCategory.find(({ id }) => id === "parcel").count, 2);
  assert.equal(stats.byCategory.find(({ id }) => id === "mail").count, 2);
  assert.equal(stats.byRecipient.find(({ id }) => id === "accounting").count, 2);
});
