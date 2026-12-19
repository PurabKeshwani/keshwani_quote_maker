// Generate only the artwork for the original seed. Review output before applying.
import { writeFileSync, mkdirSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { seed } from "./seed.mjs";
import { validArt } from "../supabase/functions/_shared/art.ts";
const { VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, MANAGER_PIN } =
  process.env;
if (!MANAGER_PIN) throw Error("MANAGER_PIN required");
const db = createClient(VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY);
let session = "";
async function run(action, args = {}) {
  const { data, error } = await db.functions.invoke("kc-manager", {
    body: { action, session, ...args },
  });
  if (error)
    throw Error(
      error.context?.json
        ? (await error.context.json()).message
        : error.message,
    );
  return data;
}
const login = await run("unlock", { pin: MANAGER_PIN });
session = login.session;
mkdirSync(".test-results", { recursive: true });
try {
  const art = {};
  for (let i = 0; i < seed.builds.length; i += 39) {
    const builds = seed.builds.slice(i, i + 39);
    const raw = builds.map((b) => b.id + " " + b.name).join("\n");
    const result = await run("illustrations", { raw });
    for (const b of builds) {
      if (validArt(result[b.id])) art[b.id] = result[b.id];
      else console.log("Missing", b.id);
    }
    writeFileSync(".test-results/designs.json", JSON.stringify(art, null, 2));
    console.log(Object.keys(art).length, "illustrations generated");
  }
} finally {
  await run("lock");
}
