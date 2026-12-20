import { chromium } from "playwright";
import { mkdir, readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import assert from "node:assert/strict";
const url = process.env.APP_URL || "http://127.0.0.1:4176";
const dir = ".test-results/phone/";
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
});
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  acceptDownloads: true,
  deviceScaleFactor: 1,
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(12000);
const find = (s) => page.locator(s);
const btn = (name) => page.getByRole("button", { name, exact: true });
const tap = async (name) => btn(name).tap();
const snap = async (name) => {
  await page.waitForTimeout(245);
  await page.screenshot({ path: dir + name + ".png" });
  const sizes = await page.evaluate(() =>
    [
      document.documentElement,
      ...document.querySelectorAll(
        ".pocket,dialog[open],.p-scroll,.p-library,.p-more,.preview",
      ),
    ]
      .filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth + 2)
      .map((el) => [el.className, el.clientWidth, el.scrollWidth]),
  );
  assert.deepEqual(sizes, [], name + " overflow " + JSON.stringify(sizes));
};
const fill = (sel, v) => find(sel).fill(v);
const amount = async () =>
  Number((await find(".p-price strong").innerText()).replace(/[^\d.]/g, ""));
const resize = async (w, h) => page.setViewportSize({ width: w, height: h });
try {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", {
      configurable: true,
      value: () => false,
    });
  });
  await page.goto(url);
  await find(".p-customer").waitFor({ timeout: 31000 });
  await page.evaluate(() => document.fonts.ready);
  await snap("home");
  assert.equal(await find('a[href="/manage"]').count(), 0);
  await tap("Builds");
  await snap("builds");
  await fill("#library-search", "5700g");
  await find(".choice .fav").first().tap();
  await tap("Show favourites");
  await find(".pick").first().tap();
  await find(".p-customer").waitFor();
  const start = await amount();
  assert.ok(start > 0);
  await find(".p-customer").tap();
  await fill("#customer", "Demo customer");
  await page.getByLabel("Phone number").fill("9876500000");
  await page.getByLabel("Prepared by").selectOption({ index: 1 });
  await page.getByLabel("Quote note").fill("Delivery included");
  await snap("customer");
  await tap("Done");
  await find(".p-line").first().tap();
  await snap("edit");
  const price = Number(await find("#row-rate").inputValue()),
    qty = Number(await find("#row-qty").inputValue());
  await fill("#row-rate", String(price + 100));
  await tap("Increase quantity");
  await tap("Next item");
  await tap("Done");
  const changed = start + 100 * qty + price + 100;
  assert.equal(await amount(), changed);
  await tap("Add row");
  await fill("#row-name", "Installation & wiring");
  await fill("#row-rate", "250");
  await tap("Done");
  assert.equal(await amount(), changed + 250);
  await tap("Undo");
  assert.equal(await amount(), changed);
  await tap("Redo");
  assert.equal(await amount(), changed + 250);
  await find(".p-line").last().tap();
  await tap("Remove item");
  assert.equal(await amount(), changed);
  await find(".p-price").tap();
  await find(".charges input").first().fill("125");
  await find(".charges input").nth(1).fill("25");
  await find(".charges select").selectOption("extra");
  await snap("charges");
  await tap("Done");
  assert.equal(await amount(), Math.round((changed + 100) * 118) / 100);
  await tap("Save");
  await btn("Update").waitFor();
  await tap("History");
  await snap("history");
  await find(".pick").first().tap();
  await tap("Preview");
  await btn("Download PDF").waitFor();
  await snap("preview");
  const saveFile = async (name) => {
    const [f] = await Promise.all([
      page.waitForEvent("download"),
      tap("Download PDF"),
    ]);
    await f.saveAs(dir + name + ".pdf");
    return (
      await PDFDocument.load(await readFile(dir + name + ".pdf"))
    ).getPageCount();
  };
  assert.equal(await saveFile("single"), 1);
  await tap("Close");
  await tap("More");
  await snap("more");
  await tap("Shop settings");
  await snap("settings");
  await tap("Close");
  await find(".p-menu button").first().tap();
  await snap("account");
  await tap("Close");
  await tap("Quote");
  await resize(320, 568);
  await snap("narrow");
  await tap("Preview");
  await snap("narrow-preview");
  await tap("Close");
  await resize(844, 390);
  await snap("landscape");
  await resize(390, 844);
  await tap("Add row");
  await find("#row-name").evaluate((el) => {
    const data = new DataTransfer();
    data.setData(
      "text/plain",
      Array.from(
        { length: 48 },
        (_, i) =>
          "Outdoor cable segment " +
          (i + 1) +
          " with weatherproof enclosure, clamps and external mounting accessories\t2\t100",
      ).join("\n"),
    );
    el.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  await tap("Apply rows");
  await tap("Preview");
  await btn("Download PDF").waitFor();
  assert.ok((await saveFile("multi")) >= 3);
  await tap("Close");
  // Test the file-sharing payload without opening a device share sheet or sending anything.
  await page.evaluate(() => {
    Object.defineProperty(navigator, "canShare", {
      configurable: true,
      value: ({ files }) => files[0].type === "application/pdf",
    });
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async ({ files }) => {
        window.testFile = await files[0].slice(0, 4).text();
      },
    });
  });
  await tap("Preview");
  await tap("Share PDF");
  await page.waitForFunction(() => window.testFile === "%PDF");
  await tap("Close");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.context().setOffline(true);
  await page.reload();
  await find(".p-customer").waitFor();
  assert.match(await find(".p-customer").innerText(), /Demo customer/);
  await tap("Preview");
  await btn("Download PDF").waitFor();
  await tap("Close");
  await page.context().setOffline(false);
  await page.goto(url + "/manage");
  await find(".desktop-only").waitFor();
  assert.equal(await find("#pin").count(), 0);
  await snap("desktop-only");
  assert.deepEqual(errors, []);
  console.log(
    "PASS mobile quote flow, favourites, manual edits, undo, charges, history, PDF, desktop-only manager, offline restore",
  );
} catch (e) {
  await page.screenshot({ path: dir + "failure.png" });
  console.log(errors);
  throw e;
} finally {
  await browser.close();
}
