import { useEffect, useRef, useState } from "react";
import { BuildMark, inferred } from "./BuildMark";
import {
  devices,
  frontItems,
  accents,
  finishes,
} from "../supabase/functions/_shared/art";
import {
  Boxes,
  ChevronDown,
  Download,
  Plus,
  Sparkles,
  X,
  ArrowUp,
  ArrowDown,
  Search,
} from "lucide-react";
import {
  icons,
  identify,
  partKey,
  type Template,
  type Part,
  type Shop,
} from "../supabase/functions/_shared/shop";
import { matches, money } from "./model";
import { Hardware } from "./Hardware";
import { Modal } from "./Dialogs";
import { request } from "./managerApi";

export function ChooseIcon({
  value,
  update,
  optional = false,
}: {
  value: string;
  update: (s: string) => void;
  optional?: boolean;
}) {
  const [open, toggle] = useState(false);
  const [query, filter] = useState("");
  const options = icons.filter((i) => matches(i, query));
  function select(s: string) {
    update(s);
    toggle(false);
    filter("");
  }
  return (
    <>
      <button
        type="button"
        className="outline choose-icon"
        onClick={() => toggle(true)}
      >
        {value && <Hardware icon={value} />}
        {value || "None"}
        <ChevronDown />
      </button>
      {open && (
        <Modal title="Choose icon" close={() => toggle(false)} wide>
          <div className="lookup">
            <Search />
            <input
              data-first
              placeholder="Find an icon"
              aria-label="Find icon"
              value={query}
              onChange={(e) => filter(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && options[0]) {
                  e.preventDefault();
                  select(options[0]);
                }
              }}
            />
          </div>
          <div className="glyphs">
            {optional && <button onClick={() => select("")}>None</button>}
            {options.map((i) => (
              <button
                key={i}
                aria-pressed={i === value}
                onClick={() => select(i)}
              >
                <Hardware icon={i} />
                {i}
              </button>
            ))}
            {!options.length && <p>No icons found.</p>}
          </div>
        </Modal>
      )}
    </>
  );
}
function PartList({
  inventory,
  add,
}: {
  inventory: Part[];
  add: (p: Part) => void;
}) {
  const [search, setSearch] = useState("");
  const [pos, move] = useState(0);
  const results = inventory.filter((p) =>
    matches(p.name + " " + p.icon, search),
  );
  return (
    <>
      <div className="lookup">
        <Search />
        <input
          data-first
          aria-label="Find inventory part"
          placeholder="Find a part"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            move(0);
            document.querySelector(".parts")?.scrollTo(0, 0);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && results[pos]) add(results[pos]);
            if (["ArrowDown", "ArrowUp"].includes(e.key)) {
              e.preventDefault();
              const n = Math.max(
                0,
                Math.min(
                  pos + (e.key === "ArrowDown" ? 1 : -1),
                  results.length - 1,
                ),
              );
              move(n);
              document
                .getElementById("inv-" + n)
                ?.scrollIntoView({ block: "nearest" });
            }
          }}
        />
      </div>
      <div className="parts">
        {!results.length && <p>No matching part.</p>}
        {results.map((p, i) => (
          <button
            id={"inv-" + i}
            key={p.id}
            aria-pressed={i === pos}
            onClick={() => add(p)}
          >
            <Hardware icon={p.icon} />
            <span className="spacer">{p.name}</span>
            {p.rate === null ? "Set rate" : money(Math.round(p.rate * 100))}
          </button>
        ))}
      </div>
    </>
  );
}

