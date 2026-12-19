import { cleanArt, validArt } from "./art.ts";
import {
  icons,
  colors,
  partKey,
  identify,
  type Template,
  type Part,
  type Category,
  type Shop,
  type Change,
} from "./shop.ts";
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
function icon(s: string) {
  check((icons as readonly string[]).includes(s), "Choose a valid icon.");
  return s;
}
export function plan(shop: Shop, change: Change) {
  const { kind, value: v, remove, addParts } = change;
  check(
    ["categories", "inventory", "builds"].includes(kind) &&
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
    inventory: Part[];
  } = { builds: [], inventory: [], categories: [] };
  if (remove) {
    check(old, "This entry has already been removed.");
    if (kind === "categories") {
      const c = old as Category;
      check(
        shop.categories.filter((x) => x.scope === c.scope).length > 1,
        "Keep at least one category.",
      );
      check(
        c.scope === "build"
          ? !shop.builds.some((b) => b.group === c.name)
          : !shop.inventory.some((p) => p.category === id),
        "Move the entries to another category first.",
      );
    }
    if (kind === "inventory") {
      for (const b of shop.builds)
        if (b.partIds?.includes(id))
          writes.builds.push({
            ...b,
            partIds: b.partIds.map((p) => (p === id ? null : p)),
          });
    }
    return { writes, removal: { kind, id } };
  }
  const name = text(v.name, 200);
  if (kind === "categories") {
    const c = v as Category;
    check(
      ["part", "build"].includes(c.scope) &&
        (!old || (old as Category).scope === c.scope),
      "Invalid category type.",
    );
    check(
      !shop.categories.some(
        (x) =>
          x.scope === c.scope &&
          x.name.toLowerCase() === name.toLowerCase() &&
          x.id !== id,
      ),
      "This category exists.",
    );
    writes.categories.push({ id, name, scope: c.scope, icon: icon(c.icon) });
    if (old && c.scope === "build" && name !== old.name)
      for (const b of shop.builds)
        if (b.group === old.name) writes.builds.push({ ...b, group: name });
  } else if (kind === "inventory") {
    const item = v as Part;
    const rate = price(item.rate);
    check(
      shop.categories.some((c) => c.scope === "part" && c.id === item.category),
      "Choose a part category.",
    );
    check(
      item.stock == null ||
        (Number.isInteger(item.stock) &&
          item.stock >= 0 &&
          item.stock < 10000000),
      "Stock must be a whole number.",
    );
    check(
      !shop.inventory.some(
        (p) => p.id !== id && partKey(p.name, p.rate) === partKey(name, rate),
      ),
      "A part with this name and rate already exists.",
    );
    writes.inventory.push({
      id,
      name,
      category: item.category,
      icon: icon(item.icon),
      rate,
      stock: item.stock ?? null,
      details: String(item.details ?? "").slice(0, 500),
      legacy: (old as Part)?.legacy,
    });
    for (const b of shop.builds)
      if (b.partIds?.includes(id)) {
        writes.builds.push({
          ...b,
          items: b.items.map((row, i) =>
            b.partIds?.[i] === id ? [name, rate, row[2]] : row,
          ),
        });
      }
  } else {
    const b = v as Template;
    check(
      shop.categories.some((c) => c.scope === "build" && c.name === b.group),
      "Choose a build category.",
    );
    check(
      Array.isArray(b.items) && b.items.length > 0 && b.items.length <= 200,
      "Use between 1 and 200 parts.",
    );
    const parts = new Map(
      shop.inventory.map((p) => [partKey(p.name, p.rate), p]),
    );
    const partIds: (string | null)[] = [];
    const items: Template["items"] = b.items.map(([n, r, q]) => {
      const label = text(n, 200),
        rate = price(r);
      check(
        Number.isInteger(q) && q >= 0 && q <= 9999,
        "Quantity must be a whole number from 0 to 9,999.",
      );
      const key = partKey(label, rate);
      let part = parts.get(key);
      if (!part && addParts && label !== "Unnamed item") {
        const info = identify(label);
        const category =
          shop.categories.find((c) => c.id === info.category) ??
          shop.categories.find((c) => c.scope === "part")!;
        part = {
          name: label,
          rate,
          id: crypto.randomUUID(),
          category: category.id,
          icon: info.icon,
        };
        writes.inventory.push(part);
        parts.set(key, part);
      }
      partIds.push(part?.id ?? null);
      return [label, rate, q];
    });
    check(
      items.some((x) => x[2] > 0),
      "Include at least one part with a positive quantity.",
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
      partIds,
      checks:
        before && JSON.stringify(before.items) === JSON.stringify(items)
          ? before.checks
          : [],
      icon: b.icon ? icon(b.icon) : undefined,
      badge: b.badge ? icon(b.badge) : undefined,
      tone: (colors as readonly string[]).includes(b.tone ?? "")
        ? b.tone
        : "Jade",
    });
  }
  return { writes, removal: null };
}
