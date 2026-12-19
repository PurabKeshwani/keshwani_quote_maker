import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const url = process.env.APP_URL || "http://127.0.0.1:4174";
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") console.log(m.text().slice(0, 130));
});
p.setDefaultTimeout(22000);
await mkdir(".test-results", { recursive: true });
const snap = async (name) =>
  p.screenshot({ path: ".test-results/" + name + ".png" });
const button = (name) => p.getByRole("button", { name, exact: true });
try {
  await p.goto(url + "/manage");
  await p.waitForSelector("#pin");
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(480);
  await snap("pin");
  assert.equal(await p.getAttribute("#pin", "type"), "text");
  const pin = process.env.MANAGER_PIN;
  if (!pin) throw Error("Set MANAGER_PIN for live tests.");
  await p.keyboard.type(pin.slice(0, 3));
  await p.waitForTimeout(400);
  await p.keyboard.type(pin.slice(-1));
  await p.waitForSelector(".manager");
  await snap("manager");
  await button("Icon").click();
  await snap("build-illustration");
  assert.equal(await p.locator("button button").count(), 0);
  const [download] = await Promise.all([
    p.waitForEvent("download"),
    button("Save SVG").click(),
  ]);
  await download.saveAs(".test-results/example.svg");
  await button("Icon").click();
  assert.equal(await button("Inventory").count(), 0);
  assert.equal(await p.getByText("From inventory").count(), 0);
  await button("Categories").click();
  assert.equal(
    await p.locator(".entry-form select,.entry-form button").count(),
    0,
  );
  await snap("categories");
  await button("Builds").click();
  await button("New").click();
  await p.fill("#manage-name", "Keyboard draft");
  await p.keyboard.press("Control+Enter");
  await p.waitForSelector("#desc-0:focus");
  await p.keyboard.type("BNC connector");
  await p.getByLabel("Rate 1", { exact: true }).fill("25");
  await p.getByLabel("Qty 1", { exact: true }).fill("8");
  assert.equal(await p.locator(".manage-total b").innerText(), "₹200");
  await button("Discard").click();
  await button("Paste Excel").click();
  await p
    .locator("textarea")
    .fill(
      "4 Camera CCTV Kit\nPart\tQty\tRate\nDome camera\t4\t1400\nDVR\t1\t4500\nBNC connector\t8\t20",
    );
  if (process.env.TEST_AI) {
    await button("Create draft").click();
    await p.waitForSelector(".bench-scroll details pre", {
      state: "attached",
      timeout: 35000,
    });
    assert.equal(await p.locator(".manage-total b").innerText(), "₹10,260");
    await snap("ai-draft");
    await p.fill("#manage-name", "4 Dome Cameras with DVR");
    await button("AI icon").click();
    await p.waitForSelector(".design-tools", { timeout: 35000 });
    assert.match(
      await p.locator(".design-tools .build-art").getAttribute("aria-label"),
      /DVR|camera|Recorder/i,
    );
    await snap("ai-icon");
    const examples = await p.evaluate(() => {
      const art = Array.from(
        document.querySelectorAll(".manage-list .build-art"),
      );
      const scenes = [
        "Core i5 12th Gen · Tower",
        "Gaming tower",
        "Server +",
        "All-in-one +",
      ].map((name) =>
        art.find((svg) => svg.getAttribute("aria-label").includes(name)),
      );
      scenes.push(document.querySelector(".design-tools .build-art"));
      return scenes.filter(Boolean).map((svg) => svg.outerHTML);
    });
    const gallery = await b.newPage({
      viewport: { width: 168 * examples.length, height: 174 },
      deviceScaleFactor: 2,
    });
    await gallery.setContent(
      `<style>body{margin:0;display:flex;justify-content:space-around;align-items:center;background:#f2f7f6;height:100vh}svg{width:136px;height:136px}</style>${examples.join("")}`,
    );
    await gallery.screenshot({ path: ".test-results/build-icons.png" });
    await gallery.close();
    await button("Discard").click();
  } else await p.keyboard.press("Escape");
  await p.setViewportSize({ width: 1080, height: 700 });
  await snap("compact");
  await button("Lock").click();
  await p.waitForSelector("#pin");
  assert.deepEqual(errors, []);
  console.log(
    "PASS: PIN, library, manual rows, build categories, SVG, import dialog, lock",
    process.env.TEST_AI ? "and live Groq draft/icon" : "",
  );
} catch (e) {
  await snap("failure");
  console.log(errors);
  throw e;
} finally {
  await b.close();
}
