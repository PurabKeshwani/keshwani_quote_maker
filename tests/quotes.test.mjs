import { presets, seed } from "../scripts/seed.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  calculate,
  fresh,
  buildTotal,
  withBuild,
  saveQuote,
  blank,
  pasteRows,
  line,
  code,
  quoteText,
} from "../src/model.ts";
test("presets reconcile with original totals except incomplete rows", () => {
  const { draft } = fresh(presets.find((b) => b.id === "F18"));
  assert.equal(presets.length, 78);
  assert.equal(calculate(draft).total, 3625000);
  for (const b of presets) {
    const q = calculate(withBuild(draft, b));
    if (!q.error) assert.equal(q.total, buildTotal(b), b.id);
    else
      assert.ok(
        b.items.some(
          ([name, rate, n]) =>
            n > 0 && (!name || name === "Unnamed item" || rate == null),
        ),
        b.id,
      );
  }
});
test("tax after discount, optional items and paise rounding", () => {
  const { draft: d, settings } = fresh(presets.find((b) => b.id === "F18"));
  d.lines = [line("RAM", "10.15", 2), line("UPS", "", 0)];
  Object.assign(d.charges, {
    assembly: "5",
    discount: "1",
    gstMode: "extra",
    gstRate: "18",
  });
  const a = calculate(d);
  assert.equal(a.gst, 437);
  assert.equal(a.total, 2867);
  assert.ok(!quoteText({ draft: d, settings }).includes("UPS"));
  d.charges.discount = "100";
  assert.ok(calculate(d).error);
});
test("pasting the 3 editable columns from Sheets preserves remaining rows", () => {
  const rows = pasteRows(
    [line(), line(), line("CPU", 100)],
    0,
    0,
    "SSD\t2\t₹1,500\r\nRAM\t1\t560\n",
  );
  assert.deepEqual(
    rows.map((x) => x.rate),
    ["1500", "560", "100"],
  );
  assert.equal(rows[0].qty, "2");
});
test("save and revise only the requested number", () => {
  const a = saveQuote(fresh(presets.find((b) => b.id === "F18")));
  const b = saveQuote({ ...a, draft: blank(a.seq, a.settings) });
  const c = saveQuote({ ...b, editQuote: a.history[0] });
  assert.equal(c.history.length, 2);
  assert.equal(code(c.seq), "KC-0003");
  assert.equal(c.draft.number, 2);
});
