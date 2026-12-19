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
const counts = (s) => [s.builds.length, s.categories.length];
assert.ok(!("inventory" in shop));
const before = counts(shop);
const id = crypto.randomUUID();
const category = {
  id: "test-c-" + id,
  name: "Test " + id,
  scope: "build",
};
const build = {
  id: "test-b-" + id,
  name: "Test " + id,
  group: category.name,
  art: {
    device: "DVR",
    front: "Dome camera",
    finish: "Graphite",
    accent: "Teal",
  },
  items: [["Manual row", 123.45, 2]],
};
async function edit(kind, value, remove = false) {
  shop = await call("edit", {
    revision: shop.revision,
    change: { kind, value, remove },
  });
}
try {
  await edit("categories", category);
  await call(
    "edit",
    { revision: shop.revision, change: { kind: "inventory", value: category } },
    400,
  );
  await edit("builds", build);
  await call(
    "edit",
    {
      revision: shop.revision - 1,
      change: { kind: "categories", value: category },
    },
    409,
  );
  build.items[0][1] = 543.21;
  await edit("builds", build);
  const { data: pub, error } = await db.rpc("kc_shop", { known: 0 });
  assert.equal(error, null);
  assert.equal(pub.builds.find((b) => b.id === build.id).items[0][1], 543.21);
  assert.deepEqual(pub.builds.find((b) => b.id === build.id).art, build.art);
  assert.ok(!("inventory" in pub));
  assert.ok(!("partIds" in pub.builds.find((b) => b.id === build.id)));
  assert.ok(pub.categories.every((c) => c.scope === "build" && !("icon" in c)));
  console.log(
    "PASS: manager access, standalone rows, stale save, saved illustration, build-only API",
  );
} finally {
  try {
    shop = await call("read");
    for (const [kind, item] of [
      ["builds", build],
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
