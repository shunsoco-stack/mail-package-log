/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const test = require("node:test");
const {
  addDays,
  datePart,
  elapsedDays,
  formatDateTime,
  isDate,
  isDateTime,
  japanDateTime,
  timePart,
} = require("../src/lib/dates.ts");
const {
  isReminderDue,
  isUndelivered,
  reminderText,
  STATUS_LABELS,
} = require("../src/lib/status.ts");
const { input, nowText } = require("./fixtures.js");

const japanTimeCases = [
  ["2026-11-30T14:59:59Z", "2026-11-30T23:59"],
  ["2026-11-30T15:00:00Z", "2026-12-01T00:00"],
  ["2026-12-31T20:19:21Z", "2027-01-01T05:19"],
  ["2024-02-28T15:07:09Z", "2024-02-29T00:07"],
  ["2024-02-29T15:59:00Z", "2024-03-01T00:59"],
];

for (const [instant, expected] of japanTimeCases) {
  test(instant + " を日本時間の " + expected + " に変換する", () => {
    assert.equal(japanDateTime(new Date(instant)), expected);
  });
}

const invalidDates = [
  "2026-02-29",
  "2026-11-31",
  "2026-01-00",
  "2026-00-01",
  "2026-13-01",
  "2026-1-09",
  "2026-01-09Z",
  20260109,
  null,
];

for (const value of invalidDates) {
  test(JSON.stringify(value) + " は日付として扱わない", () => {
    assert.equal(isDate(value), false);
  });
}

test("うるう日の有効な日付を認識する", () => assert.equal(isDate("2024-02-29"), true));

const invalidTimes = [
  "2026-12-01T24:00",
  "2026-12-01T00:60",
  "2026-12-01T0:00",
  "2026-12-01T00:00Z",
  "2026-12-01T00:00:00",
  "2026-12-01 00:00",
  "2026-11-31T00:00",
  undefined,
];

for (const value of invalidTimes) {
  test(JSON.stringify(value) + " は受領日時として扱わない", () => {
    assert.equal(isDateTime(value), false);
  });
}

test("日本時間の日時を日付と時刻に分ける", () => {
  assert.equal(isDateTime(nowText), true);
  assert.equal(datePart(nowText), "2026-12-01");
  assert.equal(timePart(nowText), "00:10");
  assert.equal(formatDateTime(nowText), "2026-12-01 00:10");
});

test("月初の前日と年末の翌日を求める", () => {
  assert.equal(addDays("2024-03-01", -1), "2024-02-29");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});

const ageCases = [
  ["当日の受領", "2026-12-01T00:06", 0, false],
  ["前日の受領", "2026-11-30T00:10", 1, false],
  ["ちょうど2日前の受領", "2026-11-29T00:10", 2, true],
  ["日付が2回変わった受領", "2026-11-29T23:59", 2, true],
  ["3日前の受領", "2026-11-28T23:59", 3, true],
];

for (const [label, receivedAt, days, reminderDue] of ageCases) {
  test(label + "の経過日数と催促の判定", () => {
    assert.equal(elapsedDays(receivedAt, nowText), days);
    assert.equal(isReminderDue({ ...input, receivedAt, status: "held" }, nowText), reminderDue);
  });
}

const statusCases = [
  ["held", "預かり中", true],
  ["notified", "本人へ連絡済み", true],
  ["delivered", "渡し済み", false],
  ["notice", "不在票のみ", false],
  ["returned", "差出人へ返送", false],
];

for (const [status, label, undelivered] of statusCases) {
  test(status + " の日本語表示と未渡し判定", () => {
    assert.ok(STATUS_LABELS[status].startsWith(label));
    assert.equal(isUndelivered({ ...input, status }), undelivered);
    assert.equal(isReminderDue({ ...input, status }, nowText), undelivered);
  });
}

test("催促文面に宛先、受領物、預かり場所が入る", () => {
  const message = reminderText({ ...input, status: "held" }, "総務室", nowText);

  for (const text of ["総務室", input.description, input.location]) {
    assert.ok(message.includes(text));
  }
});