export function ImportBuild({
  session,
  done,
}: {
  session: string;
  done: (v: Template, raw: string) => void;
}) {
  const [raw, change] = useState("");
  const [loading, set] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const [error, report] = useState("");
  async function run() {
    if (!raw.trim() || loading) return;
    set(true);
    report("");
    try {
      const data = await request<Template>("draft", session, { raw });
      if (input.current)
        done({ ...data, id: crypto.randomUUID(), checks: [] }, raw);
    } catch (e) {
      report((e as Error).message);
    } finally {
      set(false);
    }
  }
  return (
    <div className="importer">
      <label>
        Excel rows or plain text
        <textarea
          ref={input}
          data-first
          rows={11}
          readOnly={loading}
          maxLength={4500}
          placeholder={
            "Part description\tQty\tRate\nIP camera\t4\t2100\nNVR\t1\t5400"
          }
          value={raw}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if (e.ctrlKey && e.key === "Enter") void run();
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <small>Only this text goes to Groq. Review prices before saving.</small>
        <span className="spacer" />
        <button
          className="primary"
          onClick={run}
          disabled={!raw.trim() || loading}
        >
          <Sparkles />
          {loading ? "Reading rows…" : "Create draft"}
        </button>
      </div>
    </div>
  );
}
type Props = {
  build: Template;
  shop: Shop;
  update: (v: Template) => void;
  session: string;
  privateBuild: boolean;
  addParts: boolean;
  include: (v: boolean) => void;
  designing: (v: boolean) => void;
};
export function BuildEditor({
  build: b,
  shop,
  update,
  session,
  privateBuild,
  addParts,
  include,
  designing,
}: Props) {
  const scene = inferred(b);
  function downloadArt() {
    const svg = document.querySelector<SVGSVGElement>(
      ".design-tools .build-art",
    );
    if (!svg) return;
    const copy = svg.cloneNode(true) as SVGSVGElement;
    copy.setAttribute("width", "512");
    copy.setAttribute("height", "512");
    const xml = new XMLSerializer().serializeToString(copy);
    const anchor = document.createElement("a");
    anchor.href = URL.createObjectURL(
      new Blob([xml], { type: "image/svg+xml" }),
    );
    anchor.download = (b.name || "Build").replace(/[^\w -]/g, "_") + ".svg";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(anchor.href), 2000);
  }
  const [art, design] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      designing(false);
    };
  }, [designing]);
  const [busy, set] = useState(false);
  const [error, report] = useState("");
  const [picker, pick] = useState<number>();
  const groups = shop.categories
    .filter((x) => x.scope === "build")
    .map((x) => x.name);
  const parts = new Map(
    shop.inventory.map((p) => [partKey(p.name, p.rate), p]),
  );
  const missing = b.items.filter(
    ([n, r]) => n.trim() && !parts.has(partKey(n, r)),
  ).length;
  async function generate() {
    set(true);
    designing(true);
    report("");
    try {
      const result = await request<Pick<Template, "art">>("icon", session, {
        raw: [
          b.name,
          b.group,
          ...b.items.filter((i) => i[2] > 0).map((i) => i[0]),
        ]
          .join("\n")
          .slice(0, 4500),
      });
      if (mounted.current) {
        update({ ...b, ...result });
        design(true);
      }
    } catch (e) {
      report((e as Error).message);
    } finally {
      if (mounted.current) {
        set(false);
        designing(false);
      }
    }
  }
  function row(i: number, r: Template["items"][number]) {
    update({ ...b, items: b.items.toSpliced(i, 1, r) });
  }
  function move(i: number, j: number) {
    const items = b.items.slice();
    [items[i], items[j]] = [items[j], items[i]];
    update({ ...b, items });
  }
  const insert = () => {
    update({ ...b, items: [...b.items, ["", null, 1]] });
    requestAnimationFrame(() =>
      document.getElementById("desc-" + b.items.length)?.focus(),
    );
  };
  return (
    <fieldset
      className="build-edit"
      disabled={busy}
      onKeyDown={(e) => {
        if (e.key === "F4") {
          e.preventDefault();
          pick(-1);
        } else if (e.ctrlKey && e.key === "Enter" && picker === undefined) {
          e.preventDefault();
          insert();
        }
      }}
    >
      <div className="build-meta">
        <button
          className="art-button"
          title="Edit build icon"
          aria-expanded={art}
          onClick={() => design(!art)}
        >
          <BuildMark build={b} />
          <ChevronDown />
        </button>
        <label>
          Build name
          <input
            id="manage-name"
            value={b.name}
            placeholder="Build name"
            maxLength={200}
            onChange={(e) =>
              update({ ...b, name: e.target.value, art: undefined })
            }
          />
        </label>
        <label>
          Category
          <select
            value={b.group}
            onChange={(e) =>
              update({
                ...b,
                group: e.target.value,
                icon:
                  shop.categories.find(
                    (c) => c.scope === "build" && c.name === e.target.value,
                  )?.icon ?? b.icon,
              })
            }
          >
            {!groups.includes(b.group) && <option>{b.group}</option>}
            {groups.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <button
          className="outline"
          aria-expanded={art}
          onClick={() => design(!art)}
        >
          Icon <ChevronDown />
        </button>
        <button className="outline ai" onClick={generate}>
          <Sparkles />
          {busy ? "Designing…" : "AI icon"}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {art && (
        <div className="design-tools">
          <div className="art-sample">
            <BuildMark build={b} />
            <button onClick={downloadArt}>
              <Download />
              Save SVG
            </button>
          </div>
          <div className="art-controls">
            {(
              [
                ["device", "Main device", devices],
                ["front", "In front", frontItems],
                ["finish", "Finish", finishes],
                ["accent", "Accent", accents],
              ] as const
            ).map(([key, label, values]) => (
              <label key={key}>
                {label}
                <select
                  value={scene[key]}
                  onChange={(e) =>
                    update({ ...b, art: { ...scene, [key]: e.target.value } })
                  }
                >
                  {values.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            ))}
            <label>
              Search alias
              <input
                value={b.alias ?? ""}
                onChange={(e) => update({ ...b, alias: e.target.value })}
              />
            </label>
          </div>
        </div>
      )}
      {b.checks?.length > 0 && (
        <details>
          <summary>Original sheet notes</summary>
          {b.checks.map((c, i) => (
            <p key={i}>{c}</p>
          ))}
        </details>
      )}
      <div className="build-lines">
        <div className="build-line column-names">
          <span />
          <span>Part description</span>
          <span>Qty</span>
          <span>Rate (₹)</span>
          <span>Amount</span>
          <span />
        </div>
        {b.items.map(([n, r, q], i) => {
          const part = parts.get(partKey(n, r));
          return (
            <div key={i} className="build-line">
              <button
                className="icon"
                title={"Replace part " + (i + 1)}
                onClick={() => pick(i)}
              >
                <Hardware icon={part?.icon ?? identify(n).icon} />
              </button>
              <input
                aria-label={"Description " + (i + 1)}
                id={"desc-" + i}
                value={n}
                placeholder="Enter description"
                onChange={(e) => row(i, [e.target.value, r, q])}
                onPaste={(e) => {
                  const text = e.clipboardData.getData("text/plain");
                  if (!text.includes("\t")) return;
                  e.preventDefault();
                  const parsed = text
                    .trimEnd()
                    .split(/\r?\n/)
                    .map((x): Template["items"][number] => {
                      const [name, qty, price] = x.split("\t");
                      const num = Number(price?.replace(/[₹,\s]/g, ""));
                      return [
                        name,
                        price && Number.isFinite(num) ? num : null,
                        qty && Number.isInteger(+qty) ? +qty : 1,
                      ];
                    });
                  update({
                    ...b,
                    items: b.items.toSpliced(i, parsed.length, ...parsed),
                  });
                }}
              />
              <input
                type="number"
                aria-label={"Qty " + (i + 1)}
                value={Number.isFinite(q) ? q : ""}
                min={0}
                max={9999}
                onFocus={(e) => e.target.select()}
                onChange={(e) => row(i, [n, r, e.target.valueAsNumber])}
              />
              <input
                type="number"
                aria-label={"Rate " + (i + 1)}
                value={r ?? ""}
                placeholder="Set rate"
                min={0}
                step=".01"
                onFocus={(e) => e.target.select()}
                onChange={(e) =>
                  row(i, [
                    n,
                    e.target.value === "" ? null : e.target.valueAsNumber,
                    q,
                  ])
                }
              />
              <span>
                {r == null || !Number.isFinite(q)
                  ? "—"
                  : money(Math.round(r * 100) * q)}
              </span>
              <div>
                <button
                  className="icon"
                  title="Move up"
                  disabled={i === 0}
                  onClick={() => move(i, i - 1)}
                >
                  <ArrowUp />
                </button>
                <button
                  className="icon"
                  title="Move down"
                  disabled={i === b.items.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  <ArrowDown />
                </button>
                <button
                  className="icon remove"
                  title={"Remove part " + (i + 1)}
                  onClick={() =>
                    update({ ...b, items: b.items.toSpliced(i, 1) })
                  }
                >
                  <X />
                </button>
              </div>
            </div>
          );
        })}
        <div className="item-actions">
          <button onClick={insert}>
            <Plus />
            Add row
          </button>
          <button onClick={() => pick(-1)}>
            <Boxes />
            From inventory <kbd>F4</kbd>
          </button>
        </div>
      </div>
      {missing > 0 && !privateBuild && (
        <label className="include">
          <input
            type="checkbox"
            checked={addParts}
            onChange={(e) => include(e.target.checked)}
          />
          Add {missing} new part {missing === 1 ? "entry" : "entries"} to
          inventory
        </label>
      )}
      {picker !== undefined && (
        <Modal title="Inventory" close={() => pick(undefined)}>
          <PartList
            inventory={shop.inventory}
            add={(p) => {
              row(picker < 0 ? b.items.length : picker, [
                p.name,
                p.rate,
                b.items[picker]?.[2] ?? 1,
              ]);
              pick(undefined);
            }}
          />
        </Modal>
      )}
    </fieldset>
  );
}
