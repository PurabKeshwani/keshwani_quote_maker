import { Catalog, useShop } from "./Catalog";
import { lazy, Suspense } from "react";
const Management = lazy(() => import("./Management"));
const manager = location.pathname.replace(/\/+$/, "") === "/manage";
import { createRoot } from "react-dom/client";
import {
  useState,
  useEffect,
  useRef,
  useReducer,
  useMemo,
  useLayoutEffect,
} from "react";
import type { User } from "@supabase/supabase-js";
import {
  Cloud,
  CloudCheck,
  Keyboard,
  Settings,
  Plus,
  Eye,
  Printer,
  Save,
  Phone,
  UserRound,
  UserRoundCheck,
  CalendarDays,
  StickyNote,
  Copy,
  MessageCircle,
  Monitor,
  ArrowLeft,
  TriangleAlert,
  Files,
  ChevronDown,
} from "lucide-react";
import { Sheet, focusCell } from "./Sheet";
import { Library } from "./Library";
import { Paper } from "./Paper";
import { Modal, Account, BuildForm, SettingsForm, Shortcuts } from "./Dialogs";
import { Workspace, db } from "./store";
import {
  type Build,
  type Draft,
  type Desk,
  type Quote,
  type Line,
  active,
  applyDraft,
  blank,
  saveQuote,
  withBuild,
  featured,
  money,
  calculate,
  code,
  dateLabel,
  preparers,
  validPrice,
  quoteText,
  today,
} from "./model";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-500.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "./style.css";
import "./phone.css";
import { Pocket, SharePDF, type Tab } from "./Pocket";
import { usePhone } from "./usePhone";

type View = "account" | "settings" | "keys" | "preview" | "build" | "checks";
const titles = {
  account: "Cloud sync",
  settings: "Shop settings",
  keys: "Keyboard shortcuts",
  preview: "Print preview",
  build: "Save build",
  checks: "Original sheet notes",
};
const selectInput = (id: string) =>
  requestAnimationFrame(() => {
    const el = document.getElementById(id) as HTMLInputElement | null;
    el?.focus();
    el?.select();
  });
