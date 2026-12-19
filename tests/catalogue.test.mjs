import test from "node:test";
import assert from "node:assert/strict";
import { seed } from "../scripts/seed.mjs";
import { plan } from "../supabase/functions/_shared/edit.ts";
import { buildLibrary } from "../supabase/functions/_shared/shop.ts";
import { withBuild, blank, defaults, calculate } from "../src/model.ts";

test("legacy cache keeps complete builds and drops item records, links and category icons", () => {
  const b = seed.builds.find((b) => b.id === "F18");
  const old = {
    revision: 1,
    inventory: [{ name: "Old item" }],
    builds: [{ ...b, partIds: ["old"] }],
    categories: [
      { ...seed.categories[0], icon: "CPU" },
      { scope: "part", name: "RAM" },
    ],
  };
  const clean = buildLibrary(old);
  assert.deepEqual(Object.keys(clean).sort(), [
    "builds",
    "categories",
    "revision",
  ]);
  assert.deepEqual(clean.categories, [seed.categories[0]]);
  assert.deepEqual(clean.builds[0].items, b.items);
  assert.ok(!("partIds" in clean.builds[0]));
  assert.equal(
    calculate(withBuild(blank(1, defaults), clean.builds[0])).total,
    3625000,
  );
});
test("manager rejects obsolete operations", () => {
  const value = { id: "old", name: "Part", scope: "part" };
  for (const kind of ["categories", "inventory"])
    assert.throws(() => plan(seed, { kind, value }));
  assert.throws(() => plan(seed, { kind: "inventory", value, remove: true }));
});
test("category rename updates linked templates and deletion requires reassignment", () => {
  const c = seed.categories.find((x) => x.name === "Intel");
  assert.throws(
    () => plan(seed, { kind: "categories", value: c, remove: true }),
    /Move/,
  );
  const { writes } = plan(seed, {
    kind: "categories",
    value: { ...c, name: "Replacement" },
  });
  assert.ok(
    writes.builds.length > 1 &&
      writes.builds.every((b) => b.group === "Replacement"),
  );
});
test("manual and imported rows keep separate rates and valid build art", () => {
  const value = {
    id: "new",
    name: "Cameras",
    group: "CCTV",
    art: {
      device: "DVR",
      front: "Dome camera",
      finish: "Graphite",
      accent: "Teal",
    },
    items: [
      ["Camera example", 123, 2],
      ["Camera example", 124, 1],
    ],
  };
  const { writes } = plan(seed, { kind: "builds", value });
  assert.deepEqual(writes.builds[0].items, value.items);
  assert.deepEqual(Object.keys(writes).sort(), ["builds", "categories"]);
  assert.deepEqual(writes.builds[0].art, value.art);
  for (const invalid of [
    { items: [["", 10, 1]] },
    { art: { ...value.art, device: "unrecognised equipment" } },
    { items: [["Part", -1, 1]] },
    { items: [["Part", 10, -1]] },
  ]) {
    assert.throws(() =>
      plan(seed, { kind: "builds", value: { ...value, ...invalid } }),
    );
  }
});
