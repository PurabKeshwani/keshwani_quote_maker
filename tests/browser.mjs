import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const url = process.env.APP_URL || "http://127.0.0.1:4174";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
});
const errors = [];
const path = ".test-results/";
await mkdir(path, { recursive: true });
async function open() {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  });
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(url);
  await page.waitForSelector("#customer", { timeout: 16000 });
  return page;
}
try {
  const p = await open();
  const key = (k) => p.keyboard.press(k);
  const active = () => p.evaluate(() => document.activeElement.id);
  const total = () => p.locator(".total strong").textContent();
  await p.screenshot({ path: path + "desktop.png" });
  assert.equal(
    await total(),
    await p.locator(".pick[aria-pressed=true] small").innerText(),
  );
  await key("Control+k");
  await p.waitForSelector("#library-search:focus");
  await p.keyboard.type("5700g");
  await key("Enter");
  await p.waitForSelector("#customer:focus");
  assert.equal(await total(), "₹63,900");
  await p.keyboard.type("Keyboard test");
  await key("F6");
  await p.waitForTimeout(70);
  assert.equal(await active(), "cell-0-2");
  await p.keyboard.type("22000");
  assert.equal(await total(), "₹64,300");
  await key("Enter");
  assert.equal(await active(), "cell-1-2");
  await key("ArrowLeft");
  assert.equal(await active(), "cell-1-1");
  await key("Control+z");
  assert.equal(await total(), "₹63,900");
  await key("Control+y");
  assert.equal(await total(), "₹64,300");
  await key("Control+Enter");
  await p.waitForSelector("#cell-2-0:focus");
  await key("Control+Delete");
  await p.waitForTimeout(60);
  assert.equal(await total(), "₹64,300");
  assert.equal(await p.getByText("Find part").count(), 0);
  assert.equal(await p.locator(".sheet th").count(), 6);
  await key("F4");
  assert.equal(await p.locator("dialog[open]").count(), 0);
  await p.locator("#add-row").click();
  await p.waitForSelector("#cell-9-0:focus");
  await p.keyboard.type("Custom cable");
  await key("Tab");
  await p.keyboard.type("2");
  await key("Tab");
  await p.keyboard.type("150");
  assert.equal(await total(), "₹64,600");
  await key("Control+Delete");
  await p.waitForTimeout(40);
  await key("Control+s");
  await p.getByText("KC-0001 saved to History").waitFor();
  await key("Alt+p");
  await p.getByRole("dialog").waitFor();
  await p.screenshot({ path: path + "preview.png" });
  await key("Escape");
  await p.evaluate(() => (window.print = () => (window.printed = true)));
  await key("Control+p");
  await p.waitForFunction(() => window.printed);
  await p.pdf({
    path: path + "quotation.pdf",
    format: "A4",
    printBackground: true,
  });
  await p.emulateMedia({ media: "print" });
  await p.screenshot({ path: path + "print.png", fullPage: true });
  await p.emulateMedia({ media: "screen" });
  await key("Alt+n");
  await p.waitForSelector("#library-search:focus");
  await p.getByRole("button", { name: "History", exact: true }).click();
  await p.locator(".pick").first().click();
  assert.equal(await total(), "₹64,300");
  await p.getByRole("button", { name: "Draft", exact: true }).click();
  await p.getByRole("button", { name: "Builds", exact: true }).click();
  await p.locator(".pick").first().click();
  await p.waitForSelector("#customer:focus");
  await p.keyboard.type("Second customer");
  await key("Control+Shift+s");
  await p.waitForSelector("dialog input:focus");
  await p.keyboard.type("Office computer");
  await key("Enter");
  await p.getByRole("heading", { name: "Office computer" }).waitFor();
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.reload();
  await p.waitForSelector("#customer");
  assert.equal(await p.inputValue("#customer"), "Second customer");
  await p.context().setOffline(true);
  await p.reload();
  await p.waitForSelector("#customer");
  assert.equal(await p.inputValue("#customer"), "Second customer");
  await p.context().setOffline(false);
  await p.setViewportSize({ width: 1024, height: 650 });
  await p.screenshot({ path: path + "zoom.png" });
  await p.setViewportSize({ width: 390, height: 850 });
  await p.locator(".pocket .p-customer").waitFor();
  assert.match(await p.locator(".p-customer").innerText(), /Second customer/);
  assert.equal(await p.locator('a[href="/manage"]').count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "PASS: keyboard, totals, undo, manual rows, history, print, build creation, offline reload, phone handoff",
  );
  if (process.env.TEST_EMAIL) {
    const login = async (page) => {
      await page.getByRole("button", { name: "Sign in to sync" }).click();
      await page.locator('input[name="email"]').fill(process.env.TEST_EMAIL);
      await page
        .locator('input[name="password"]')
        .fill(process.env.TEST_PASSWORD);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await page
        .locator(".cloud")
        .filter({ hasText: "Synced" })
        .waitFor({ timeout: 30000 });
    };
    await p.setViewportSize({ width: 1366, height: 768 });
    await login(p);
    await p.fill("#customer", "Restore check");
    await p
      .locator(".cloud")
      .filter({ hasText: "Synced" })
      .waitFor({ timeout: 30000 });
    const other = await open();
    await login(other);
    assert.equal(await other.inputValue("#customer"), "Restore check");
    await other.getByRole("button", { name: "History", exact: true }).click();
    await other.locator(".pick").first().click();
    assert.equal(await other.locator(".total strong").textContent(), "₹64,300");
    assert.deepEqual(errors, []);
    console.log(
      "PASS: Supabase signed-in restore of edited draft, build and quote from a clean browser",
    );
  }
} finally {
  await browser.close();
}
