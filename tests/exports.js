/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const test = require("node:test");
const {
  backupFilename,
  parseBackup,
  serializeBackup,
  validateBackup,
} = require("../src/lib/backup.ts");
const { csvFilename, packagesCsv } = require("../src/lib/csv.ts");
const { createSeed } = require("../src/lib/seed.ts");
const { loadStoredData, saveStoredData, STORAGE_KEY } = require("../src/lib/storage.ts");
const { fixture, now } = require("./fixtures.js");

test("CSVはUTF-8 BOMと日本語の見出しで始まる", () => {
  const csv = packagesCsv(fixture());

  assert.deepEqual([...Buffer.from(csv).subarray(0, 3)], [239, 187, 191]);
  assert.ok(csv.slice(1).startsWith('"受領日時（日本時間）","区分","内容","宛先"'));
});

test("CSVには引き渡しと返送の記録、表示名が含まれる", () => {
  const csv = packagesCsv(fixture());

  assert.match(csv, /"郵便","整理用の封筒","経理担当","受付担当"/);
  assert.match(csv, /"渡し済み","","2026-11-29 09:30","代理","経理室の代理"/);
  assert.match(csv, /"差出人へ返送".*"2026-11-30 09:30"/);
});

test("CSVは空の絞り込みでも見出しとCRLFを書き出す", () => {
  const csv = packagesCsv(fixture(), []);

  assert.equal(csv.split("\r\n").length, 2);
  assert.ok(csv.endsWith("\r\n"));
});

test("CSVに渡した絞り込み結果を出力する", () => {
  const data = fixture();
  const csv = packagesCsv(data, [data.packages[0]]);

  assert.match(csv, /会議資料の小包/);
  assert.doesNotMatch(csv, /整理用の封筒/);
});

test("CSVのカンマ、引用符、改行を一つのセルにまとめる", () => {
  const data = fixture();
  data.packages[0].description = '資料, "青"\n予備あり';

  assert.ok(packagesCsv(data).includes('"資料, ""青""\n予備あり"'));
});

for (const value of ["=1+2", "+123", "-123", "@SUM(1)", "  =123", "\t企画"]) {
  test(JSON.stringify(value) + " はCSVで数式として評価されない形にする", () => {
    const data = fixture();
    data.packages[0].description = value;

    assert.ok(packagesCsv(data).includes("\"'" + value + '"'));
  });
}

test("CSVとJSONのファイル名は日本時間の日付を含む", () => {
  assert.equal(csvFilename(now), "受領簿_2026-12-01.csv");
  assert.equal(backupFilename(now), "受領簿_バックアップ_2026-12-01.json");
});

test("JSON書き出しを読み込み直すとすべての情報が復元される", () => {
  const data = fixture();

  assert.deepEqual(parseBackup(serializeBackup(data), now), data);
  assert.deepEqual(parseBackup("\uFEFF" + serializeBackup(data), now), data);
});

const invalidDocuments = [
  ["空のテキスト", ""],
  ["壊れたJSON", '{"version":1,}'],
  ["配列", "[]"],
  ["null", "null"],
  ["受領簿と無関係なJSON", '{"title":"メモ"}'],
];

for (const [label, value] of invalidDocuments) {
  test("バックアップの読み込みで" + label + "を拒否する", () => {
    assert.throws(() => parseBackup(value, now), Error);
  });
}

