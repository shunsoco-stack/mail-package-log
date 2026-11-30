/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const test = require("node:test");
const { parseBackup, serializeBackup, validateBackup } = require("../src/lib/backup.ts");
const { createSeed } = require("../src/lib/seed.ts");
const { loadStoredData, saveStoredData, STORAGE_KEY } = require("../src/lib/storage.ts");
const { fixture, now } = require("./fixtures.js");

function trackedStorage(value) {
  const entries = new Map([[STORAGE_KEY, value]]);
  const writes = [];
  const storage = {
    getItem(key) {
      return entries.get(key) ?? null;
    },
    setItem(key, next) {
      writes.push([key, next]);
      entries.set(key, next);
    },
  };
  return { storage, writes };
}

function alteredPackageBackup(fields) {
  const data = fixture();
  data.packages[0] = { ...data.packages[0], ...fields };
  return serializeBackup(data);
}

const corruptStoredValues = [
  ["空文字", ""],
  ["空白だけ", " \n\t"],
  ["途中で切れたJSON", '{"version":1,"packages":['],
  ["JSONの真偽値", "true"],
  ["JSONの文字列", '""'],
  ["旧形式のオブジェクト", '{"version":0}'],
  ["未知の状態", alteredPackageBackup({ status: "unrecognized" })],
  ["空文字の状態", alteredPackageBackup({ status: "" })],
  ["参照先のない宛先", alteredPackageBackup({ recipientId: "missing" })],
];

for (const [label, raw] of corruptStoredValues) {
  test("保存内容が" + label + "の場合は復旧を通知し、元の値を保持する", () => {
    const { storage, writes } = trackedStorage(raw);

    assert.deepEqual(loadStoredData(storage, now), { data: createSeed(now), recovered: true });
    assert.equal(storage.getItem(STORAGE_KEY), raw);
    assert.deepEqual(writes, []);
  });
}

test("全件削除済みの受領簿を読み込み、既定データを補わない", () => {
  const data = { ...fixture(), packages: [] };
  const raw = serializeBackup(data);
  const { storage, writes } = trackedStorage(raw);

  assert.deepEqual(loadStoredData(storage, now), { data, recovered: false });
  assert.equal(storage.getItem(STORAGE_KEY), raw);
  assert.deepEqual(writes, []);
});

test("読み込み時に保存済みJSONの空白や表示順を書き換えない", () => {
  const data = fixture();
  data.packages.reverse();
  const raw = "\uFEFF" + JSON.stringify(data);
  const { storage, writes } = trackedStorage(raw);

  assert.deepEqual(loadStoredData(storage, now), { data, recovered: false });
  assert.equal(storage.getItem(STORAGE_KEY), raw);
  assert.deepEqual(writes, []);
});

const rollbackTimes = [
  ["受領前", "held", "2026-11-27T15:00:00Z"],
  ["渡し前", "delivered", "2026-11-29T00:29:00Z"],
  ["返送前", "returned", "2026-11-30T00:29:00Z"],
  ["連絡前", "notified", "2026-11-30T01:24:00Z"],
];

for (const [label, status, instant] of rollbackTimes) {
  test("時計が" + label + "に戻っても保存データと元のJSONを維持する", () => {
    const data = fixture();
    data.packages = data.packages.filter((record) => record.status === status);
    const raw = serializeBackup(data);
    const clock = new Date(instant);
    const { storage, writes } = trackedStorage(raw);

    assert.deepEqual(loadStoredData(storage, clock), { data, recovered: false });
    assert.throws(() => parseBackup(raw, clock), /日時/);
    assert.equal(storage.getItem(STORAGE_KEY), raw);
    assert.deepEqual(writes, []);
  });
}

test("保存データを構造チェックするときも、受領と連絡の前後関係を検証する", () => {
  const data = fixture();
  const notified = data.packages.find(({ status }) => status === "notified");
  notified.notifiedAt = "2026-11-29T00:09";
  const raw = serializeBackup(data);
  const { storage, writes } = trackedStorage(raw);

  assert.equal(loadStoredData(storage, new Date("2026-11-26T15:00:00Z")).recovered, true);
  assert.equal(storage.getItem(STORAGE_KEY), raw);
  assert.deepEqual(writes, []);
});

