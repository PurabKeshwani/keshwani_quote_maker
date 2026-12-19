import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Boxes,
  Copy,
  FolderTree,
  Layers,
  Lock,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type {
  Category,
  Kind,
  Template,
  Part,
  Shop,
} from "../supabase/functions/_shared/shop";
import { BuildEditor, ChooseIcon, ImportBuild } from "./BuildEditor";
import { Hardware } from "./Hardware";
import { Modal } from "./Dialogs";
import { buildTotal, matches, money, featured } from "./model";
import { remember } from "./Catalog";
import { request, type Access } from "./managerApi";
import Pin from "./Pin";
import { Workspace } from "./store";
import { BuildMark } from "./BuildMark";
import "./manage.css";

type Item = Category | Part | Template;
const labels = {
  builds: "Builds",
  inventory: "Inventory",
  categories: "Categories",
};
const singular = { builds: "build", inventory: "part", categories: "category" };
const types = { builds: Layers, inventory: Boxes, categories: FolderTree };
function ordered(shop: Shop) {
  const preferred = featured
    .map((id) => shop.builds.find((x) => x.id === id))
    .filter(Boolean) as Template[];
  return [...preferred, ...shop.builds.filter((x) => !featured.includes(x.id))];
}
function newEntry(kind: Kind, shop: Shop): Item {
  const id = crypto.randomUUID();
  const category = (scope: string) =>
    shop.categories.find((c) => c.scope === scope)!;
  if (kind === "builds")
    return {
      id,
      name: "",
      group: category("build").name,
      icon: category("build").icon,
      items: [],
      checks: [],
    };
  if (kind === "inventory")
    return {
      id,
      name: "",
      icon: category("part").icon,
      category: category("part").id,
      stock: null,
      rate: null,
    };
  return { id, name: "", scope: "part", icon: "Box" };
}
function PartForm({
  p,
  shop,
  update,
}: {
  p: Part;
  shop: Shop;
  update: (v: Part) => void;
}) {
  const linked = shop.builds.filter((b) => b.partIds?.includes(p.id));
  return (
    <div className="entry-form">
      <label>
        Part name
        <input
          id="manage-name"
          value={p.name}
          maxLength={200}
          onChange={(e) => update({ ...p, name: e.target.value })}
        />
      </label>
      <div className="fields">
        <label>
          Category
          <select
            value={p.category}
            onChange={(e) =>
              update({
                ...p,
                category: e.target.value,
                icon: shop.categories.find((c) => c.id === e.target.value)!
                  .icon,
              })
            }
          >
            {shop.categories
              .filter((c) => c.scope === "part")
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Part icon
          <ChooseIcon
            value={p.icon}
            update={(icon) => update({ ...p, icon })}
          />
        </label>
        <label>
          Unit rate (₹)
          <input
            type="number"
            placeholder="Unpriced"
            min={0}
            max={9999999}
            step=".01"
            value={p.rate ?? ""}
            onFocus={(e) => e.target.select()}
            onChange={(e) =>
              update({
                ...p,
                rate: e.target.value === "" ? null : e.target.valueAsNumber,
              })
            }
          />
        </label>
        <label>
          Stock on hand
          <input
            type="number"
            placeholder="Not tracked"
            min={0}
            value={p.stock ?? ""}
            onChange={(e) =>
              update({
                ...p,
                stock: e.target.value === "" ? null : e.target.valueAsNumber,
              })
            }
          />
        </label>
      </div>
      <label>
        Internal notes
        <textarea
          maxLength={500}
          value={p.details ?? ""}
          rows={3}
          onChange={(e) => update({ ...p, details: e.target.value })}
        />
      </label>
      {!!linked.length && (
        <details open>
          <summary>
            Updates {linked.length} linked{" "}
            {linked.length === 1 ? "build" : "builds"}
          </summary>
          <p>{linked.map((b) => b.name).join(", ")}</p>
        </details>
      )}
    </div>
  );
}
function CategoryForm({
  c,
  update,
  exists,
  shop,
}: {
  c: Category;
  update: (v: Category) => void;
  exists: boolean;
  shop: Shop;
}) {
  const count =
    c.scope === "part"
      ? shop.inventory.filter((p) => p.category === c.id).length
      : shop.builds.filter(
          (b) => b.group === shop.categories.find((x) => x.id === c.id)?.name,
        ).length;
  return (
    <div className="entry-form">
      <label>
        Category name
        <input
          id="manage-name"
          value={c.name}
          onChange={(e) => update({ ...c, name: e.target.value })}
        />
      </label>
      <div className="fields">
        <label>
          Used for
          <select
            disabled={exists}
            value={c.scope}
            onChange={(e) =>
              update({ ...c, scope: e.target.value as Category["scope"] })
            }
          >
            <option value="build">Builds</option>
            <option value="part">Inventory</option>
          </select>
        </label>
        <label>
          Default icon
          <ChooseIcon
            value={c.icon}
            update={(icon) => update({ ...c, icon })}
          />
        </label>
      </div>
      {exists && (
        <p>
          {count} {c.scope === "part" ? "parts" : "builds"} in this category
        </p>
      )}
    </div>
  );
}

function Manager({
  store,
  access,
  lock,
}: {
  store: Workspace;
  access: Access;
  lock: () => void;
}) {
  const [shop, setShop] = useState(access.shop);
  const [kind, setKind] = useState<Kind>("builds");
  const [query, search] = useState("");
  const [filter, selectFilter] = useState("");
  const [draft, edit] = useState<Item | undefined>(
    () => ordered(access.shop)[0],
  );
  const [personal, setPersonal] = useState(false);
  const [changed, dirty] = useState(false);
  const [include, addParts] = useState(true);
  const [paste, openPaste] = useState(false);
  const [source, review] = useState("");
  const [saving, saveState] = useState(false);
  const [designing, setDesigning] = useState(false);
  const [alert, report] = useState("");
  const [toast, notify] = useState("");
  const [cursor, highlight] = useState(0);
  const timer = useRef<number>(0);
  const desk = store.cache!.desk;
  const custom = desk.builds;
  const rows = useMemo(() => {
    const views = Object.values(custom).map((v) => ({ v, mine: true }));
    return [
      ...(kind === "builds" ? views : []),
      ...(kind === "builds" ? ordered(shop) : shop[kind]).map((v) => ({
        v,
        mine: false,
      })),
    ];
  }, [shop, kind, custom]);
  const visible = useMemo(
    () =>
      rows.filter(({ v, mine }) => {
        if (filter === "mine" && !mine) return false;
        if (filter === "missing" && (!("rate" in v) || v.rate !== null))
          return false;
        if (
          filter &&
          !["mine", "missing"].includes(filter) &&
          filter !==
            ("scope" in v ? v.scope : "items" in v ? v.group : v.category)
        )
          return false;
        return (
          !query ||
          matches(
            v.name +
              " " +
              (v.icon ?? "") +
              " " +
              ("items" in v
                ? v.group +
                  " " +
                  (v.alias ?? "") +
                  " " +
                  v.items.map((i) => i[0]).join(" ")
                : "rate" in v
                  ? (shop.categories.find((c) => c.id === v.category)?.name ??
                    "")
                  : v.scope),
            query,
          )
        );
      }),
    [rows, filter, query, shop],
  );
  const exists =
    !!draft &&
    (personal ? !!custom[draft.id] : shop[kind].some((v) => v.id === draft.id));
  function flash(message: string) {
    notify(message);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => notify(""), 2800);
  }
  function allow() {
    return !saving && (!changed || confirm("Discard unsaved changes?"));
  }
  function load(v?: Item, mine = false, modified = false) {
    edit(v);
    setPersonal(mine);
    dirty(modified);
    report("");
    review("");
    addParts(true);
    if (modified)
      requestAnimationFrame(() =>
        document.getElementById("manage-name")?.focus(),
      );
  }
  function update(v: Item) {
    edit(v);
    dirty(true);
    report("");
  }
  function reset() {
    search("");
    selectFilter("");
    highlight(0);
  }
  function tab(next: Kind) {
    if (next === kind || !allow()) return;
    reset();
    setKind(next);
    load(next === "builds" ? ordered(shop)[0] : shop[next][0]);
  }
  function add() {
    if (!allow()) return;
    reset();
    load(newEntry(kind, shop), false, true);
  }
  function choose(i: number) {
    if (!visible[i] || !allow()) return;
    highlight(i);
    load(visible[i].v, visible[i].mine);
  }
  function after(next: Shop) {
    setShop(next);
    void remember(next);
  }
  async function reload() {
    if (!allow()) return;
    saveState(true);
    try {
      const next = await request<Shop>("read", access.session);
      after(next);
      reset();
      load(next[kind].find((v) => v.id === draft?.id) ?? next[kind][0]);
      flash("Catalogue refreshed");
    } catch (e) {
      report((e as Error).message);
    } finally {
      saveState(false);
    }
  }
  async function save(remove = false) {
    if (!draft || saving || designing || paste || (!remove && !changed)) return;
    const linked =
      kind === "inventory" &&
      shop.builds.some((b) => b.partIds?.includes(draft.id));
    if (
      remove &&
      !confirm(
        "Delete “" +
          draft.name +
          "”?" +
          (linked
            ? " Linked builds will keep their current part and rate."
            : ""),
      )
    )
      return;
    if (!remove && !draft.name.trim()) return report("Enter a name.");
    if (
      !remove &&
      "items" in draft &&
      draft.items.some(
        ([, r, q]) =>
          !Number.isInteger(q) || (r != null && !Number.isFinite(r)),
      )
    )
      return report("Check the quantities and rates.");
    saveState(true);
    report("");
    try {
      if (personal && "items" in draft) {
        const builds = { ...custom };
        if (remove) delete builds[draft.id];
        else {
          if (
            !draft.items.length ||
            draft.items.some(
              ([n, r, q]) =>
                !n.trim() ||
                !Number.isInteger(q) ||
                q < 0 ||
                q > 9999 ||
                (q > 0 && r === null) ||
                (r !== null && (r < 0 || r >= 10000000)),
            )
          )
            throw Error("Check the parts, quantities and prices.");
          builds[draft.id] = draft;
        }
        store.change({ ...store.cache!.desk, builds });
        load(remove ? ordered(shop)[0] : draft, !remove);
      } else {
        const next = await request<Shop>("edit", access.session, {
          revision: shop.revision,
          change: { kind, value: draft, remove, addParts: include },
        });
        after(next);
        load(next[kind].find((v) => v.id === draft.id) ?? next[kind][0]);
      }
      reset();
      flash(
        remove
          ? "Deleted"
          : personal
            ? "Personal build saved"
            : "Saved to Supabase",
      );
    } catch (e) {
      report((e as Error).message);
    } finally {
      saveState(false);
    }
  }
  useEffect(() => {
    function stop(e: BeforeUnloadEvent) {
      if (changed || saving) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    function keys(e: KeyboardEvent) {
      if (document.querySelector("dialog[open]")) return;
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void save();
      }
      if (ctrl && e.key.toLowerCase() === "k") {
        e.preventDefault();
        (
          document.getElementById("manage-search") as HTMLInputElement
        )?.select();
      }
      if (e.altKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        add();
      }
    }
    window.addEventListener("keydown", keys);
    window.addEventListener("beforeunload", stop);
    return () => {
      window.removeEventListener("keydown", keys);
      window.removeEventListener("beforeunload", stop);
    };
  });
  useEffect(() => {
    document.querySelector(".manage-list")?.scrollTo(0, 0);
  }, [query, filter, kind]);
  return (
    <div className="manager">
      <div className="manage-head">
        <div className="brand">
          <img src="/mark.svg" alt="" />
          Keshwani Computers
        </div>
        <nav>
          {(Object.keys(labels) as Kind[]).map((k) => {
            const Icon = types[k];
            return (
              <button key={k} onClick={() => tab(k)} aria-pressed={kind === k}>
                <Icon />
                {labels[k]}
              </button>
            );
          })}
        </nav>
        <span className="spacer" />
        <a href="/">
          <ArrowLeft /> Quote Maker
        </a>
        <button className="icon" title="Reload catalogue" onClick={reload}>
          <RefreshCw />
        </button>
        <button
          className="outline"
          onClick={() => {
            if (allow()) lock();
          }}
        >
          <Lock />
          Lock
        </button>
      </div>
      <div className="manager-rail">
        <div className="rail-title">
          <h1>
            {labels[kind]} <small>{visible.length}</small>
          </h1>
          <button
            className="primary"
            title={"New " + singular[kind] + " (Alt N)"}
            onClick={add}
          >
            <Plus />
            New
          </button>
        </div>
        <div className="lookup">
          <Search />
          <input
            id="manage-search"
            placeholder={"Search " + labels[kind].toLowerCase()}
            aria-label="Search catalogue"
            value={query}
            onChange={(e) => {
              search(e.target.value);
              highlight(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") choose(cursor);
              if (e.key === "Escape") {
                search("");
                highlight(0);
              }
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                const next = Math.max(
                  0,
                  Math.min(
                    visible.length - 1,
                    cursor + (e.key === "ArrowDown" ? 1 : -1),
                  ),
                );
                highlight(next);
                document
                  .getElementById("record-" + next)
                  ?.scrollIntoView({ block: "nearest" });
              }
            }}
          />
          {query ? (
            <button
              className="icon"
              aria-label="Clear"
              onClick={() => {
                search("");
                highlight(0);
              }}
            >
              <X />
            </button>
          ) : (
            <kbd>Ctrl K</kbd>
          )}
        </div>
        <select
          aria-label="Filter catalogue"
          value={filter}
          onChange={(e) => {
            selectFilter(e.target.value);
            highlight(0);
          }}
        >
          <option value="">
            {kind === "categories" ? "All types" : "All categories"}
          </option>
          {kind === "builds" && Object.keys(custom).length > 0 && (
            <option value="mine">Personal builds</option>
          )}
          {kind === "inventory" && (
            <option value="missing">Missing prices</option>
          )}
          {kind === "categories" ? (
            <>
              <option value="build">Builds</option>
              <option value="part">Inventory</option>
            </>
          ) : (
            shop.categories
              .filter((c) => c.scope === (kind === "builds" ? "build" : "part"))
              .map((c) => (
                <option key={c.id} value={kind === "builds" ? c.name : c.id}>
                  {c.name}
                </option>
              ))
          )}
        </select>
        <div className="manage-list">
          {!visible.length && <p>No matching entries.</p>}
          {visible.map(({ v, mine }, i) => (
            <button
              id={"record-" + i}
              key={String(mine) + v.id}
              onClick={() => choose(i)}
              aria-pressed={draft?.id === v.id && personal === mine}
              className={cursor === i ? "hot" : ""}
              tabIndex={cursor === i ? 0 : -1}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  const n = i + (e.key === "ArrowDown" ? 1 : -1);
                  if (visible[n]) {
                    highlight(n);
                    document.getElementById("record-" + n)?.focus();
                  }
                }
              }}
            >
              {"items" in v ? (
                <BuildMark build={v} />
              ) : (
                <Hardware icon={v.icon} />
              )}
              <span>
                {v.name}
                <small>
                  {"items" in v
                    ? (mine ? "Personal · " : "") +
                      v.group +
                      " · " +
                      v.items.length +
                      " parts"
                    : "scope" in v
                      ? v.scope === "part"
                        ? "Inventory"
                        : "Builds"
                      : shop.categories.find((c) => c.id === v.category)?.name}
                </small>
              </span>
              {!("scope" in v) && (
                <b>
                  {"items" in v
                    ? money(buildTotal(v))
                    : v.rate == null
                      ? "Set rate"
                      : money(Math.round(v.rate * 100))}
                </b>
              )}
            </button>
          ))}
        </div>
      </div>
      <div className="workbench">
        <div className="bench-heading">
          <h2>{exists ? draft?.name : "New " + singular[kind]}</h2>
          {changed && <small>Unsaved</small>}
          <span className="spacer" />
          {kind === "builds" && (
            <button
              className="outline ai"
              onClick={() => {
                if (allow()) openPaste(true);
              }}
            >
              <Sparkles />
              Paste Excel
            </button>
          )}
          {draft && exists && (
            <button
              className="outline"
              title={personal ? "Copy to shop builds" : "Duplicate"}
              onClick={() => {
                if (allow())
                  load(
                    {
                      ...draft,
                      id: crypto.randomUUID(),
                      name: draft.name + " copy",
                    },
                    false,
                    true,
                  );
              }}
            >
              <Copy />
              {personal ? "Copy to shop" : "Duplicate"}
            </button>
          )}
        </div>
        {alert && (
          <div className="issue" role="alert">
            {alert}
          </div>
        )}
        <div
          className="bench-scroll"
          inert={saving}
          key={String(personal) + draft?.id}
        >
          {source && (
            <details>
              <summary>Compare with pasted rows</summary>
              <pre>{source}</pre>
            </details>
          )}
          {personal && (
            <p className="private-tag">
              Personal build · {store.status}. Choose Copy to shop to share it.
            </p>
          )}
          {draft ? (
            "items" in draft ? (
              <BuildEditor
                designing={setDesigning}
                build={draft}
                shop={shop}
                update={update}
                privateBuild={personal}
                session={access.session}
                addParts={include}
                include={addParts}
              />
            ) : "scope" in draft ? (
              <CategoryForm
                c={draft}
                update={update}
                exists={exists}
                shop={shop}
              />
            ) : (
              <PartForm p={draft} shop={shop} update={update} />
            )
          ) : (
            <button onClick={add}>
              <Plus />
              New {singular[kind]}
            </button>
          )}
        </div>
        {draft && (
          <div className="bench-actions">
            {exists && (
              <button
                className="delete"
                onClick={() => save(true)}
                disabled={saving || designing}
              >
                <Trash2 />
                Delete
              </button>
            )}
            <span className="spacer" />
            {"items" in draft && (
              <div className="manage-total">
                {draft.items.some(([, r, q]) => r === null && q > 0)
                  ? "Partial total"
                  : "Total"}{" "}
                <b>{money(buildTotal(draft))}</b>
              </div>
            )}
            {changed && (
              <button
                onClick={() =>
                  load(
                    personal
                      ? custom[draft.id]
                      : (shop[kind].find((v) => v.id === draft.id) ??
                          (kind === "builds"
                            ? ordered(shop)[0]
                            : shop[kind][0])),
                    personal,
                  )
                }
                disabled={saving || designing}
              >
                Discard
              </button>
            )}
            <button
              className="primary"
              disabled={saving || designing || !changed}
              onClick={() => save()}
            >
              <Save />
              {saving ? "Saving…" : "Save " + singular[kind]}
              <kbd>Ctrl S</kbd>
            </button>
          </div>
        )}
      </div>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
      {paste && (
        <Modal title="Build from Excel" close={() => openPaste(false)} wide>
          <ImportBuild
            session={access.session}
            done={(b, raw) => {
              const groups = shop.categories.filter((c) => c.scope === "build");
              const group =
                groups.find(
                  (c) => c.name.toLowerCase() === b.group.toLowerCase(),
                ) ??
                groups.find((c) => c.name === "Other") ??
                groups[0];
              reset();
              load({ ...b, group: group.name }, false, true);
              review(raw);
              openPaste(false);
            }}
          />
        </Modal>
      )}
    </div>
  );
}
export default function Management({ owner }: { owner: string }) {
  const [access, enter] = useState<Access>();
  const [, refresh] = useState(0);
  const [store] = useState(
    () => new Workspace(owner, () => refresh((n) => n + 1)),
  );
  useEffect(() => {
    const sync = () => void store.flush();
    window.addEventListener("online", sync);
    return () => window.removeEventListener("online", sync);
  }, [store]);
  useEffect(() => () => store.close(), [store]);
  function unlock(a: Access) {
    enter(a);
    void remember(a.shop);
    if (!store.cache)
      void store.open(
        a.shop.builds.find((b) => b.id === "F18") ?? a.shop.builds[0],
      );
  }
  function lock() {
    if (access) void request("lock", access.session).catch(() => {});
    enter(undefined);
  }
  useEffect(() => {
    if (!access) return;
    const timer = setTimeout(
      () => enter(undefined),
      Math.max(0, Date.parse(access.expires) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [access]);
  if (!access) return <Pin enter={unlock} />;
  if (!store.cache)
    return (
      <div className="center">
        {store.failure ? (
          <>
            <p>{store.failure}</p>
            <button onClick={() => unlock(access)}>Retry</button>
          </>
        ) : (
          "Opening catalogue…"
        )}
      </div>
    );
  return <Manager {...{ store, access, lock }} />;
}