const invalidBackups = [
  [
    "未対応バージョン",
    (data) => {
      data.version = 2;
    },
  ],
  [
    "区分なし",
    (data) => {
      data.categories = [];
    },
  ],
  [
    "受領担当なし",
    (data) => {
      data.staff = [];
    },
  ],
  [
    "不正な宛先種類",
    (data) => {
      data.recipients[0].kind = "location";
    },
  ],
  [
    "重複する宛先ID",
    (data) => {
      data.recipients.push(data.recipients[0]);
    },
  ],
  [
    "重複する受領物ID",
    (data) => {
      data.packages.push(data.packages[0]);
    },
  ],
  [
    "重複する区分ID",
    (data) => {
      data.categories.push(data.categories[0]);
    },
  ],
  [
    "参照先のない宛先",
    (data) => {
      data.packages[0].recipientId = "missing";
    },
  ],
  [
    "参照先のない区分",
    (data) => {
      data.packages[0].categoryId = "missing";
    },
  ],
  [
    "参照先のない受領担当",
    (data) => {
      data.packages[0].staffId = "missing";
    },
  ],
  [
    "無効な宛先の未渡し",
    (data) => {
      data.recipients[0].archived = true;
    },
  ],
  [
    "存在しない日付",
    (data) => {
      data.packages[0].receivedAt = "2026-11-31T01:10";
    },
  ],
  [
    "未来の受領",
    (data) => {
      data.packages[0].receivedAt = "2026-12-01T00:15";
    },
  ],
  [
    "連絡日時なし",
    (data) => {
      delete data.packages[1].notifiedAt;
    },
  ],
  [
    "受領前の連絡日時",
    (data) => {
      data.packages[1].notifiedAt = "2026-11-29T00:09";
    },
  ],
  [
    "未来の連絡日時",
    (data) => {
      data.packages[1].notifiedAt = "2026-12-01T00:11";
    },
  ],
  [
    "渡し日時なし",
    (data) => {
      delete data.packages[2].deliveredAt;
    },
  ],
  [
    "受領前の渡し日時",
    (data) => {
      data.packages[2].deliveredAt = "2026-11-28T09:00";
    },
  ],
  [
    "連絡前の渡し日時",
    (data) => {
      data.packages[2].notifiedAt = "2026-11-29T09:31";
    },
  ],
  [
    "未来の渡し日時",
    (data) => {
      data.packages[2].deliveredAt = "2026-12-01T00:11";
    },
  ],
  [
    "渡し相手なし",
    (data) => {
      delete data.packages[2].deliveredTo;
    },
  ],
  [
    "渡し相手の誤り",
    (data) => {
      data.packages[2].deliveredTo = "unknown";
    },
  ],
  [
    "本人受け取りに代理メモが混在",
    (data) => {
      data.packages[2].deliveredTo = "recipient";
    },
  ],
  [
    "返送日時なし",
    (data) => {
      delete data.packages[4].returnedAt;
    },
  ],
  [
    "受領前の返送日時",
    (data) => {
      data.packages[4].returnedAt = "2026-11-29T00:09";
    },
  ],
  [
    "未来の返送日時",
    (data) => {
      data.packages[4].returnedAt = "2026-12-01T00:11";
    },
  ],
  [
    "預かり中に渡し日時が混在",
    (data) => {
      data.packages[0].deliveredAt = "2026-11-30T09:30";
    },
  ],
  [
    "不在票に連絡日時が混在",
    (data) => {
      data.packages[3].notifiedAt = "2026-12-01T00:08";
    },
  ],
  [
    "記載のない状態",
    (data) => {
      data.packages[0].status = null;
    },
  ],
  [
    "文字列でないメモ",
    (data) => {
      data.packages[0].handling = ["水濡れ注意"];
    },
  ],
];

for (const [label, damage] of invalidBackups) {
  test("バックアップの検証で" + label + "を拒否する", () => {
    const data = fixture();
    damage(data);

    assert.throws(() => validateBackup(data, now), Error);
  });
}

test("保存キーが存在しないとき現在日付の既定データを表示する", () => {
  const storage = {
    getItem(key) {
      assert.equal(key, "mpl:v1");
      return null;
    },
  };

  assert.deepEqual(loadStoredData(storage, now), { data: createSeed(now), recovered: false });
});

test("壊れた保存データは既定データに戻して通知用フラグを返す", () => {
  const storage = { getItem: () => "{" };

  assert.deepEqual(loadStoredData(storage, now), { data: createSeed(now), recovered: true });
});

test("整合しない保存データも既定データに戻す", () => {
  const data = fixture();
  data.packages[0].recipientId = "missing";

  assert.equal(loadStoredData({ getItem: () => serializeBackup(data) }, now).recovered, true);
});

test("保存先へ設定した内容を読み込み直せる", () => {
  const data = fixture();
  const entries = new Map();
  const storage = { setItem: entries.set.bind(entries), getItem: entries.get.bind(entries) };

  saveStoredData(storage, data);

  assert.equal(entries.size, 1);
  assert.equal(entries.get(STORAGE_KEY), serializeBackup(data));
  assert.deepEqual(loadStoredData(storage, now), { data, recovered: false });
});

test("URL化できない文字を含む受領物IDをバックアップで拒否する", () => {
  const data = fixture();
  data.packages[0].id = "\uD800";

  assert.throws(() => parseBackup(serializeBackup(data), now), Error);
});

test("正しいUnicode文字を含む受領物IDはバックアップで維持する", () => {
  const data = fixture();
  data.packages[0].id = "架空-📦";

  assert.equal(parseBackup(serializeBackup(data), now).packages[0].id, "架空-📦");
});

test("端末の時計が巻き戻っても保存済みの受領簿は既定データで上書きしない", () => {
  const data = fixture();
  data.packages[0].receivedAt = "2026-12-01T00:10";
  const storage = { getItem: () => serializeBackup(data) };
  const earlier = new Date("2026-11-30T15:05:00Z");

  assert.deepEqual(loadStoredData(storage, earlier), { data, recovered: false });
  assert.throws(() => parseBackup(serializeBackup(data), earlier), Error);
});
