import { buildGroups, useShop } from "./Catalog";
import { Hardware } from "./Hardware";
import { useState, useRef, useLayoutEffect, type ReactNode } from "react";
import { X, Search, Cloud, Download, Upload } from "lucide-react";
import {
  type Build,
  type Settings,
  type Desk,
  catalogue,
  money,
  validPrice,
} from "./model";
import { type Workspace, backup, db, readDesk } from "./store";

export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const d = ref.current!;
    d.showModal();
    d.querySelector<HTMLElement>("[data-first]")?.focus();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? "wide" : ""}
      onCancel={close}
      aria-label={title}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="panel">
        <div className="dialog-title">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Parts({
  builds,
  add,
}: {
  builds: Build[];
  add: (name: string, rate: number | null) => void;
}) {
  const shop = useShop();
  const [parts] = useState(() => catalogue(builds, shop));
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const results = parts.filter((p) =>
    query
      .toLowerCase()
      .split(/\s+/)
      .every((t) => p.search.toLowerCase().includes(t)),
  );
  return (
    <>
      <div className="lookup">
        <Search />
        <input
          data-first
          placeholder="Part, brand or build"
          aria-label="Find part"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIndex(0);
            document.querySelector(".parts")?.scrollTo(0, 0);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && results[index])
              add(results[index].name, results[index].rate);
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const next = Math.max(
                0,
                Math.min(
                  results.length - 1,
                  index + (e.key === "ArrowDown" ? 1 : -1),
                ),
              );
              setIndex(next);
              document
                .getElementById("result-" + next)
                ?.scrollIntoView({ block: "nearest" });
            }
          }}
        />
      </div>
      <div className="parts">
        {!results.length && (
          <p>No matching parts. Use Add row for a custom part.</p>
        )}
        {results.map((p, i) => (
          <button
            key={i}
            id={"result-" + i}
            aria-pressed={i === index}
            onClick={() => add(p.name, p.rate)}
          >
            <Hardware icon={p.icon} />
            <span className="spacer">{p.name}</span>{" "}
            <b>
              {p.rate == null ? "Enter rate" : money(Math.round(p.rate * 100))}
            </b>
          </button>
        ))}
      </div>
    </>
  );
}
export function BuildForm({
  initial,
  title,
  save,
}: {
  initial?: Build;
  title: string;
  save: (name: string, group: string, replace: boolean) => void;
}) {
  const [name, setName] = useState(title);
  const groups = buildGroups(useShop());
  if (initial && !groups.includes(initial.group)) groups.push(initial.group);
  const [group, setGroup] = useState(
    initial?.group ?? (groups.includes("Other") ? "Other" : groups[0]),
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) save(name.trim(), group, false);
      }}
    >
      <label>
        Personal build name
        <input
          data-first
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          onFocus={(e) => e.target.select()}
        />
      </label>
      <label>
        Group
        <select value={group} onChange={(e) => setGroup(e.target.value)}>
          {groups.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
      </label>
      <div className="actions">
        {initial && (
          <button
            type="button"
            className="outline"
            disabled={!name.trim()}
            onClick={() => save(name.trim(), group, true)}
          >
            Update my copy
          </button>
        )}
        <button disabled={!name.trim()} className="primary">
          Save as new build
        </button>
      </div>
    </form>
  );
}
export function SettingsForm({
  desk,
  save,
  restore,
}: {
  desk: Desk;
  save: (s: Settings) => void;
  restore: (d: Desk) => void;
}) {
  const [s, change] = useState(desk.settings);
  const [error, setError] = useState("");
  const field = (k: keyof Settings, label: string, type = "text") => (
    <label>
      {label}
      <input
        type={type}
        required={k === "shop" || type === "number"}
        value={s[k] ?? ""}
        min="0"
        max={k === "valid" ? 365 : k === "gstRate" ? 100 : 9999999}
        step={k === "valid" ? 1 : 0.01}
        onChange={(e) => change({ ...s, [k]: e.target.value })}
      />
    </label>
  );
  async function logo(file?: File) {
    if (!file) return;
    try {
      if (file.size > 10 * 1024 * 1024) throw Error();
      const image = await createImageBitmap(file);
      const c = document.createElement("canvas");
      const scale = Math.min(1, 300 / Math.max(image.width, image.height));
      c.width = image.width * scale;
      c.height = image.height * scale;
      c.getContext("2d")!.drawImage(image, 0, 0, c.width, c.height);
      change({ ...s, logo: c.toDataURL("image/webp", 0.9) });
      image.close();
    } catch {
      setError("Choose a PNG, JPG or WebP up to 10 MB.");
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!s.shop.trim() || !validPrice(s.assembly) || !validPrice(s.gstRate))
          return setError("Check shop name and charges.");
        save({ ...s, valid: Number(s.valid) });
      }}
    >
      <div className="logo-edit">
        <img alt="Shop logo" src={s.logo || "/mark.svg"} />
        <button
          className="outline"
          type="button"
          onClick={() => document.getElementById("logo")?.click()}
        >
          Choose logo
        </button>
        <input
          id="logo"
          hidden
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => logo(e.target.files?.[0])}
        />
        {s.logo && (
          <button type="button" onClick={() => change({ ...s, logo: "" })}>
            Remove
          </button>
        )}
      </div>
      <div className="fields">
        {field("shop", "Shop name")}
        {field("phone", "Shop phone")}
      </div>
      {field("address", "Address")}
      <div className="fields">
        {field("valid", "Validity (days)", "number")}
        {field("assembly", "Assembly (₹)", "number")}
      </div>
      <div className="fields">
        <label>
          Default GST
          <select
            value={s.gstMode}
            onChange={(e) => change({ ...s, gstMode: e.target.value })}
          >
            <option value="none">No GST</option>
            <option value="extra">Add GST</option>
          </select>
        </label>
        {field("gstRate", "GST rate (%)", "number")}
      </div>
      <label>
        Print terms
        <textarea
          rows={2}
          value={s.terms}
          onChange={(e) => change({ ...s, terms: e.target.value })}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button type="button" onClick={() => backup(desk)}>
          <Download />
          Backup
        </button>
        <button
          type="button"
          onClick={() => document.getElementById("restore")?.click()}
        >
          <Upload />
          Import
        </button>
        <input
          type="file"
          hidden
          id="restore"
          accept=".json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
              const data = readDesk(JSON.parse(await f.text()));
              if (
                confirm(
                  "Import backup? A copy of this workspace will download first. Existing quotes with the same number will be replaced.",
                )
              ) {
                backup(desk);
                restore(data);
              }
            } catch {
              setError("Could not open this quotation backup.");
            }
          }}
        />
        <span className="spacer" />
        <button className="primary">Save settings</button>
      </div>
    </form>
  );
}

