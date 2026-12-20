import {
  useEffect,
  useState,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react";
import {
  ChevronRight,
  ChevronUp,
  Layers3,
  ReceiptText,
  History,
  Ellipsis,
  Plus,
  UserRoundPlus,
  Undo2,
  Redo2,
  Eye,
  Save,
  Settings,
  Cloud,
  Files,
  ArrowLeft,
  TriangleAlert,
  UserRound,
  SlidersHorizontal,
  Check,
  ArrowRight,
  Minus,
  Trash2,
  Download,
  Share2,
  StickyNote,
  Star,
  CloudCheck,
} from "lucide-react";
import { Modal } from "./Dialogs";
import { BuildMark } from "./BuildMark";
import {
  type Build,
  type Line,
  type Quote,
  calculate,
  code,
  dateLabel,
  money,
  line,
  lineError,
  validPrice,
  pasteRows,
  preparers,
} from "./model";

export type Tab = "quote" | "builds" | "history" | "more";
const tabs = [
  ["builds", "Builds", Layers3],
  ["quote", "Quote", ReceiptText],
  ["history", "History", History],
  ["more", "More", Ellipsis],
] as const;
type Panel = "customer" | "charges" | number;
type Props = {
  q: Quote;
  current?: Build;
  tab: Tab;
  navigate: (t: Tab) => void;
  library: ReactNode;
  contacts: ReactNode;
  extras: ReactNode;
  meta: ReactNode;
  sync: string;
  editor: boolean;
  saved: boolean;
  dirty: boolean;
  favorite: boolean;
  star: () => void;
  newQuote: (copy?: boolean) => void;
  goBack: () => void;
  preview: () => void;
  save: () => void;
  saveBuild: () => void;
  account: () => void;
  settings: () => void;
  notes: () => void;
  undo?: () => void;
  redo?: () => void;
  change: (lines: Line[]) => void;
  reset: number;
};
function EditRow({
  lines,
  index,
  change,
  close,
  next,
}: {
  lines: Line[];
  index: number;
  change: (items: Line[]) => void;
  close: () => void;
  next: (n: number) => void;
}) {
  const original = lines[index];
  const [row, set] = useState(() => original ?? line());
  const [touched, touch] = useState(false);
  const [paste, bulk] = useState("");
  const bad =
    lineError(row) ||
    (!row.name.trim()
      ? "name"
      : row.rate && !validPrice(row.rate)
        ? "rate"
        : "");
  const amount = bad
    ? "—"
    : +row.qty === 0
      ? "Excluded"
      : money(Math.round(+row.rate * 100) * +row.qty);
  const existing = !!original;
  function submit(more: boolean) {
    if (paste) {
      change(pasteRows(lines, index, 0, paste));
      close();
      return;
    }
    if (bad) {
      touch(true);
      document.getElementById("row-" + bad)?.focus();
      return;
    }
    if (
      !existing ||
      row.name.trim() !== original.name ||
      row.qty !== original.qty ||
      row.rate !== original.rate
    )
      change(
        lines.toSpliced(index, existing ? 1 : 0, {
          ...row,
          name: row.name.trim(),
        }),
      );
    if (more) next(index + 1);
    else close();
  }
  const qty = (n: number) =>
    set({
      ...row,
      qty: String(Math.max(0, Math.min(9999, (Number(row.qty) || 0) + n))),
    });
  const pending = paste ? paste.trimEnd().split(/\r?\n/).length : 0;
  return (
    <Modal
      title={
        existing
          ? "Edit item " + (index + 1) + " of " + lines.length
          : "Add item"
      }
      close={close}
    >
      <form
        className="row-edit"
        onSubmit={(e) => {
          e.preventDefault();
          submit(false);
        }}
      >
        <label>
          Description
          <input
            data-first={!existing || !row.name || undefined}
            id="row-name"
            value={row.name}
            autoComplete="off"
            placeholder="Item description"
            enterKeyHint="next"
            aria-invalid={touched && bad === "name"}
            onChange={(e) => set({ ...row, name: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                document.getElementById("row-rate")?.focus();
              }
            }}
            onPaste={(e) => {
              const text = e.clipboardData.getData("text/plain");
              if (/[\t\n]/.test(text) && text.trim()) {
                e.preventDefault();
                bulk(text);
              }
            }}
          />
        </label>
        {pending ? (
          <>
            <p>{pending} pasted rows · Description, quantity, rate</p>
            <pre>{paste}</pre>
            <div className="actions">
              <button type="button" onClick={() => bulk("")}>
                Cancel paste
              </button>
              <button className="primary">Apply rows</button>
            </div>
          </>
        ) : (
          <>
            <div className="row-pricing">
              <div>
                <label htmlFor="row-qty">Quantity</label>
                <div className="units">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => qty(-1)}
                    disabled={!+row.qty}
                  >
                    <Minus />
                  </button>
                  <input
                    id="row-qty"
                    aria-invalid={touched && bad === "qty"}
                    inputMode="numeric"
                    value={row.qty}
                    maxLength={4}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => {
                      if (/^\d*$/.test(e.target.value))
                        set({ ...row, qty: e.target.value });
                    }}
                  />
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => qty(1)}
                    disabled={+row.qty >= 9999}
                  >
                    <Plus />
                  </button>
                </div>
              </div>
              <label>
                Unit rate (₹)
                <input
                  data-first={(existing && !!row.name) || undefined}
                  autoComplete="off"
                  inputMode="decimal"
                  id="row-rate"
                  placeholder="0"
                  value={row.rate}
                  aria-invalid={touched && bad === "rate"}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) =>
                    set({ ...row, rate: e.target.value.replace(/[₹,\s]/g, "") })
                  }
                />
              </label>
            </div>
            {touched && bad && (
              <p role="alert">
                {bad === "qty"
                  ? "Use a whole quantity from 0 to 9999."
                  : bad === "name"
                    ? "Enter a description."
                    : "Enter a valid rate."}
              </p>
            )}
            <div className="row-sum">
              <span>Amount</span>
              <strong>{amount}</strong>
            </div>
            <div className="row-buttons">
              {existing && (
                <button
                  type="button"
                  className="danger"
                  aria-label="Remove item"
                  onClick={() => {
                    change(lines.toSpliced(index, 1));
                    close();
                  }}
                >
                  <Trash2 />
                </button>
              )}
              <button
                className="outline"
                type="button"
                onClick={() => submit(true)}
              >
                {index < lines.length - 1 ? "Next item" : "Add another"}
                <ArrowRight />
              </button>
              <button className="primary">
                <Check />
                Done
              </button>
            </div>
          </>
        )}
      </form>
    </Modal>
  );
}

