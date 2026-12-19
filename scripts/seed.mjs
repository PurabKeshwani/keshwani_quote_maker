import { writeFileSync } from "node:fs";
import data from "../src/data.json" with { type: "json" };
import { partKey, identify } from "../supabase/functions/_shared/shop.ts";
const inventory = new Map();
const catIcons = {
  cpu: "Processor",
  mb: "Motherboard",
  ram: "Memory",
  storage: "Storage",
  gpu: "Graphics",
  case: "Cabinet",
  psu: "Power",
  cooler: "Cooling",
  monitor: "Monitor",
  kbm: "Keyboard",
  extra: "Box",
};
const categories = data.original.cats.map(({ id, name }) => ({
  id,
  name,
  icon: catIcons[id],
  scope: "part",
}));
for (const [i, [name, icon]] of [
  ["Intel", "Processor"],
  ["Ryzen", "Processor"],
  ["Refurbished", "PC"],
  ["Other", "Box"],
  ["CCTV", "CCTV"],
  ["Networking", "Server"],
].entries()) {
  categories.push({ id: "build_" + i, name, icon, scope: "build" });
}
for (const [id, name, icon] of [
  ["cameras", "Cameras", "CCTV"],
  ["recorders", "Recorders", "NVR"],
  ["connectors", "Connectors", "BNC connector"],
  ["cable", "Cables", "Coaxial"],
  ["network", "Networking", "PoE switch"],
  ["solar", "Solar", "Solar panel"],
  ["services", "Services", "Installation"],
  ["surveillance", "CCTV accessories", "Mount"],
])
  categories.push({ id, name, icon, scope: "part" });
function add(name, rate, meta = {}) {
  if (name === "Unnamed item") return null;
  const key = partKey(name, rate);
  if (!inventory.has(key))
    inventory.set(key, {
      id: "part_" + String(inventory.size + 1).padStart(4, "0"),
      name,
      rate,
      ...identify(name),
      ...meta,
    });
  return inventory.get(key).id;
}
for (const item of data.original.items)
  add(item.name, item.price, {
    id: item.id,
    category: item.cat,
    icon: item.cat === "extra" ? identify(item.name).icon : catIcons[item.cat],
    legacy: item,
    details: item.desc || "",
  });
for (const [name, rate] of data.extras) add(name, rate);
export const presets = data.presets.map((b) => ({
  ...b,
  checks: b.checks.map((c) => c.join(" · ")),
  partIds: b.items.map(([n, r]) => add(n, r)),
}));
for (const [category, names] of Object.entries({
  cameras: [
    "IP camera",
    "Dome camera",
    "Bullet camera",
    "Wi-Fi camera",
    "PTZ camera",
    "Solar camera",
    "Camera",
    "Doorbell",
  ],
  recorders: ["DVR", "NVR"],
  connectors: ["BNC connector", "DC connector", "RJ45", "Balun"],
  solar: ["Solar panel"],
  network: ["Server", "Rack", "PoE switch", "Router", "Access point"],
  cable: ["Coaxial", "Network cable", "Conduit"],
  surveillance: [
    "Junction box",
    "CCTV power",
    "Battery",
    "Hard disk",
    "SD card",
    "Microphone",
    "Siren",
    "Sensor",
    "Mount",
  ],
  services: ["Installation"],
}))
  for (const icon of names) add(icon, null, { category, icon });
export const seed = {
  builds: presets,
  inventory: [...inventory.values()],
  categories,
  revision: 1,
};
if (process.argv.includes("--generate")) {
  const sql = [
    "-- Imported quotation templates, deduplicated part/price variants and unpriced CCTV components.",
  ];
  for (const kind of ["categories", "inventory", "builds"]) {
    const rows = seed[kind];
    for (let i = 0; i < rows.length; i += 80)
      sql.push(
        "insert into public.kc_" +
          kind +
          "(id,value) values\n" +
          rows
            .slice(i, i + 80)
            .map(
              (row) =>
                "('" +
                row.id +
                "', '" +
                JSON.stringify(row).replaceAll("'", "''") +
                "'::jsonb)",
            )
            .join(",\n") +
          ";",
      );
  }
  writeFileSync(
    "supabase/migrations/20261219194100_seed.sql",
    sql.join("\n") + "\n",
  );
  console.log(categories.length, inventory.size, presets.length);
}
