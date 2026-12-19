import { useEffect, useRef, useState } from "react";
import { BuildMark, inferred } from "./BuildMark";
import {
  devices,
  frontItems,
  accents,
  finishes,
} from "../supabase/functions/_shared/art";
import {
  ChevronDown,
  Download,
  Plus,
  Sparkles,
  X,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { type Template, type Shop } from "../supabase/functions/_shared/shop";
import { money } from "./model";
import { request } from "./managerApi";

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
  designing: (v: boolean) => void;
};
export function BuildEditor({
  build: b,
  shop,
  update,
  session,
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
  const groups = shop.categories.map((c) => c.name);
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
        if (e.ctrlKey && e.key === "Enter") {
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
          <span>#</span>
          <span>Part description</span>
          <span>Qty</span>
          <span>Rate (₹)</span>
          <span>Amount</span>
          <span />
        </div>
        {b.items.map(([n, r, q], i) => {
          return (
            <div key={i} className="build-line">
              <span className="line-number">{i + 1}</span>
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
        </div>
      </div>
    </fieldset>
  );
}
