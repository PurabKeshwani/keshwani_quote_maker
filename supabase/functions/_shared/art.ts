export const devices = [
  "Tower",
  "Gaming tower",
  "All-in-one",
  "Laptop",
  "Server",
  "Rack",
  "Printer",
  "Bullet camera",
  "Dome camera",
  "Wi-Fi camera",
  "DVR",
  "NVR",
  "Router",
  "Solar panel",
  "Speaker",
  "Projector",
  "UPS",
  "Phone",
  "CPU",
  "Fingerprint reader",
] as const;
export const frontItems = [
  "None",
  "Monitor",
  "Dual monitors",
  "Keyboard",
  "Printer",
  "Laptop",
  "Dome camera",
  "Bullet camera",
  "Recorder",
  "Router",
  "Battery",
  "Speaker",
  "Phone",
  "CPU",
] as const;
export const finishes = ["Graphite", "Silver", "White"] as const;
export const accents = [
  "Teal",
  "Blue",
  "Gold",
  "Coral",
  "Ice",
  "Lime",
] as const;
export type Art = {
  device: (typeof devices)[number];
  front: (typeof frontItems)[number];
  finish: (typeof finishes)[number];
  accent: (typeof accents)[number];
};
function accepts(values: readonly string[], s: unknown) {
  return typeof s === "string" && values.includes(s);
}
export function validArt(a: unknown): a is Art {
  const v = a as Art;
  return (
    !!v &&
    accepts(devices, v.device) &&
    accepts(frontItems, v.front) &&
    accepts(finishes, v.finish) &&
    accepts(accents, v.accent)
  );
}
export function cleanArt(a: Art): Art {
  const { device, front, finish, accent } = a;
  return { device, front, finish, accent };
}
export const artPrompt =
  'Design a complete miniature equipment setup for the build name. The first line (build name) takes priority. Use the parts for context. Include an art object {"device":"Tower","front":"Monitor","finish":"Graphite","accent":"Teal"}. Device is the large object in the back right. Front is the smaller object in front left. Use these exact strings. Device: ' +
  devices.join(", ") +
  ". Front: " +
  frontItems.join(", ") +
  ". Finish: " +
  finishes.join(", ") +
  ". Accent: " +
  accents.join(", ") +
  ". Prefer Tower + Monitor for ordinary PCs, Gaming tower + Monitor for RTX, RX and gaming PCs. Use None for tower only. Use Dual monitors if named. For surveillance, pair a DVR or NVR with the most relevant camera, or a camera with Recorder. Solar camera uses Solar panel with Bullet camera. Avoid duplicate hardware. Vary finish and accent between different builds. Do not output SVG markup.";
