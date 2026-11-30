import { buffer } from "node:stream/consumers";
import { expect, test } from "@playwright/test";

const storageKey = "mpl:v1";

async function storedLedger(page) {
  return page.evaluate((key) => localStorage.getItem(key), storageKey);
}

async function fillNewReceipt(page, description) {
  await page.goto("/packages/new/");
  await page.getByRole("combobox", { name: "区分", exact: true }).selectOption({ label: "郵便" });
  await page.getByLabel("内容のメモ").fill(description);
  await page.getByRole("combobox", { name: "宛先", exact: true }).selectOption({ label: "企画室" });
  await page.getByRole("combobox", { name: "受領した担当者" }).selectOption({ label: "受付担当" });
  await page.getByLabel("預かり場所").fill("書類トレー");
  return page.getByRole("button", { name: "受領を登録", exact: true });
}

async function expectReceipt(page, description) {
  await expect(page).toHaveURL(/\/packages\/lookup\/\?id=/);
  await expect(page.getByRole("heading", { level: 1, name: description })).toBeVisible();
}

for (const width of [375, 390]) {
  test(`${width}px の主要画面が横にはみ出さない`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const screens = [
      ["/", "受付の受領状況", "今日届いたもの"],
      ["/packages/", "受領簿", "検索・絞り込み"],
      ["/packages/new/", "新規受領を登録", "受領内容"],
      ["/packages/drawing-envelope/", "図面の差し替え封筒", "状態の変更"],
      ["/packages/lookup/?id=drawing-envelope", "図面の差し替え封筒", "状態の変更"],
      ["/people/", "宛先と担当", "宛先"],
      ["/stats/", "受領の集計", "集計期間"],
      ["/backup/", "バックアップ", "データを書き出す"],
      ["/about/", "このデモについて", "保存先と初期化"],
    ];

    for (const [url, title, content] of screens) {
      await test.step(url, async () => {
        await page.goto(url);
        await expect(page.locator("html")).toHaveAttribute("lang", "ja");
        const main = page.getByRole("main");
        await expect(main.getByRole("heading", { level: 1, name: title })).toBeVisible();
        await expect(main.getByRole("heading", { name: content, exact: true })).toBeVisible();
        const scrollWidth = await page.evaluate(() =>
          Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
        );
        expect(scrollWidth).toBeLessThanOrEqual(width);
      });
    }
  });
}

test("モバイルメニューはキーボードで開けて、操作領域は44px以上になる", async ({ page }) => {
  await page.goto("/");
  const menu = page.getByRole("navigation", { name: "メインメニュー" });
  const more = menu.getByRole("button", { name: "その他" });

  for (const control of [...(await menu.getByRole("link").all()), more]) {
    const area = await control.boundingBox();
    expect(area?.width).toBeGreaterThanOrEqual(44);
    expect(area?.height).toBeGreaterThanOrEqual(44);
  }

  await more.press("Enter");
  await expect(more).toHaveAttribute("aria-expanded", "true");
  await menu.getByRole("link", { name: "バックアップ" }).press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "バックアップ" })).toBeVisible();
});

test("受領を二重送信しても一件だけ登録し、状態を更新できる", async ({ page }) => {
  const description = "動作確認用の厚紙封筒";
  const submit = await fillNewReceipt(page, description);

  // ナビゲーションが完了する前にブラウザーから続けて送信する。
  await submit.evaluate((button) => {
    button.form.requestSubmit(button);
    button.form.requestSubmit(button);
  });
  await expectReceipt(page, description);
  const saved = JSON.parse(await storedLedger(page));
  expect(saved.packages.filter((record) => record.description === description)).toHaveLength(1);

  const change = page.getByRole("region", { name: "状態の変更" });
  await change
    .getByRole("combobox", { name: "変更先の状態" })
    .selectOption({ label: "本人へ連絡済み" });
  await change.getByRole("button", { name: "状態を更新" }).press("Enter");
  await expect(page.getByText("状態を更新しました。")).toBeVisible();
  await page.reload();
  await expectReceipt(page, description);
  await expect(page.getByText("本人へ連絡済み", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "受領簿へ戻る" }).click();
  const search = page.getByRole("searchbox", { name: "キーワード" });
  await search.fill("この検索語に一致する荷物はありません");
  await expect(page.getByRole("heading", { name: /受領記録.*0件/ })).toBeVisible();
  await page.getByRole("button", { name: "条件をクリア" }).press("Enter");
  await expect(search).toHaveValue("");
  await search.fill(description);
  await expect(page.getByRole("link", { name: new RegExp(description) })).toHaveCount(1);
});

