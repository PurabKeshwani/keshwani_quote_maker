import type { Template, Shop } from "../supabase/functions/_shared/shop.ts";
import { partKey, identify } from "../supabase/functions/_shared/shop.ts";
export type Build = Template;
export type Line = { id: string; name: string; rate: string; qty: string };
export type Charges = {
  assembly: string;
  discount: string;
  gstRate: string;
  gstMode: string;
};
export type Settings = Omit<Charges, "discount"> & {
  shop: string;
  address: string;
  phone: string;
  terms: string;
  valid: number;
  logo?: string;
};
export type Draft = {
  number: number;
  date: string;
  customer: { name: string; phone: string; note: string };
  preparer: string | null;
  charges: Charges;
  presetId: string | null;
  presetName?: string;
  lines: Line[];
  checks: string[];
};
export type Quote = { draft: Draft; settings: Settings };
export type Desk = {
  seq: number;
  draft: Draft;
  settings: Settings;
  builds: Record<string, Build>;
  favorites: string[];
  history: Quote[];
  editQuote?: Quote | null;
};
export const preparers: Record<string, string> = {
  rishabh: "Rishabh Keshwani",
  amit: "Amit Keshwani",
};
export const defaults: Settings = {
  shop: "Keshwani Computers",
  phone: "",
  address: "",
  terms:
    "Prices are subject to change and stock availability. Warranty as per manufacturer terms.",
  valid: 3,
  assembly: "0",
  gstMode: "none",
  gstRate: "18",
};
export const featured = [
  "F18",
  "K19",
  "F32",
  "A17",
  "F48",
  "A157",
  "K83",
  "A49",
  "K143",
  "F89",
];
export const today = () => new Date().toLocaleDateString("sv-SE");
export const dateLabel = (s: string) =>
  new Date(s.length === 10 ? s + "T12:00" : s).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export const code = (n: number) => "KC-" + String(n).padStart(4, "0");
export function line(
  name = "",
  rate: string | number | null = "",
  qty: string | number = 1,
): Line {
  return {
    id: crypto.randomUUID(),
    name,
    rate: String(rate ?? ""),
    qty: String(qty),
  };
}
export function withBuild(d: Draft, b: Build): Draft {
  return {
    ...d,
    presetId: b.id,
    presetName: b.name,
    checks: b.checks,
    lines: b.items.map((i) => line(...i)),
  };
}
export function blank(number: number, s: Settings): Draft {
  return {
    number,
    date: today(),
    customer: { name: "", phone: "", note: "" },
    preparer: null,
    charges: {
      assembly: s.assembly,
      discount: "",
      gstMode: s.gstMode,
      gstRate: s.gstRate,
    },
    presetId: null,
    lines: [],
    checks: [],
  };
}
export function fresh(starter?: Build): Desk {
  return {
    seq: 1,
    settings: defaults,
    builds: {},
    history: [],
    favorites: [],
    draft: starter
      ? withBuild(blank(1, defaults), starter)
      : blank(1, defaults),
  };
}
export const active = (s: Desk): Quote =>
  s.editQuote ?? { draft: s.draft, settings: s.settings };
export function applyDraft(s: Desk, draft: Draft): Desk {
  return s.editQuote
    ? { ...s, editQuote: { ...s.editQuote, draft } }
    : { ...s, draft };
}
export function saveQuote(s: Desk): Desk {
  const q = active(s),
    n = q.draft.number;
  return {
    ...s,
    seq: Math.max(s.seq, n + 1),
    draft: s.draft.number === n ? q.draft : s.draft,
    history: [q, ...s.history.filter((x) => x.draft.number !== n)],
  };
}
const fmt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
export const money = (p: number) => "₹" + fmt.format(p / 100);
export const pretty = (value: string) =>
  value && validPrice(value) ? fmt.format(Number(value)) : value;
export const validPrice = (s: string) =>
  /^\d{0,7}(?:\.\d{0,2})?$/.test(s) && /\d/.test(s);
const paise = (s: string) => (validPrice(s) ? Math.round(Number(s) * 100) : 0);
export function lineError(l: Line) {
  if (!/^\d{1,4}$/.test(l.qty)) return "qty";
  if (+l.qty === 0) return "";
  if (!l.name.trim() || l.name.trim() === "Unnamed item") return "name";
  if (!validPrice(l.rate)) return "rate";
  return "";
}
export const buildTotal = (b: Build) =>
  b.items.reduce(
    (sum, [, rate, qty]) => sum + Math.round((rate ?? 0) * 100) * qty,
    0,
  );