test("同じ分に受領、連絡、渡しを記録したバックアップを復元できる", () => {
  const data = fixture();
  const sameMinute = "2026-12-01T00:10";
  data.packages = [
    {
      ...data.packages.find(({ status }) => status === "delivered"),
      receivedAt: sameMinute,
      notifiedAt: sameMinute,
      deliveredAt: sameMinute,
    },
  ];

  assert.deepEqual(parseBackup(serializeBackup(data), now), data);
});

const invalidBackupEdits = [
  ["受領物一覧が欠落", (data) => delete data.packages],
  ["受領物が文字列", (data) => (data.packages[0] = "小包")],
  ["空白だけの内容", (data) => (data.packages[0].description = "　\t")],
  ["空文字の預かり場所", (data) => (data.packages[0].location = "")],
  ["省略された送り主", (data) => delete data.packages[0].sender],
  ["空白だけの受領物ID", (data) => (data.packages[0].id = "　")],
  ["偽で指定した非表示フラグ", (data) => (data.recipients[0].archived = false)],
  ["空白だけの担当名", (data) => (data.staff[0].name = "\t")],
  ["重複する担当ID", (data) => data.staff.push({ ...data.staff[0], name: "別の窓口" })],
  ["預かり中に返送日時が混在", (data) => (data.packages[0].returnedAt = "2026-11-30T09:30")],
  ["渡し済みに返送日時が混在", (data) => (data.packages[2].returnedAt = "2026-11-30T09:30")],
  ["空白だけの代理メモ", (data) => (data.packages[2].proxyName = "　\t")],
];

for (const [label, modify] of invalidBackupEdits) {
  test("インポート検証で" + label + "を拒否する", () => {
    const data = fixture();
    modify(data);

    assert.throws(() => parseBackup(serializeBackup(data), now), Error);
  });
}

test("宛先と受領物が空でも区分と担当が揃う受領簿を復元できる", () => {
  const data = { ...fixture(), recipients: [], packages: [] };

  assert.deepEqual(parseBackup(serializeBackup(data), now), data);
});

test("不在票の履歴と紐付く非表示の宛先を保持する", () => {
  const data = fixture();
  data.packages = data.packages.filter(({ status }) => status === "notice");
  data.recipients.find(({ id }) => id === "accounting").archived = true;

  assert.deepEqual(validateBackup(data, now), data);
});

test("保存は拒否された書き込みを呼び出し元へ伝える", () => {
  const refusal = new Error("容量に達しました");
  const old = serializeBackup(fixture());
  const storage = {
    getItem: () => old,
    setItem() {
      throw refusal;
    },
  };

  assert.throws(
    () => saveStoredData(storage, createSeed(now)),
    (error) => error === refusal,
  );
  assert.equal(storage.getItem(STORAGE_KEY), old);
});

const invalidReplacements = [
  ["未知の状態", { status: "invalid" }],
  ["空白だけの内容", { description: "　" }],
  ["参照先のない宛先", { recipientId: "missing" }],
];

for (const [label, fields] of invalidReplacements) {
  test(label + "を含むデータの書き込みを拒否し、唯一の保存済みコピーを維持する", () => {
    const saved = JSON.stringify(fixture());
    const { storage, writes } = trackedStorage(saved);
    const invalidData = fixture();
    invalidData.packages[0] = { ...invalidData.packages[0], ...fields };

    assert.throws(() => saveStoredData(storage, invalidData), Error);
    assert.equal(storage.getItem(STORAGE_KEY), saved);
    assert.deepEqual(writes, []);
  });
}

test("時計の巻き戻りで未来に見える既存記録を含めたまま変更を保存できる", () => {
  const data = fixture();
  const clock = new Date("2026-11-30T15:05:00Z");
  const { storage, writes } = trackedStorage(serializeBackup(data));
  const next = { ...data, packages: data.packages.slice(1) };
  const serialized = serializeBackup(next);

  assert.throws(() => parseBackup(serialized, clock), /日時/);
  assert.equal(saveStoredData(storage, next), serialized);
  assert.deepEqual(writes, [[STORAGE_KEY, serialized]]);
  assert.deepEqual(loadStoredData(storage, clock), { data: next, recovered: false });
});
