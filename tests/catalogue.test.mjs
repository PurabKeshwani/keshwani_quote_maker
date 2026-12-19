import test from "node:test";
import assert from "node:assert/strict";
import { seed } from "../scripts/seed.mjs";
import { plan } from "../supabase/functions/_shared/edit.ts";
import { icons } from "../supabase/functions/_shared/shop.ts";
import {
  catalogue,
  withBuild,
  blank,
  defaults,
  calculate,
} from "../src/model.ts";
test("all managed catalogue items and their prices remain accessible", () => {
  assert.equal(seed.builds.length, 78);
  assert.equal(seed.inventory.length, 759);
  assert.equal(new Set(seed.inventory.map((p) => p.id)).size, 759);
  assert.equal(seed.inventory.filter((p) => p.legacy).length, 171);
  assert.equal(seed.inventory.filter((p) => p.rate === null).length, 36);
  assert.ok(seed.inventory.every((p) => icons.includes(p.icon)));
  assert.equal(catalogue(seed.builds, seed).length, 759);
  for (const b of seed.builds)
    b.items.forEach((row, i) => {
      if (row[0] === "Unnamed item") return;
      assert.equal(
        seed.inventory.find((p) => p.id === b.partIds[i])?.rate,
        row[1],
      );
    });
});
test("changing a linked rate preserves an existing quotation", () => {
  const b = seed.builds.find((b) => b.id === "F18");
  const d = withBuild(blank(1, defaults), b);
  const part = seed.inventory.find((p) => p.id === b.partIds[0]);
  const { writes } = plan(seed, {
    kind: "inventory",
    value: { ...part, rate: 12345 },
  });
  assert.equal(writes.builds.find((x) => x.id === b.id).items[0][1], 12345);
  assert.equal(calculate(d).total, 3625000);
  const { writes: unlinked } = plan(seed, {
    kind: "inventory",
    value: part,
    remove: true,
  });
  assert.equal(unlinked.builds.find((x) => x.id === b.id).partIds[0], null);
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
test("new drafts link matching items, deduplicate imports and validate quantities and icons", () => {
  const value = {
    id: "new",
    name: "Cameras",
    group: "CCTV",
    icon: "Dome camera",
    art: {
      device: "DVR",
      front: "Dome camera",
      finish: "Graphite",
      accent: "Teal",
    },
    items: [
      ["Camera example", 123, 2],
      ["Camera example", 123, 1],
    ],
  };
  const { writes } = plan(seed, { kind: "builds", value, addParts: true });
  assert.equal(writes.inventory.length, 1);
  assert.deepEqual(writes.builds[0].art, value.art);
  assert.equal(writes.builds[0].partIds[0], writes.inventory[0].id);
  for (const invalid of [
    { icon: "not an icon" },
    { art: { ...value.art, device: "unrecognised equipment" } },
    { items: [["Part", -1, 1]] },
    { items: [["Part", 10, -1]] },
  ]) {
    assert.throws(() =>
      plan(seed, { kind: "builds", value: { ...value, ...invalid } }),
    );
  }
});