export function calculate(d: Draft) {
  const rows = d.lines
    .filter((l) => !lineError(l) && +l.qty > 0)
    .map((l) => ({
      ...l,
      price: paise(l.rate),
      amount: paise(l.rate) * Number(l.qty),
    }));
  const subtotal = rows.reduce((a, l) => a + l.amount, 0);
  const c = d.charges,
    assembly = rows.length ? paise(c.assembly) : 0,
    discount = paise(c.discount);
  const net = subtotal + assembly - discount;
  const gst =
    c.gstMode === "extra" ? Math.round((net * paise(c.gstRate)) / 10000) : 0;
  const invalid = d.lines.find(lineError);
  const error = invalid
    ? "Check the highlighted part, quantity or rate."
    : !rows.length
      ? "Add a part with a quantity above zero."
      : c.assembly && !validPrice(c.assembly)
        ? "Enter a valid assembly charge."
        : c.discount && !validPrice(c.discount)
          ? "Enter a valid discount."
          : net < 0
            ? "Discount exceeds the quote amount."
            : c.gstMode === "extra" &&
                (!validPrice(c.gstRate) || Number(c.gstRate) > 100)
              ? "Enter GST from 0 to 100%."
              : !Number.isSafeInteger(net + gst)
                ? "Quote total is too large. Check your quantities."
                : !d.date
                  ? "Choose a quotation date."
                  : "";
  return {
    rows,
    subtotal,
    assembly,
    discount,
    gst,
    total: net + gst,
    invalid,
    error,
  };
}
export const normalize = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
export function matches(text: string, query: string) {
  const s = normalize(text);
  return normalize(query)
    .split(" ")
    .every((t) => s.includes(t));
}
export function catalogue(builds: Build[], shop: Shop) {
  const categories = new Map(shop.categories.map((c) => [c.id, c.name]));
  const result = new Map(
    shop.inventory.map((p) => [
      partKey(p.name, p.rate),
      {
        name: p.name,
        rate: p.rate,
        icon: p.icon,
        search: p.name + " " + (categories.get(p.category) ?? ""),
      },
    ]),
  );
  for (const b of builds)
    for (const [name, rate] of b.items) {
      const k = partKey(name, rate);
      const saved = result.get(k);
      if (saved) saved.search += " " + b.name;
      else if (name !== "Unnamed item" && !shop.builds.includes(b))
        result.set(k, {
          name,
          rate,
          icon: identify(name).icon,
          search: name + " " + b.name,
        });
    }
  return [...result.values()].sort(
    (a, b) => Number(a.rate === null) - Number(b.rate === null),
  );
}
export function pasteRows(
  lines: Line[],
  start: number,
  column: number,
  text: string,
) {
  const out = lines.slice();
  text
    .trimEnd()
    .split(/\r?\n/)
    .forEach((row, i) => {
      const item = { ...(out[start + i] ?? line()) };
      row.split("\t").forEach((s, j) => {
        const key = (["name", "qty", "rate"] as const)[column + j];
        if (key)
          item[key] = key === "name" ? s.trim() : s.replace(/[₹,\s]/g, "");
      });
      out[start + i] = item;
    });
  return out;
}
export function quoteText({ draft: d, settings: s }: Quote) {
  const a = calculate(d);
  return [
    s.shop,
    s.phone,
    s.address,
    "Quotation " + code(d.number) + " · " + dateLabel(d.date),
    d.preparer && "Prepared by " + preparers[d.preparer],
    d.customer.name && "For " + d.customer.name,
    ...a.rows.map((l) => l.name + " × " + l.qty + " — " + money(l.amount)),
    a.assembly ? "Assembly " + money(a.assembly) : "",
    a.discount ? "Discount −" + money(a.discount) : "",
    a.gst ? "GST (" + d.charges.gstRate + "%) " + money(a.gst) : "",
    "Total " + money(a.total),
    d.customer.note,
    s.terms,
    +s.valid
      ? "Valid for " + s.valid + " day" + (+s.valid === 1 ? "" : "s") + "."
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}
