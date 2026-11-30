/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const test = require("node:test");
const { parseBackup, serializeBackup } = require("../src/lib/backup.ts");
const { elapsedDays, isDate, isDateTime } = require("../src/lib/dates.ts");
const { packageHref } = require("../src/lib/package-links.ts");
const {
  changePackageStatus,
  filterPackages,
  nextStatuses,
  registerPackage,
  sortPackages,
  updatePackage,
} = require("../src/lib/packages.ts");
const { SEED_PACKAGE_IDS } = require("../src/lib/seed.ts");
const { getStats } = require("../src/lib/stats.ts");
const { isReminderDue } = require("../src/lib/status.ts");
const { fixture, input, now, nowText } = require("./fixtures.js");

function success(result) {
  assert.equal(result.ok, true, result.error);
  return result.value;
}

function failure(result) {
  assert.equal(result.ok, false);
  assert.ok(result.error.length > 0);
}

const clockCases = [
  ["年の下限", "0001-01-01T00:00", true],
  ["年の上限", "9999-12-31T23:59", true],
  ["グレゴリオ暦のうるう世紀", "2000-02-29T12:00", true],
  ["平年の世紀", "1900-02-29T12:00", false],
  ["年番号ゼロ", "0000-01-01T00:00", false],
  ["末尾の改行", "2026-12-01T00:10\n", false],
  ["末尾のCRLF", "2026-12-01T00:10\r\n", false],
];

for (const [label, value, expected] of clockCases) {
  test(label + "の日時を検証する", () => {
    assert.equal(isDateTime(value), expected);
  });
}

test("日付のみの入力で年番号ゼロを拒否する", () => {
  assert.equal(isDate("0000-01-01"), false);
});

test("時計が受領日より前に戻った場合は経過日数を0と扱う", () => {
  const record = { ...input, status: "held" };
  const earlier = "2026-11-28T00:00";

  assert.equal(elapsedDays(record.receivedAt, earlier), 0);
  assert.equal(isReminderDue(record, earlier), false);
});

const transitionCases = [
  ["held", ["notified", "delivered", "returned", "notice"]],
  ["notified", ["delivered", "returned", "held"]],
  ["notice", ["held"]],
  ["delivered", []],
  ["returned", []],
];

for (const [status, expected] of transitionCases) {
  test(status + "で表示する状態変更の選択肢を確認する", () => {
    assert.deepEqual(nextStatuses(status), expected);
  });
}

for (const status of ["", "unknown", "__proto__"]) {
  test(`未知の現在状態「${status}」で状態変更を拒否する`, () => {
    assert.deepEqual(nextStatuses(status), []);
    const data = fixture();
    data.packages[0].status = status;
    failure(changePackageStatus(data, "held", { status: "notified" }, nowText));
  });
}

test("時計が巻き戻っても受領日時を変更せずに内容を更新できる", () => {
  const earlier = "2026-11-28T00:00";
  const next = success(
    updatePackage(fixture(), "held", { ...input, description: "内容を訂正" }, earlier),
  );
  const record = next.packages.find(({ id }) => id === "held");

  assert.equal(record.receivedAt, input.receivedAt);
  assert.equal(record.description, "内容を訂正");
});

test("時計が巻き戻った後に別の未来日時へ受領日時を編集できない", () => {
  failure(
    updatePackage(
      fixture(),
      "held",
      { ...input, receivedAt: "2026-11-28T00:01" },
      "2026-11-28T00:00",
    ),
  );
});

test("新規登録に未知の状態値を指定すると失敗する", () => {
  failure(registerPackage(fixture(), input, nowText, "new", "invalid"));
});

test("新規登録に空文字の状態を指定すると失敗する", () => {
  failure(registerPackage(fixture(), input, nowText, "new", ""));
});

test("空白だけの受領物IDでは登録できない", () => {
  failure(registerPackage(fixture(), input, nowText, "　"));
});

test("必須テキストの両端を整え、任意のメモを空欄で登録できる", () => {
  const next = success(
    registerPackage(
      fixture(),
      {
        ...input,
        description: "　控えの資料 \t",
        location: " 受付棚　",
        sender: " ",
        handling: "\t",
        reference: "　",
      },
      nowText,
      "new",
    ),
  );

  const actual = next.packages.find(({ id }) => id === "new");
  assert.deepEqual(actual, {
    ...input,
    id: "new",
    status: "held",
    description: "控えの資料",
    location: "受付棚",
    sender: "",
    handling: "",
    reference: "",
  });
});

test("現在と同じ分を受領時刻として登録できる", () => {
  const next = success(
    registerPackage(fixture(), { ...input, receivedAt: nowText }, nowText, "new"),
  );

  assert.equal(next.packages.find(({ id }) => id === "new").receivedAt, nowText);
});

test("同じ受領物IDの再送でデータが重複しない", () => {
  const next = success(registerPackage(fixture(), input, nowText, "new"));

  failure(registerPackage(next, input, nowText, "new"));
  assert.equal(next.packages.filter(({ id }) => id === "new").length, 1);
});

test("受領時刻と同じ分に本人連絡を記録できる", () => {
  const next = success(
    changePackageStatus(fixture(), "held", { status: "notified", at: input.receivedAt }, nowText),
  );

  assert.equal(next.packages.find(({ id }) => id === "held").notifiedAt, input.receivedAt);
});

