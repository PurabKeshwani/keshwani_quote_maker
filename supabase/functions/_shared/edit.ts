import { cleanArt, validArt } from "./art.ts";
import type { Template, Category, Shop, Change } from "./shop.ts";
function check(condition: unknown, why: string): asserts condition {
  if (!condition) throw Error(why);
}
function text(s: unknown, max = 120) {
  check(
    typeof s === "string" && s.trim() && s.length <= max,
    "Check the name or description.",
  );
  return s.trim();
}
function price(rate: unknown): number | null {
  if (rate === null) return null;
  check(
    typeof rate === "number" &&
      Number.isFinite(rate) &&
      rate >= 0 &&
      rate < 10000000 &&
      Math.abs(rate * 100 - Math.round(rate * 100)) < 1e-6,
    "Use rupee prices with up to two decimal places.",
  );
  return rate;
}
export function plan(shop: Shop, change: Change) {
  const { kind, value: v, remove } = change;
  check(
    ["categories", "builds"].includes(kind) &&
      v &&
      typeof v.id === "string" &&
      /^[\w-]{1,72}$/.test(v.id),
    "Invalid selection.",
  );
  const id = v.id;
  const old = shop[kind].find((x) => x.id === id);
  const writes: {
    builds: Template[];
    categories: Category[];
  } = { builds: [], categories: [] };
  if (remove) {
    check(old, "This entry has already been removed.");
    if (kind === "categories") {
      const c = old as Category;
      check(shop.categories.length > 1, "Keep at least one category.");
      check(
        !shop.builds.some((b) => b.group === c.name),
        "Move the entries to another category first.",
      );
    }
    return { writes, removal: { kind, id } };
  }
  const name = text(v.name, 200);
  if (kind === "categories") {
    const c = v as Category;
    check(c.scope === "build", "Choose a build category.");
    check(
      !shop.categories.some(
        (x) => x.name.toLowerCase() === name.toLowerCase() && x.id !== id,
      ),
      "This category exists.",
    );
    writes.categories.push({ id, name, scope: "build" });
    if (old && name !== old.name)
      for (const b of shop.builds)
        if (b.group === old.name) writes.builds.push({ ...b, group: name });
  } else {
    const b = v as Template;
    check(
      shop.categories.some((c) => c.scope === "build" && c.name === b.group),
      "Choose a build category.",
    );
    check(
      Array.isArray(b.items) && b.items.length > 0 && b.items.length <= 200,
      "Use between 1 and 200 rows.",
    );
    const items: Template["items"] = b.items.map(([n, r, q]) => {
      const label = text(n, 200),
        rate = price(r);
      check(
        Number.isInteger(q) && q >= 0 && q <= 9999,
        "Quantity must be a whole number from 0 to 9,999.",
      );
      return [label, rate, q];
    });
    check(
      items.some((x) => x[2] > 0),
      "Include at least one row with a positive quantity.",
    );
    const before = old as Template | undefined;
    if (b.art) check(validArt(b.art), "Choose a valid build illustration.");
    writes.builds.push({
      art: b.art ? cleanArt(b.art) : undefined,
      id,
      name,
      group: b.group,
      alias: String(b.alias ?? "").slice(0, 150),
      items,
      checks:
        before && JSON.stringify(before.items) === JSON.stringify(items)
          ? before.checks
          : [],
    });
  }
  return { writes, removal: null };
}