export function Account({
  store,
  email,
  close,
}: {
  store: Workspace;
  email?: string;
  close: () => void;
}) {
  const [signup, setSignup] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  if (email)
    return (
      <>
        <p>
          {email} · {store.status}
        </p>
        {store.status === "Conflict" ? (
          <>
            <p>
              Another copy changed this workspace. Download your edits and load
              the cloud copy to continue.
            </p>
            <button
              className="primary"
              onClick={() =>
                store
                  .reloadCloud()
                  .then(close)
                  .catch(() =>
                    setMessage("Unable to load cloud copy. Retry when online."),
                  )
              }
            >
              Back up edits & load cloud
            </button>
          </>
        ) : (
          <>
            <div className="actions">
              <button
                className="outline"
                disabled={store.cache?.dirty}
                onClick={() => db.auth.signOut({ scope: "local" })}
              >
                Sign out
              </button>
              <button
                className="primary"
                onClick={() => {
                  void store.flush();
                  close();
                }}
              >
                Sync now
              </button>
            </div>
          </>
        )}
        {message && <p role="alert">{message}</p>}
      </>
    );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const values = {
          email: String(form.get("email")).trim(),
          password: String(form.get("password")),
        };
        setBusy(true);
        setMessage("");
        try {
          const { data, error } = signup
            ? await db.auth.signUp({
                ...values,
                options: { emailRedirectTo: location.origin },
              })
            : await db.auth.signInWithPassword(values);
          if (error) setMessage(error.message);
          else if (!data.session) {
            setMessage("Confirm your email, then sign in here.");
            setSignup(false);
          }
        } catch {
          setMessage("Connection failed. Please retry.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <p>
        Quotes are saved on this device. Sign in to restore them after
        reinstalling. A new account starts with this device’s quotes.
      </p>
      <label>
        Email
        <input
          data-first
          required
          type="email"
          name="email"
          autoComplete="email"
        />
      </label>
      <label>
        Password
        <input
          required
          type="password"
          name="password"
          autoComplete={signup ? "new-password" : "current-password"}
          minLength={signup ? 8 : 1}
        />
      </label>
      {message && <p role="status">{message}</p>}
      <div className="actions">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setSignup(!signup);
            setMessage("");
          }}
        >
          {signup ? "Back to sign in" : "Create account"}
        </button>
        <button className="primary" disabled={busy}>
          <Cloud />
          {busy ? "Connecting…" : signup ? "Create account" : "Sign in"}
        </button>
      </div>
    </form>
  );
}
export function Shortcuts() {
  return (
    <div className="shortcuts">
      {[
        ["Search builds", "Ctrl K"],
        ["Search history", "Ctrl H"],
        ["Customer name", "F3"],
        ["First rate", "Alt R / F6"],
        ["Find part", "F4"],
        ["Navigate cells", "Arrows / Tab"],
        ["Edit within cell", "F2"],
        ["Next / previous row", "Enter / Shift Enter"],
        ["Insert row below", "Ctrl Enter"],
        ["Remove row", "Ctrl Delete"],
        ["Exclude from print", "Qty 0"],
        ["Undo / redo", "Ctrl Z / Ctrl Y"],
        ["Save quote", "Ctrl S"],
        ["Save build", "Ctrl Shift S"],
        ["New quote", "Alt N"],
        ["Preview", "Alt P"],
        ["Save & print", "Ctrl P"],
        ["Shortcuts", "F1"],
      ].map(([label, key]) => (
        <div key={key}>
          {label}
          <kbd>{key}</kbd>
        </div>
      ))}
    </div>
  );
}
