import data from "../src/data.json" with { type: "json" };

// Original standalone builds for tests and illustration tooling.
export const presets = data.presets.map((b) => ({
  ...b,
  checks: b.checks.map((c) => c.join(" · ")),
}));
const categories = [
  "Intel",
  "Ryzen",
  "Refurbished",
  "Other",
  "CCTV",
  "Networking",
].map((name, i) => ({ id: "build_" + i, name, scope: "build" }));
export const seed = { builds: presets, categories, revision: 1 };
