export type Category = {
  id: string;
  name: string;
  scope: "build";
};
export type Template = {
  art?: import("./art.ts").Art;
  id: string;
  name: string;
  group: string;
  alias?: string;
  items: [string, number | null, number][];
  checks: string[];
};
export type Shop = {
  revision: number;
  categories: Category[];
  builds: Template[];
};
export type Kind = "categories" | "builds";
export type Change = {
  kind: Kind;
  value: Category | Template;
  remove?: boolean;
};

// Keep only the fields used by a standalone build when reading older caches.
export function standalone({
  id,
  name,
  group,
  alias,
  items,
  art,
  checks,
}: Template): Template {
  return { id, name, group, alias, items, art, checks };
}

export function buildLibrary({ revision, builds, categories }: Shop): Shop {
  return {
    revision,
    builds: builds.map(standalone),
    categories: categories
      .filter((c) => c.scope === "build")
      .map(({ id, name, scope }) => ({ id, name, scope })),
  };
}
