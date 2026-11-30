/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const test = require("node:test");
const { validateBackup } = require("../src/lib/backup.ts");
const { datePart, isDateTime, japanDateTime } = require("../src/lib/dates.ts");
const { createSeed, SEED_PACKAGE_IDS } = require("../src/lib/seed.ts");
const { isReminderDue, isUndelivered } = require("../src/lib/status.ts");

const seedClocks = [
  ["月初の午前0時ちょうど", "2026-11-30T15:00:00Z"],
  ["月初の午前0時台", "2026-11-30T15:39:00Z"],
  ["朝", "2026-12-01T23:23:00Z"],
  ["午後", "2026-12-02T05:53:00Z"],
  ["月末の23時台", "2026-12-31T14:50:00Z"],
  ["年始の午前0時台", "2026-12-31T15:03:00Z"],
  ["うるう年の月末", "2024-02-29T14:24:00Z"],
  ["月末の朝", "2026-04-29T23:15:00Z"],
];

for (const [label, instant] of seedClocks) {
  test(label + "の既定データは日時の前後関係を保つ", () => {
    const clock = new Date(instant);
    const current = japanDateTime(clock);
    const seed = createSeed(clock);

    for (const { receivedAt, notifiedAt, deliveredAt, returnedAt } of seed.packages) {
      assert.ok(isDateTime(receivedAt));
      assert.ok(receivedAt <= current);

      for (const event of [notifiedAt, deliveredAt, returnedAt].filter(Boolean)) {
        assert.ok(isDateTime(event));
        assert.ok(
          event >= receivedAt && event <= current,
          [receivedAt, event, current].join(" → "),
        );
      }

      if (notifiedAt && (deliveredAt || returnedAt)) {
        assert.ok(notifiedAt <= (deliveredAt ?? returnedAt));
      }
    }

    assert.deepEqual(validateBackup(seed, clock), seed);
  });

  test(label + "の既定データに今日の到着と古い未渡しが揃う", () => {
    const clock = new Date(instant);
    const current = japanDateTime(clock);
    const { packages } = createSeed(clock);
    const arrivals = packages.filter(
      ({ receivedAt }) => datePart(receivedAt) === datePart(current),
    );
    const undelivered = packages.filter(isUndelivered);
    const due = packages.filter((entry) => isReminderDue(entry, current));
    const delivered = packages.filter(({ status }) => status === "delivered");

    assert.ok(packages.length >= 15 && packages.length <= 25);
    assert.ok(arrivals.length >= 2 && arrivals.length <= 3);
    assert.ok(undelivered.length >= 3);
    assert.ok(due.length >= 2);
    assert.ok(delivered.length > packages.length / 2);
  });
}

const example = createSeed(new Date("2026-12-01T07:00:00Z"));

test("すべての既定IDを静的詳細ルートで使える", () => {
  const ids = example.packages.map(({ id }) => id).sort();

  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual([...SEED_PACKAGE_IDS].sort(), ids);
});

test("既定の宛先は個人と部署を含み、受付と総務の担当が揃う", () => {
  assert.ok(example.recipients.length >= 5 && example.recipients.length <= 7);
  assert.equal(new Set(example.recipients.map(({ kind }) => kind)).size, 2);
  assert.ok(example.staff.length >= 2 && example.staff.length <= 3);
  assert.ok(example.staff.some(({ name }) => name.includes("受付")));
  assert.ok(example.staff.some(({ name }) => name.includes("総務")));
});

test("既定の内容メモと入力済みの補足メモは同じ文章を繰り返さない", () => {
  for (const key of ["description", "sender", "handling"]) {
    const values = example.packages.map((entry) => entry[key]).filter(Boolean);

    assert.equal(new Set(values).size, values.length, key + " の内容に重複");
  }
});

test("既定の名前は日本語の昇順・降順で並ばない", () => {
  const names = example.recipients.map(({ name }) => name);
  const ascending = [...names].sort((first, second) => first.localeCompare(second, "ja"));

  assert.notDeepEqual(names, ascending);
  assert.notDeepEqual(names, ascending.toReversed());
});

for (const field of ["categoryId", "recipientId", "staffId", "status"]) {
  test("既定の " + field + " は短い周期で繰り返さない", () => {
    const values = example.packages.map((entry) => entry[field]);

    for (const period of [1, 2, 3, 4, 5, 6]) {
      assert.ok(values.slice(period).some((value, index) => value !== values[index]));
    }
  });
}

test("既定の受領時刻に十分なばらつきがある", () => {
  const times = example.packages.map(({ receivedAt }) => receivedAt.slice(11));
  const minuteValues = times.map((time) => time.slice(3));

  assert.ok(new Set(times).size >= 10);
  assert.ok(new Set(minuteValues).size >= 8);
});

test("既定の照会番号に長い数字の羅列を使わない", () => {
  for (const { reference } of example.packages) {
    assert.doesNotMatch(reference, /\d{8,}/);
  }
});