test("JSON の書き出し・初期化・復元で新規受領記録が戻る", async ({ page }) => {
  const description = "復元確認用の資料袋";
  await (await fillNewReceipt(page, description)).click();
  await expectReceipt(page, description);
  const detailUrl = page.url();
  await page.goto("/backup/");
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "バックアップを書き出す（JSON）" }).click();
  const download = await downloading;
  const backup = await buffer(await download.createReadStream());

  const reset = page.getByRole("button", { name: "既定データに戻す", exact: true });
  await page.setViewportSize({ width: 390, height: 180 });
  await reset.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(
    true,
  );
  const cancel = dialog.getByRole("button", { name: "キャンセル" });
  await expect(cancel).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(JSON.parse(await storedLedger(page)).packages).toEqual(
    expect.arrayContaining([expect.objectContaining({ description })]),
  );

  await reset.click();
  await dialog.getByRole("button", { name: "既定に戻す", exact: true }).click();
  await expect(dialog).toBeHidden();
  expect(JSON.parse(await storedLedger(page)).packages).not.toEqual(
    expect.arrayContaining([expect.objectContaining({ description })]),
  );

  await page.getByLabel("バックアップを読み込む（JSON）").setInputFiles({
    name: download.suggestedFilename(),
    mimeType: "application/json",
    buffer: backup,
  });
  await dialog.getByRole("button", { name: "復元する", exact: true }).click();
  await expect(page.getByText("バックアップから復元しました。")).toBeVisible();

  await page.goto(detailUrl);
  await expectReceipt(page, description);
});

test("壊れたバックアップを選んでも保存済みの記録を上書きしない", async ({ page }) => {
  const description = "書き換えない資料袋";
  await (await fillNewReceipt(page, description)).click();
  await expectReceipt(page, description);
  const detailUrl = page.url();
  const before = await storedLedger(page);
  expect(before).toContain(description);
  await page.goto("/backup/");
  await page.getByLabel("バックアップを読み込む（JSON）").setInputFiles({
    name: "壊れたバックアップ.json",
    mimeType: "application/json",
    buffer: Buffer.from("{"),
  });
  await expect(
    page.getByRole("alert").filter({ hasText: "JSONを読み込めませんでした" }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(await storedLedger(page)).toBe(before);
  await page.goto(detailUrl);
  await expectReceipt(page, description);
});

test("見つからない詳細URLから受領簿へ戻れる", async ({ page }) => {
  for (const [url, heading, backLink] of [
    ["/packages/lookup/", "受領記録が見つかりません", "受領簿へ戻る"],
    ["/packages/lookup/?id=missing-test-record", "受領記録が見つかりません", "受領簿へ戻る"],
    ["/packages/missing-test-record/", "ページが見つかりません", "受領簿を開く"],
  ]) {
    await test.step(url, async () => {
      await page.goto(url);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      await page.getByRole("link", { name: backLink }).click();
      await expect(page.getByRole("heading", { level: 1, name: "受領簿" })).toBeVisible();
    });
  }
});

test("壊れた保存データを開いても元の内容を保持する", async ({ page }) => {
  const corrupt = "{";
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "受付の受領状況" })).toBeVisible();
  await page.evaluate(({ key, value }) => localStorage.setItem(key, value), {
    key: storageKey,
    value: corrupt,
  });
  await page.reload();
  await expect(
    page.getByRole("alert").filter({ hasText: "保存済みの受領簿を読み込めません" }),
  ).toBeVisible();
  expect(await storedLedger(page)).toBe(corrupt);
});
