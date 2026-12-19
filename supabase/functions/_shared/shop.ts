export const icons = [
  "PC",
  "Gaming PC",
  "Monitor",
  "Processor",
  "Motherboard",
  "Memory",
  "Storage",
  "Graphics",
  "Cabinet",
  "Power",
  "Cooling",
  "Keyboard",
  "Mouse",
  "Wi-Fi",
  "Printer",
  "Laptop",
  "Audio",
  "Security",
  "Tools",
  "Box",
  "CCTV",
  "Camera",
  "IP camera",
  "Dome camera",
  "Bullet camera",
  "Wi-Fi camera",
  "PTZ camera",
  "Solar camera",
  "Doorbell",
  "Solar panel",
  "BNC connector",
  "DC connector",
  "RJ45",
  "Coaxial",
  "Network cable",
  "Balun",
  "Junction box",
  "DVR",
  "NVR",
  "Server",
  "Rack",
  "PoE switch",
  "Router",
  "Access point",
  "CCTV power",
  "UPS",
  "Battery",
  "Hard disk",
  "SD card",
  "Microphone",
  "Siren",
  "Sensor",
  "Mount",
  "Conduit",
  "Installation",
] as const;
export const colors = ["Jade", "Blue", "Amber", "Slate", "Red"] as const;
export type Category = {
  id: string;
  name: string;
  icon: string;
  scope: "build" | "part";
};
export type Part = {
  id: string;
  name: string;
  category: string;
  icon: string;
  rate: number | null;
  stock?: number | null;
  details?: string;
  legacy?: unknown;
};
export type Template = {
  art?: import("./art.ts").Art;
  id: string;
  name: string;
  group: string;
  icon?: string;
  badge?: string;
  tone?: string;
  alias?: string;
  items: [string, number | null, number][];
  checks: string[];
  partIds?: (string | null)[];
};
export type Shop = {
  revision: number;
  categories: Category[];
  inventory: Part[];
  builds: Template[];
};
export type Kind = "categories" | "inventory" | "builds";
export type Change = {
  kind: Kind;
  value: Category | Part | Template;
  remove?: boolean;
  addParts?: boolean;
};
export function partKey(name: string, price: number | null) {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim() +
    "|" +
    price
  );
}
const rules: [RegExp, string, string][] = [
  [/bnc/i, "connectors", "BNC connector"],
  [/dc (pin|connector|jack)/i, "connectors", "DC connector"],
  [/rj.?45/i, "connectors", "RJ45"],
  [/balun/i, "connectors", "Balun"],
  [/coax|rg.?59/i, "cable", "Coaxial"],
  [/solar panel/i, "solar", "Solar panel"],
  [/solar.*cam/i, "cameras", "Solar camera"],
  [/\bdvr\b/i, "recorders", "DVR"],
  [/\bnvr\b/i, "recorders", "NVR"],
  [/ptz/i, "cameras", "PTZ camera"],
  [/dome/i, "cameras", "Dome camera"],
  [/bullet/i, "cameras", "Bullet camera"],
  [/wi.?fi.*cam/i, "cameras", "Wi-Fi camera"],
  [/ip.*cam/i, "cameras", "IP camera"],
  [/camera|webcam/i, "cameras", "Camera"],
  [/poe/i, "network", "PoE switch"],
  [/server rack|\brack\b/i, "network", "Rack"],
  [/server/i, "network", "Server"],
  [/router/i, "network", "Router"],
  [/cat.?[56]|cable/i, "cable", "Network cable"],
  [/install|labor|labour/i, "services", "Installation"],
  [/cctv/i, "extra", "CCTV"],
  [
    /^(mb|m b|mother|mobo)|\b(h[1-7]\d\d|b[45678]\d\d|z[56789]\d\d)\b/i,
    "mb",
    "Motherboard",
  ],
  [
    /^(procc?|cpu|intel|amd|core|i[3579]|ryzen)|\b(ryzen|i[3579]|pentium|celeron)\b/i,
    "cpu",
    "Processor",
  ],
  [/ssd|hdd|nvme|hard disk|sata/i, "storage", "Storage"],
  [/keyboard|key mouse|key board|\bmouse\b|kbm/i, "kbm", "Keyboard"],
  [/graphic|geforce|rtx|gtx|radeon|gpu/i, "gpu", "Graphics"],
  [/ram|ddr|\b\d+\s?gb\s?d[345]/i, "ram", "Memory"],
  [/cabinet|case|cabnit/i, "case", "Cabinet"],
  [/wi.?fi/i, "network", "Wi-Fi"],
  [/monitor|\bled\b|\blcd\b/i, "monitor", "Monitor"],
  [/cooler|fan|aio/i, "cooler", "Cooling"],
  [/ups/i, "psu", "UPS"],
  [/smps|power supply|psu/i, "psu", "Power"],
  [/printer|laserjet/i, "extra", "Printer"],
  [/speaker/i, "extra", "Audio"],
  [/antivirus|secure/i, "extra", "Security"],
];
export function identify(name: string) {
  const match = rules.find(([r]) => r.test(name.trim()));
  return { category: match?.[1] ?? "extra", icon: match?.[2] ?? "Box" };
}
