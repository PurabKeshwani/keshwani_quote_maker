// Explicit opt-in integration test. Writes only uniquely named temporary fixtures.
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
const { VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, MANAGER_PIN } =
  process.env;
if (!MANAGER_PIN) throw Error("MANAGER_PIN required");
const db = createClient(VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY);
let session = "";
async function call(action, fields = {}, status = 200) {
  const { data, error } = await db.functions.invoke("kc-manager", {
    body: { session, action, ...fields },
  });
  if (error?.context?.status === status) return;
  if (error)
    throw Error(
      error.context?.json
        ? (await error.context.json()).message
        : error.message,
    );
  assert.equal(status, 200);
  return data;
}
await call("read", {}, 401);
const login = await call("unlock", { pin: MANAGER_PIN });
session = login.session;
let shop = login.shop;
const counts = (s) => [
  s.builds.length,
  s.inventory.length,
  s.categories.length,
];
const before = counts(shop);
const id = crypto.randomUUID();
const category = {
  id: "test-c-" + id,
  name: "Test " + id,
  scope: "part",
  icon: "Dome camera",
};
const part = {
  id: "test-p-" + id,
  name: "Camera " + id,
  category: category.id,
  icon: "IP camera",
  rate: 123.45,
  stock: 9,
  details: "private",
};
const build = {
  id: "test-b-" + id,
  name: "Test " + id,
  group: "CCTV",
  icon: "CCTV",
  badge: "Rack",
  tone: "Blue",
  art: {
    device: "DVR",
    front: "Dome camera",
    finish: "Graphite",
    accent: "Teal",
  },
  items: [[part.name, part.rate, 2]],
};
async function edit(kind, value, remove = false) {
  shop = await call("edit", {
    revision: shop.revision,
    change: { kind, value, remove },
  });
}
try {
  await edit("categories", category);
  await edit("inventory", part);
  await edit("builds", build);
  await call(
    "edit",
    {
      revision: shop.revision - 1,
      change: { kind: "categories", value: category },
    },
    409,
  );
  await edit("inventory", { ...part, rate: 543.21 });
  const { data: pub, error } = await db.rpc("kc_shop", { known: 0 });
  assert.equal(error, null);
  assert.equal(pub.builds.find((b) => b.id === build.id).items[0][1], 543.21);
  assert.deepEqual(pub.builds.find((b) => b.id === build.id).art, build.art);
  const publicPart = pub.inventory.find((p) => p.id === part.id);
  assert.ok(
    publicPart && !("stock" in publicPart) && !("details" in publicPart),
  );
  assert.ok((await db.rpc("kc_full_catalog")).error);
  console.log(
    "PASS: auth gate, create, stale save, linked price update, saved icon, private fields",
  );
} finally {
  try {
    shop = await call("read");
    for (const [kind, item] of [
      ["builds", build],
      ["inventory", part],
      ["categories", category],
    ]) {
      if (shop[kind].some((x) => x.id === item.id))
        await edit(kind, item, true);
    }
    assert.deepEqual(counts(shop), before);
    console.log("PASS: temporary records removed, final counts", counts(shop));
  } finally {
    await call("lock");
  }
  await call("read", {}, 401);
}
