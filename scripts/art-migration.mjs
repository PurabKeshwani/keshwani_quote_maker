import { readFileSync, writeFileSync } from "node:fs";
import { validArt, cleanArt } from "../supabase/functions/_shared/art.ts";
import { seed } from "./seed.mjs";
const designs = JSON.parse(readFileSync(".test-results/designs.json", "utf8"));
// Adjust the default build to the reference palette and correct ambiguous product names.
const corrections = {
  F18: { finish: "Graphite", accent: "Teal" },
  K19: { finish: "Silver", accent: "Blue" },
  A49: { device: "Tower" },
  A243: { front: "Monitor" },
  F157: { device: "Gaming tower" },
  F342: { front: "Printer" },
  F382: { front: "Battery" },
  K275: { device: "Tower", front: "Printer" },
  K318: { device: "Fingerprint reader", front: "Phone" },
  Z67: { device: "Phone", front: "Router" },
  Z50: { front: "Battery" },
};
const rows = seed.builds.map(({ id, name }) => {
  const art = { ...designs[id], ...corrections[id] };
  if (!validArt(art)) throw Error("Missing art for " + id);
  return (
    "('" +
    id +
    "','" +
    name.replaceAll("'", "''") +
    "','" +
    JSON.stringify(cleanArt(art)) +
    "'::jsonb)"
  );
});
const sql = `-- Generated from names via Groq and reviewed. Preserve existing artwork and user-renamed templates.
with designs(id,name,art) as (values
${rows.join(",\n")}
), changed as (
 update public.kc_builds as b set value=jsonb_set(b.value,'{art}',d.art)
 from designs d
 where b.id=d.id and b.value->>'name'=d.name and not (b.value ? 'art') and not (b.value ? 'icon')
 returning b.id
)
update public.kc_catalog_version set revision=revision+1 where exists(select from changed);
`;
writeFileSync("supabase/migrations/20261219202000_build_art.sql", sql);