export function Pocket(p: Props) {
  const {
    q: { draft: d, settings: s },
    tab,
    navigate,
    current,
  } = p;
  const [panel, show] = useState<Panel>();
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    function sync() {
      if (!viewport || viewport.scale !== 1) return;
      const root = document.documentElement;
      root.style.setProperty("--touchH", viewport.height + "px");
      root.style.setProperty(
        "--keyboard",
        Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) +
          "px",
      );
    }
    sync();
    viewport.addEventListener("resize", sync);
    viewport.addEventListener("scroll", sync);
    return () => {
      viewport.removeEventListener("resize", sync);
      viewport.removeEventListener("scroll", sync);
      document.documentElement.style.removeProperty("--touchH");
      document.documentElement.style.removeProperty("--keyboard");
    };
  }, []);
  const close = () => show(undefined);
  const a = calculate(d);
  const body = useRef<HTMLDivElement>(null);
  const customer = d.customer;
  const label = customer.name.trim() || customer.phone || "Add customer";
  const detail = [
    customer.name && customer.phone,
    d.preparer && preparers[d.preparer],
  ]
    .filter(Boolean)
    .join(" · ");
  useLayoutEffect(() => {
    body.current?.scrollTo(0, 0);
  }, [p.reset, d.number]);
  function check(action: () => void) {
    if (a.error) {
      if (a.invalid) show(d.lines.indexOf(a.invalid));
      else if (!d.lines.length) show(0);
      else if (!d.date) show("customer");
      else if (a.rows.length) show("charges");
    }
    action();
  }
  function addRows(rows: Line[]) {
    p.change(rows);
    if (rows.length > d.lines.length)
      requestAnimationFrame(() =>
        body.current
          ?.querySelector(".phone-lines")
          ?.lastElementChild?.scrollIntoView({ block: "nearest" }),
      );
  }
  return (
    <>
      <div className="p-head">
        <div className="brand">
          <img src={s.logo || "/mark.svg"} alt="" />
          <span>{s.shop}</span>
        </div>
        <button
          className="icon p-sync"
          onClick={p.account}
          aria-label={"Cloud sync · " + p.sync}
        >
          {p.sync === "Synced" ? <CloudCheck /> : <Cloud />}
        </button>
        <button
          className="p-new"
          aria-label="New quote"
          onClick={() => p.newQuote()}
        >
          <Plus />
          New
        </button>
      </div>
      <div className="p-body" hidden={tab !== "quote"}>
        <div className="p-scroll" ref={body}>
          {p.editor && (
            <button className="to-draft" onClick={p.goBack}>
              <ArrowLeft />
              Return to draft
            </button>
          )}
          <div className="p-build">
            <div className="p-info">
              <div className="p-reference">
                {code(d.number)} <span>·</span>{" "}
                {d.date ? dateLabel(d.date) : "Select date"}{" "}
                {p.saved && (
                  <span className="p-state">
                    {p.dirty ? "Edited" : "Saved"}
                  </span>
                )}
              </div>
              <h1>{d.presetName || "New quotation"}</h1>
              <button
                className="switch-build"
                onClick={() => navigate("builds")}
              >
                <Layers3 />
                {current ? "Change build" : "Choose build"}
                <ChevronRight />
              </button>
            </div>
            {current && (
              <button
                className="p-art"
                aria-label="Browse builds"
                onClick={() => navigate("builds")}
              >
                <BuildMark build={current} />
              </button>
            )}
          </div>
          <div className="p-page">
            <button className="p-customer" onClick={() => show("customer")}>
              {customer.name || customer.phone ? (
                <UserRound />
              ) : (
                <UserRoundPlus />
              )}
              <span>
                {label}
                {detail && <small>{detail}</small>}
              </span>
              <ChevronRight />
            </button>
            {!!d.checks?.length && (
              <button className="warn" onClick={p.notes}>
                <TriangleAlert />
                Sheet notes
              </button>
            )}
            <div className="p-tools">
              <h2>
                Items <span>{d.lines.length}</span>
              </h2>
              <button
                className="icon"
                aria-label="Undo"
                onClick={p.undo}
                disabled={!p.undo}
              >
                <Undo2 />
              </button>
              <button
                className="icon"
                aria-label="Redo"
                onClick={p.redo}
                disabled={!p.redo}
              >
                <Redo2 />
              </button>
              <button
                className="p-add"
                aria-label="Add row"
                onClick={() => show(d.lines.length)}
              >
                <Plus />
                Add row
              </button>
            </div>
            <div className="phone-lines">
              {d.lines.map((l, i) => {
                const bad = lineError(l),
                  excluded = !bad && +l.qty === 0;
                const description = l.name.trim() || "Enter description";
                return (
                  <button
                    key={l.id}
                    className={
                      "p-line" +
                      (bad ? " invalid" : excluded ? " excluded" : "")
                    }
                    onClick={() => show(i)}
                    aria-label={"Edit item " + (i + 1) + " " + description}
                  >
                    <span>
                      {description}
                      <small>
                        {bad
                          ? bad === "rate"
                            ? "Enter a rate"
                            : bad === "qty"
                              ? "Check quantity"
                              : "Check description"
                          : excluded
                            ? "Excluded"
                            : l.qty + " × " + money(Math.round(+l.rate * 100))}
                      </small>
                    </span>
                    <b>
                      {excluded || bad
                        ? "—"
                        : money(Math.round(+l.rate * 100) * +l.qty)}
                    </b>
                    <ChevronRight />
                  </button>
                );
              })}
            </div>
            {!d.lines.length && (
              <button className="start-quote" onClick={() => show(0)}>
                <Plus />
                Add first item
              </button>
            )}
            <button className="p-sub" onClick={() => show("charges")}>
              <SlidersHorizontal />
              Charges, discount & GST
              <ChevronRight />
            </button>
            {customer.note && (
              <button className="p-sub" onClick={() => show("customer")}>
                <StickyNote />
                <span>{customer.note}</span>
                <ChevronRight />
              </button>
            )}
            <div className="p-actions">
              <button onClick={() => check(p.saveBuild)}>
                <Layers3 />
                Save build
              </button>
              {current && (
                <button onClick={p.star}>
                  <Star fill={p.favorite ? "currentColor" : "none"} />
                  {p.favorite ? "Favourited" : "Favourite"}
                </button>
              )}
              {p.saved && (
                <button onClick={() => p.newQuote(true)}>
                  <Files />
                  Duplicate
                </button>
              )}
            </div>
          </div>
        </div>
        <div className="p-checkout">
          <button className="p-price" onClick={() => show("charges")}>
            <span>
              Total <ChevronUp />
            </span>
            <strong>{a.error && d.lines.length ? "—" : money(a.total)}</strong>
          </button>
          <button className="outline p-save" onClick={() => check(p.save)}>
            <Save />
            {p.saved ? "Update" : "Save"}
          </button>
          <button className="primary" onClick={() => check(p.preview)}>
            <Eye />
            Preview
          </button>
        </div>
      </div>

      <div className="p-library" hidden={tab !== "builds" && tab !== "history"}>
        <h1>{tab === "history" ? "History" : "Builds"}</h1>
        {p.library}
      </div>
      {tab === "more" && (
        <div className="p-more">
          <h1>More</h1>
          <div className="p-menu">
            <button onClick={p.account}>
              <Cloud />
              Cloud sync<small>{p.sync}</small>
              <ChevronRight />
            </button>
            <button onClick={p.settings}>
              <Settings />
              Shop settings
              <ChevronRight />
            </button>
          </div>
          <h2>Current quote</h2>
          <div className="p-menu">
            <button
              onClick={() => {
                navigate("quote");
                show("customer");
              }}
            >
              <UserRound />
              Customer & date
              <ChevronRight />
            </button>
            <button
              onClick={() => {
                navigate("quote");
                show("charges");
              }}
            >
              <SlidersHorizontal />
              Charges & tax
              <ChevronRight />
            </button>
            <button
              onClick={() => {
                navigate("quote");
                check(p.saveBuild);
              }}
            >
              <Save />
              Save as build
              <ChevronRight />
            </button>
            {p.saved && (
              <button onClick={() => p.newQuote(true)}>
                <Files />
                Duplicate quote
                <ChevronRight />
              </button>
            )}
          </div>
        </div>
      )}
      <nav className="p-nav" aria-label="Workspace">
        {tabs.map(([id, label, Icon]) => (
          <button
            key={id}
            aria-current={id === tab ? "page" : undefined}
            onClick={() => navigate(id)}
          >
            <Icon />
            {label}
          </button>
        ))}
      </nav>
      {typeof panel === "number" && (
        <EditRow
          key={panel}
          index={panel}
          lines={d.lines}
          change={addRows}
          close={close}
          next={show}
        />
      )}
      {panel === "customer" && (
        <Modal title="Quote details" close={close}>
          <div className="p-details">
            {p.contacts}
            {p.meta}
            <button className="primary" onClick={close}>
              <Check />
              Done
            </button>
          </div>
        </Modal>
      )}
      {panel === "charges" && (
        <Modal title="Price breakdown" close={close}>
          {p.extras}
          {a.error && <p role="alert">{a.error}</p>}
          <button className="primary p-done" onClick={close}>
            <Check />
            Done
          </button>
        </Modal>
      )}
    </>
  );
}
export function SharePDF({
  q,
  flash,
}: {
  q: Quote;
  flash: (s: string) => void;
}) {
  const [file, set] = useState<File>();
  const [error, failed] = useState(false);
  const [fallback, download] = useState(false);
  const { draft, settings } = q;
  useEffect(() => {
    const abort = new AbortController();
    set(undefined);
    failed(false);
    import("./quoteFile")
      .then(({ quoteFile }) => quoteFile({ draft, settings }, abort.signal))
      .then((f) => {
        if (!abort.signal.aborted) set(f);
      })
      .catch(() => {
        if (!abort.signal.aborted) failed(true);
      });
    return () => abort.abort();
  }, [draft, settings]);
  const share = file && !fallback && navigator.canShare?.({ files: [file] });
  async function send() {
    if (!file) return;
    if (share) {
      try {
        await navigator.share({ files: [file], title: file.name });
      } catch (e) {
        if ((e as Error).name !== "AbortError") {
          download(true);
          flash("Try Download PDF instead.");
        }
      }
    } else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    }
  }
  if (error) return <span role="alert">Use Print to save a PDF.</span>;
  return (
    <button className="primary" disabled={!file} onClick={send}>
      {share ? <Share2 /> : <Download />}
      {file ? (share ? "Share PDF" : "Download PDF") : "Creating PDF…"}
    </button>
  );
}