function Editor({ store, user }: { store: Workspace; user: User | null }) {
  const desk = store.cache!.desk;
  const q = active(desk),
    d = q.draft,
    c = d.charges;
  const a = calculate(d);
  const [modal, showModal] = useState<View>();
  function setModal(view?: View) {
    setToast("");
    showModal(view);
  }
  const phone = usePhone();
  const [tab, setTab] = useState<Tab>("quote");
  const [reset, bump] = useReducer((n: number) => n + 1, 0);
  function navigate(next: Tab) {
    setToast("");
    setTab(next);
    if (next === "builds" || next === "history") setHistory(next === "history");
  }
  function reveal() {
    navigate("quote");
    bump();
  }
  const [history, setHistory] = useState(false);
  const [toast, setToast] = useState("");
  const timer = useRef<number>(0);
  const undo = useRef<Draft[]>([]),
    redo = useRef<Draft[]>([]),
    last = useRef("");
  const versions = useRef(store.cache!.revision);
  const previous = useRef(d);
  const { builds: presets } = useShop();
  const builds = useMemo(() => {
    const all = new Map(presets.map((b) => [b.id, b]));
    Object.values(desk.builds).forEach((b) => all.set(b.id, b));
    const order = [
      ...Object.keys(desk.builds).reverse(),
      ...featured.filter((id) => all.has(id)),
    ];
    return [...new Set([...order, ...all.keys()])].map((id) => all.get(id)!);
  }, [desk.builds, presets]);
  const current = builds.find((b) => b.id === d.presetId);
  const saved = useMemo(
    () => desk.history.find((x) => x.draft.number === d.number),
    [desk.history, d.number],
  );
  const dirty = !!saved && JSON.stringify(saved.draft) !== JSON.stringify(d);
  const close = () => setModal(undefined);
  function flash(msg: string) {
    setToast(msg);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(""), 2600);
  }
  function clearSteps() {
    undo.current = [];
    redo.current = [];
    last.current = "";
  }
  useLayoutEffect(() => {
    if (versions.current !== store.cache!.revision && previous.current !== d)
      clearSteps();
    versions.current = store.cache!.revision;
    previous.current = d;
  }, [d, store.cache!.revision]);
  function edit(patch: Partial<Draft>, key = "") {
    if (!key || last.current !== key) {
      undo.current = [...undo.current.slice(-79), d];
    }
    last.current = key;
    redo.current = [];
    store.change(applyDraft(desk, { ...d, ...patch }));
  }
  function step(back: boolean) {
    const item = (back ? undo : redo).current.pop();
    if (item) {
      (back ? redo : undo).current.push(d);
      last.current = "";
      store.change(applyDraft(desk, item));
    }
  }
  function setCustomer(key: keyof Draft["customer"], value: string) {
    edit({ customer: { ...d.customer, [key]: value } }, key);
  }
  function charge(key: keyof Draft["charges"], value: string) {
    edit({ charges: { ...c, [key]: value.replaceAll(",", "") } }, key);
  }
  function canLeave() {
    if (dirty)
      return confirm(
        "Discard unsaved edits to " +
          code(d.number) +
          "? The saved quote will stay in History.",
      );
    if (saved) return true;
    const initial = current
      ? withBuild(blank(d.number, desk.settings), current)
      : blank(d.number, desk.settings);
    const changed =
      JSON.stringify(
        d.lines.map(({ name, rate, qty }) => [name, rate, qty]),
      ) !==
      JSON.stringify(
        initial.lines.map(({ name, rate, qty }) => [name, rate, qty]),
      );
    return (
      (!changed &&
        !Object.values(d.customer).some(Boolean) &&
        !d.preparer &&
        JSON.stringify(c) === JSON.stringify(initial.charges)) ||
      confirm("Discard this draft and start a new quotation?")
    );
  }
  function switchDesk(next: Desk) {
    clearSteps();
    store.change(next);
    document.querySelector(".grid-scroll")?.scrollTo(0, 0);
  }
  function replaceBackgroundDraft() {
    if (
      !desk.editQuote ||
      desk.history.some((q) => q.draft.number === desk.draft.number)
    )
      return true;
    const draft = desk.draft;
    return (
      (!draft.lines.length &&
        !Object.values(draft.customer).some(Boolean) &&
        !draft.preparer) ||
      confirm(
        "Replace the open draft " +
          code(draft.number) +
          "? Choose Cancel to keep it.",
      )
    );
  }
  function fresh(copy = false) {
    if (!copy && !canLeave()) return;
    if (!replaceBackgroundDraft()) return;
    const draft = blank(desk.seq, desk.settings);
    switchDesk({
      ...desk,
      editQuote: null,
      draft: copy ? { ...d, number: desk.seq, date: today() } : draft,
    });
    setHistory(false);
    if (phone) {
      if (copy) reveal();
      else navigate("builds");
      return;
    }
    selectInput(copy ? "customer" : "library-search");
  }
  function choose(build: Build) {
    if (saved && (!canLeave() || !replaceBackgroundDraft())) return;
    const draft = saved ? blank(desk.seq, desk.settings) : d;
    const updated = withBuild(draft, build);
    if (saved) switchDesk({ ...desk, editQuote: null, draft: updated });
    else edit(updated);
    document.querySelector(".grid-scroll")?.scrollTo(0, 0);
    if (phone) reveal();
    else selectInput("customer");
  }
  function openQuote(quote: Quote) {
    if ((desk.editQuote || dirty) && !canLeave()) return;
    switchDesk({ ...desk, editQuote: quote });
    reveal();
  }
  function check(build = false) {
    const bad = build
      ? d.lines.find(
          (l) =>
            !l.name.trim() ||
            l.name.trim() === "Unnamed item" ||
            (l.rate && !validPrice(l.rate)),
        )
      : null;
    if (a.error || bad) {
      const item = a.invalid ?? bad;
      flash(a.error || "Check all build part names and rates.");
      if (item)
        requestAnimationFrame(() => {
          const el = document.querySelector<HTMLInputElement>(
            '.sheet [aria-invalid="true"]',
          );
          if (el) el.focus();
          else focusCell(d.lines.indexOf(item), !item.name.trim() ? 0 : 2);
        });
      return false;
    }
    return true;
  }
  function save(print = false) {
    if (!check()) return;
    store.change(saveQuote(desk), [d.number]);
    if (!print) {
      flash(code(d.number) + " saved to History");
      return;
    }
    close();
    const title = document.title;
    document.title = q.settings.shop + " - " + code(d.number);
    requestAnimationFrame(() => {
      window.print();
      document.title = title;
    });
  }
  function saveBuild(name: string, group: string, replace: boolean) {
    const id = replace && current ? current.id : crypto.randomUUID();
    const b: Build = {
      id,
      name,
      group,
      art: current?.art,
      checks: [],
      items: d.lines.map((l) => [
        l.name.trim(),
        l.rate === "" ? null : Number(l.rate),
        Number(l.qty),
      ]),
    };
    store.change({
      ...applyDraft(desk, { ...d, presetName: name, presetId: id, checks: [] }),
      builds: { ...desk.builds, [id]: b },
    });
    close();
    flash("Build saved");
  }
  async function share(whatsapp = false) {
    if (!check()) return;
    const text = quoteText(q);
    if (whatsapp) {
      const n = d.customer.phone.replace(/\D/g, "");
      window.open(
        "https://wa.me/" +
          (n.length === 10 ? "91" + n : n) +
          "?text=" +
          encodeURIComponent(text),
        "_blank",
        "noopener,noreferrer",
      );
    } else {
      try {
        await navigator.clipboard.writeText(text);
        flash("Quotation copied");
      } catch {
        flash("Clipboard access unavailable");
      }
    }
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.isComposing) return;
      const k = e.key.toLowerCase(),
        ctrl = e.ctrlKey || e.metaKey;
      if (!modal && document.querySelector("dialog[open]")) return;
      if (ctrl && k === "p") {
        e.preventDefault();
        if (!modal || modal === "preview") save(true);
        return;
      }
      if (modal) return;
      if (ctrl && (k === "k" || k === "h")) {
        navigate(k === "h" ? "history" : "builds");
        selectInput("library-search");
      } else if (ctrl && k === "s") {
        if (e.shiftKey) {
          if (check(true)) setModal("build");
        } else save();
      } else if (
        ctrl &&
        (k === "z" || k === "y") &&
        document.activeElement?.id !== "library-search"
      )
        step(k === "z" && !e.shiftKey);
      else if (e.altKey && k === "n") fresh();
      else if (e.altKey && k === "p") {
        if (check()) setModal("preview");
      } else if (k === "f1") setModal("keys");
      else if (k === "f3") selectInput("customer");
      else if (k === "f6" || (e.altKey && k === "r")) focusCell(0, 2);
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const toggle = (id: string) =>
    store.change({
      ...desk,
      favorites: desk.favorites.includes(id)
        ? desk.favorites.filter((v) => v !== id)
        : [id, ...desk.favorites],
    });
  const library = (
    <Library
      {...{ desk, builds, choose, history, setHistory }}
      open={openQuote}
      toggle={toggle}
    />
  );
  const contacts = (
    <div className="contacts">
      <label>
        <UserRound />
        <input
          data-first={phone || undefined}
          id="customer"
          aria-label="Customer name"
          placeholder="Customer name"
          value={d.customer.name}
          onChange={(e) => setCustomer("name", e.target.value)}
        />
      </label>
      <label>
        <Phone />
        <input
          type="tel"
          aria-label="Phone number"
          placeholder="Phone number"
          value={d.customer.phone}
          onChange={(e) => setCustomer("phone", e.target.value)}
        />
      </label>
      <label>
        <UserRoundCheck />
        <select
          aria-label="Prepared by"
          value={d.preparer ?? ""}
          onChange={(e) => edit({ preparer: e.target.value })}
        >
          <option value="">Prepared by</option>
          {Object.entries(preparers).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
  const note = (
    <label className="notes">
      <StickyNote />
      <input
        value={d.customer.note}
        placeholder="Add a note to the quotation"
        aria-label="Quote note"
        onChange={(e) => setCustomer("note", e.target.value)}
      />
    </label>
  );
  const bottom = (
    <div className="bottom">
      <div className="extras">
        <div className="charges">
          <label>
            Assembly (₹)
            <input
              inputMode="decimal"
              placeholder="0"
              value={c.assembly}
              onFocus={(e) => e.target.select()}
              onChange={(e) => charge("assembly", e.target.value)}
            />
          </label>
          <label>
            Discount (₹)
            <input
              inputMode="decimal"
              placeholder="0"
              value={c.discount}
              onChange={(e) => charge("discount", e.target.value)}
            />
          </label>
          <label>
            GST
            <select
              value={c.gstMode}
              onChange={(e) => charge("gstMode", e.target.value)}
            >
              <option value="none">No GST</option>
              <option value="extra">Add GST</option>
            </select>
          </label>
          {c.gstMode === "extra" && (
            <label>
              Rate (%)
              <input
                inputMode="decimal"
                value={c.gstRate}
                onChange={(e) => charge("gstRate", e.target.value)}
              />
            </label>
          )}
        </div>
        {!phone && note}
      </div>
      <div className="summary">
        <div>
          Subtotal <b>{money(a.subtotal)}</b>
        </div>
        {!!a.assembly && (
          <div>
            Assembly<b>+{money(a.assembly)}</b>
          </div>
        )}
        {!!a.discount && (
          <div>
            Discount<b>−{money(a.discount)}</b>
          </div>
        )}
        {c.gstMode === "extra" && (
          <div>
            GST ({c.gstRate}%)<b>+{money(a.gst)}</b>
          </div>
        )}
        <div className="total">
          Total{" "}
          <strong>{a.error && d.lines.length ? "—" : money(a.total)}</strong>
        </div>
      </div>
    </div>
  );
  const previewActions = (
    <>
      <button className="outline" onClick={() => share()}>
        <Copy />
        Copy text
      </button>
      <button className="outline" onClick={() => share(true)}>
        <MessageCircle />
        WhatsApp
      </button>
      <button
        className={phone ? "outline" : "primary"}
        onClick={() => save(true)}
      >
        <Printer />
        {phone ? "Print" : "Print / PDF"}
      </button>
      {phone && <SharePDF q={q} flash={flash} />}
    </>
  );
  return (
    <>
      <div
        className={phone ? "app pocket" : "app"}
        onBlur={() => {
          last.current = "";
        }}
      >
        {phone ? (
          <Pocket
            {...{ q, current, tab, navigate, library, contacts, dirty, reset }}
            sync={store.status}
            editor={!!desk.editQuote}
            saved={!!saved}
            extras={bottom}
            meta={
              <>
                <label>
                  Quote date
                  <input
                    type="date"
                    value={d.date}
                    onChange={(e) => edit({ date: e.target.value }, "date")}
                  />
                </label>
                {note}
              </>
            }
            newQuote={fresh}
            goBack={() => {
              if (canLeave()) switchDesk({ ...desk, editQuote: null });
            }}
            account={() => setModal("account")}
            settings={() => setModal("settings")}
            notes={() => setModal("checks")}
            preview={() => check() && setModal("preview")}
            save={() => save()}
            saveBuild={() => check(true) && setModal("build")}
            undo={undo.current.length ? () => step(true) : undefined}
            redo={redo.current.length ? () => step(false) : undefined}
            favorite={!!current && desk.favorites.includes(current.id)}
            star={() => current && toggle(current.id)}
            change={(lines) => edit({ lines })}
          />
        ) : (
          <>
            <header>
              <div className="brand">
                <img src={desk.settings.logo || "/mark.svg"} alt="" />
                {desk.settings.shop}
              </div>
              <i />
              <span className="appTitle">Quote Maker</span>
              <a className="manage-link" href="/manage">
                Manage
              </a>
              <span className="spacer" />
              <button
                className={
                  "cloud " +
                  (store.status === "Synced"
                    ? "good"
                    : store.status === "Local only"
                      ? ""
                      : "warn")
                }
                onClick={() => setModal("account")}
              >
                {store.status === "Synced" ? <CloudCheck /> : <Cloud />}
                {user || store.status === "Storage full"
                  ? store.status
                  : "Sign in to sync"}
              </button>
              <i />
              <button
                className="icon"
                title="Keyboard shortcuts (F1)"
                onClick={() => setModal("keys")}
              >
                <Keyboard />
              </button>
              <button
                className="icon"
                title="Shop settings"
                onClick={() => setModal("settings")}
              >
                <Settings />
              </button>
              <button className="new outline" onClick={() => fresh()}>
                <Plus />
                New quote
              </button>
            </header>
            {library}
            <main>
              <div className="head">
                <div className="title">
                  <h1 title={d.presetName}>
                    {d.presetName || "New quotation"}
                  </h1>
                  <div className="meta">
                    {code(d.number)}
                    <span>·</span>
                    <label className="date">
                      <CalendarDays />
                      {d.date ? dateLabel(d.date) : "Select date"}
                      <ChevronDown />
                      <input
                        aria-label="Quote date"
                        type="date"
                        value={d.date.slice(0, 10)}
                        onChange={(e) => edit({ date: e.target.value }, "date")}
                      />
                    </label>
                    {saved && (
                      <span className="saved">
                        {dirty ? "Edited" : "Saved"}
                      </span>
                    )}
                    {!!d.checks?.length && (
                      <button
                        className="warn"
                        onClick={() => setModal("checks")}
                      >
                        <TriangleAlert />
                        Sheet notes
                      </button>
                    )}
                  </div>
                </div>
                <div className="head-actions">
                  {desk.editQuote && (
                    <button
                      title="Back to draft"
                      onClick={() => {
                        if (canLeave())
                          switchDesk({ ...desk, editQuote: null });
                      }}
                    >
                      <ArrowLeft />
                      Draft
                    </button>
                  )}
                  {saved && (
                    <button
                      className="icon"
                      title="Duplicate as new quote"
                      onClick={() => fresh(true)}
                    >
                      <Files />
                    </button>
                  )}
                  <button className="outline" onClick={() => save()}>
                    <Save />
                    {saved ? "Update" : "Save"}
                    <kbd>Ctrl S</kbd>
                  </button>
                  <button
                    className="outline"
                    onClick={() => check() && setModal("preview")}
                  >
                    <Eye />
                    Preview
                  </button>
                  <button className="primary" onClick={() => save(true)}>
                    <Printer />
                    Print <kbd>Ctrl P</kbd>
                  </button>
                </div>
              </div>
              {contacts}
              <Sheet
                lines={d.lines}
                update={(lines: Line[], key) => edit({ lines }, key)}
                undo={undo.current.length ? () => step(true) : undefined}
                redo={redo.current.length ? () => step(false) : undefined}
                saveBuild={() => check(true) && setModal("build")}
              />
              {bottom}
            </main>
          </>
        )}
        {toast && !modal && (
          <div role="status" className="toast">
            {toast}
          </div>
        )}
        {modal && (
          <Modal
            key={modal}
            title={
              phone && modal === "preview" ? "Quote preview" : titles[modal]
            }
            close={close}
            wide={modal === "preview"}
          >
            {toast && (
              <div role="status" className="toast">
                {toast}
              </div>
            )}
            {modal === "preview" && (
              <>
                <div className="preview">
                  <Paper quote={q} />
                </div>
                <div className="actions">{previewActions}</div>
              </>
            )}
            {modal === "build" && (
              <BuildForm
                initial={current}
                title={d.presetName ?? ""}
                save={saveBuild}
              />
            )}
            {modal === "keys" && <Shortcuts />}
            {modal === "checks" && d.checks.map((s) => <p key={s}>{s}</p>)}
            {modal === "account" && (
              <Account store={store} email={user?.email} close={close} />
            )}
            {modal === "settings" && (
              <SettingsForm
                desk={desk}
                save={(settings) => {
                  store.change({ ...desk, settings });
                  close();
                  flash("Settings saved");
                }}
                restore={(data) => {
                  const history = [
                    ...data.history,
                    ...desk.history.filter(
                      (q) =>
                        !data.history.some(
                          (h) => h.draft.number === q.draft.number,
                        ),
                    ),
                  ];
                  store.change(
                    {
                      ...data,
                      history,
                      seq: Math.max(desk.seq, data.seq),
                      builds: { ...desk.builds, ...data.builds },
                    },
                    data.history.map((x) => x.draft.number),
                  );
                  clearSteps();
                  close();
                  flash("Backup imported");
                }}
              />
            )}
          </Modal>
        )}
      </div>
      <div id="print">{!a.error ? <Paper quote={q} /> : a.error}</div>
    </>
  );
}
function DeskView({ user }: { user: User | null }) {
  const { builds } = useShop();
  const starter = builds.find((b) => b.id === "F18") ?? builds[0];
  const [, refresh] = useReducer((n) => n + 1, 0);
  const [store] = useState(() => new Workspace(user?.id ?? "", refresh));
  useEffect(() => {
    void store.open(starter);
    const sync = () => void store.flush();
    const hide = () => {
      if (document.hidden && store.cache?.dirty) sync();
    };
    window.addEventListener("online", sync);
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", hide);
    return () => {
      store.close();
      window.removeEventListener("online", sync);
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [store]);
  if (!store.cache)
    return (
      <div className="center">
        {store.failure || "Opening quotes…"}
        {store.failure && (
          <>
            <button onClick={() => store.open(starter)}>Retry</button>
            <button onClick={() => db.auth.signOut({ scope: "local" })}>
              Sign out
            </button>
          </>
        )}
      </div>
    );
  return <Editor store={store} user={user} />;
}
function App() {
  const phone = usePhone();
  const [user, setUser] = useState<User | null>();
  useEffect(() => {
    const { data } = db.auth.onAuthStateChange((_event, session) =>
      setUser(session?.user ?? null),
    );
    return () => data.subscription.unsubscribe();
  }, []);
  if (manager && phone)
    return (
      <div className="desktop-only">
        <Monitor />
        <h1>Manage builds on desktop</h1>
        <a href="/">Open Quote Maker</a>
      </div>
    );
  if (manager)
    return (
      <Suspense fallback={<div className="center">Opening manager…</div>}>
        <Management key={user?.id ?? "guest"} owner={user?.id ?? ""} />
      </Suspense>
    );
  return user === undefined ? null : (
    <Catalog>
      <DeskView key={user?.id ?? "guest"} user={user} />
    </Catalog>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