test("連絡時刻と同じ分に返送を記録できる", () => {
  const data = fixture();
  const notified = data.packages.find(({ id }) => id === "notified");
  const next = success(
    changePackageStatus(data, "notified", { status: "returned", at: notified.notifiedAt }, nowText),
  );

  assert.equal(next.packages.find(({ id }) => id === "notified").returnedAt, notified.notifiedAt);
  assert.equal(notified.status, "notified");
});

test("不在票へ切り替えた記録をバックアップから復元できる", () => {
  const next = success(changePackageStatus(fixture(), "held", { status: "notice" }, nowText));

  assert.equal(next.packages.find(({ id }) => id === "held").status, "notice");
  assert.deepEqual(parseBackup(serializeBackup(next), now), next);
});

test("非表示の宛先がある不在票はそのまま預かり中に変更できない", () => {
  const data = fixture();
  data.recipients.find(({ id }) => id === "accounting").archived = true;

  failure(changePackageStatus(data, "notice", { status: "held" }, nowText));
});

test("非表示の宛先を使った既存履歴は宛先を維持して内容を編集できる", () => {
  const data = fixture();
  data.recipients.find(({ id }) => id === "accounting").archived = true;
  const delivered = data.packages.find(({ id }) => id === "delivered");
  const next = success(
    updatePackage(data, "delivered", { ...delivered, description: "議事録" }, nowText),
  );
  const actual = next.packages.find(({ id }) => id === "delivered");

  assert.equal(actual.recipientId, "accounting");
  assert.equal(actual.description, "議事録");
  assert.equal(actual.deliveredAt, delivered.deliveredAt);
});

const refusedChanges = [
  ["未知の状態への変更", "held", { status: "invalid" }],
  ["空文字の状態への変更", "held", { status: "" }],
  ["同じ状態への再送", "held", { status: "held" }],
  ["連絡を記録した直後の再送", "notified", { status: "notified" }],
  ["存在しない日付の返送", "held", { status: "returned", at: "2026-11-31T23:59" }],
  ["連絡より前の返送", "notified", { status: "returned", at: "2026-11-30T10:24" }],
  ["未知の引き渡し相手", "held", { status: "delivered", at: nowText, deliveredTo: "other" }],
];

for (const [label, id, change] of refusedChanges) {
  test(label + "で元の受領簿を変更しない", () => {
    const data = fixture();

    failure(changePackageStatus(data, id, change, nowText));
    assert.deepEqual(data, fixture());
  });
}

test("空白の代理メモは保存されない", () => {
  const next = success(
    changePackageStatus(
      fixture(),
      "held",
      { status: "delivered", at: nowText, deliveredTo: "proxy", proxyName: "　\t " },
      nowText,
    ),
  );

  assert.equal(next.packages.find(({ id }) => id === "held").proxyName, undefined);
  assert.deepEqual(parseBackup(serializeBackup(next), now), next);
});

test("片仮名を全角・半角の表記の違いを吸収して検索する", () => {
  const matches = filterPackages(fixture().packages, { query: "ｶｳﾝﾀｰ", status: "notice" });

  assert.deepEqual(
    matches.map(({ id }) => id),
    ["notice"],
  );
});

test("検索条件が全角空白とタブだけなら一覧を絞り込まない", () => {
  const { packages } = fixture();

  assert.deepEqual(filterPackages(packages, { query: "　\t " }), packages);
});

test("開始日が終了日より後の検索は0件になる", () => {
  const { packages } = fixture();

  assert.deepEqual(filterPackages(packages, { from: "2026-12-01", to: "2026-11-30" }), []);
});

test("受領物がない状態でも検索と並び替えは空の結果を返す", () => {
  assert.deepEqual(filterPackages([], { query: "小包", status: "held" }), []);
  assert.deepEqual(sortPackages([]), []);
});

test("検索文字列が一致しても状態・宛先・区分・期間の全条件に一致するときだけ返す", () => {
  const matches = filterPackages(fixture().packages, {
    query: "水濡れ",
    status: "delivered",
    recipientId: "accounting",
    categoryId: "mail",
    from: "2026-11-28",
    to: "2026-11-28",
  });

  assert.deepEqual(
    matches.map(({ id }) => id),
    ["delivered"],
  );
});

test("検索結果が0件の期間でも集計の各件数を0件で表示できる", () => {
  const stats = getStats(fixture(), { from: "2026-12-02" });

  assert.equal(stats.total, 0);
  assert.equal(stats.undelivered, 0);
  assert.equal(stats.delivered, 0);
  assert.ok(stats.byRecipient.every(({ count }) => count === 0));
  assert.ok(stats.byCategory.every(({ count }) => count === 0));
});

test("受領日時が同じ記録は元の並び順を保つ", () => {
  const { packages } = fixture();
  const simultaneous = packages.filter(({ receivedAt }) => receivedAt === input.receivedAt);

  assert.deepEqual(sortPackages(simultaneous), simultaneous);
});

test("すべてのシードIDは対応する静的詳細URLへ案内する", () => {
  for (const id of SEED_PACKAGE_IDS) {
    assert.equal(packageHref(id), "/packages/" + encodeURIComponent(id) + "/");
  }
});

const lookupIds = ["lookup", "new", "未登録", "../架空", "架空-📦/+?#&%"];

for (const id of lookupIds) {
  test(id + " の詳細リンクは照会URLから元のIDを復元できる", () => {
    const url = new URL(packageHref(id), "https://example.invalid");

    assert.equal(url.pathname, "/packages/lookup/");
    assert.equal(url.searchParams.get("id"), id);
  });
}
