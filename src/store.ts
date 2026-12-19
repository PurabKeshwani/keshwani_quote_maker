import { createClient } from "@supabase/supabase-js";
import { standalone } from "../supabase/functions/_shared/shop";
import { get, set, del } from "idb-keyval";
import { fresh, defaults, type Desk, type Quote, type Build } from "./model";

export const db = createClient(
  import.meta.env.VITE_SUPABASE_URL ||
    "https://rfaeubeecxgwkixucrrc.supabase.co",
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    "sb_publishable_IJpakPvGiEGGZ03iyVwFcQ_XNiJiid0",
);
type Cache = {
  desk: Desk;
  revision: number;
  dirty: boolean;
  pending: number[];
};
type Status =
  | "Local only"
  | "Syncing"
  | "Synced"
  | "Offline"
  | "Sync failed"
  | "Conflict"
  | "Storage full";
const guest = "kc:guest";
export function readDesk(raw: unknown): Desk {
  const d = raw as Desk;
  if (
    !d?.draft?.customer ||
    !Array.isArray(d.draft.lines) ||
    !d.settings?.shop ||
    !Array.isArray(d.history) ||
    !Number.isInteger(d.seq)
  )
    throw Error("Invalid quotation backup");
  for (const q of [
    ...d.history,
    { draft: d.draft, settings: d.settings },
    ...(d.editQuote ? [d.editQuote] : []),
  ]) {
    if (
      !q?.settings?.shop ||
      !q.draft.charges ||
      !q.draft.customer ||
      !q.draft.lines.every((l) =>
        [l.rate, l.qty, l.name].every((v) => typeof v === "string"),
      )
    )
      throw Error("Invalid quotation");
    q.draft.checks = (q.draft.checks ?? []).map((c) =>
      Array.isArray(c) ? c.join(" · ") : String(c),
    );
    for (const l of q.draft.lines) l.rate = l.rate.replaceAll(",", "");
  }
  return {
    ...d,
    settings: { ...defaults, ...d.settings },
    favorites: d.favorites ?? [],
    builds: Object.fromEntries(
      Object.entries(d.builds ?? {}).map(([id, build]) => [
        id,
        standalone(build),
      ]),
    ),
    seq: Math.max(d.seq, ...d.history.map((q) => q.draft.number + 1)),
  };
}
function legacy() {
  try {
    const saved = localStorage.getItem("kc_quote_desk_v1");
    if (saved && !localStorage.getItem("kc:migrated")) {
      const d = readDesk(JSON.parse(saved));
      d.settings.logo =
        JSON.parse(localStorage.getItem("kc_quote_desk_logo") || "null") || "";
      return d;
    }
  } catch {
    /* Original data remains untouched. */
  }
}
export function backup(desk: Desk) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(desk)], { type: "application/json" }),
  );
  a.download = "KC-backup-" + new Date().toISOString().slice(0, 10) + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

async function remoteDesk(owner: string): Promise<Cache | undefined> {
  const { data, error } = await db
    .from("kc_workspaces")
    .select("desk,revision")
    .eq("owner", owner)
    .maybeSingle();
  if (error) throw error;
  if (!data) return;
  const history: Quote[] = [];
  for (let offset = 0; ;) {
    const { data: rows, error } = await db
      .from("kc_quotes")
      .select("snapshot")
      .eq("owner", owner)
      .order("updated_at", { ascending: false })
      .order("number", { ascending: false })
      .range(offset, offset + 199);
    if (error) throw error;
    history.push(...rows.map((r) => r.snapshot));
    if (rows.length < 200) break;
    offset += rows.length;
  }
  return {
    desk: readDesk({ ...data.desk, history }),
    revision: data.revision,
    dirty: false,
    pending: [],
  };
}

export class Workspace {
  owner: string;
  key: string;
  cache?: Cache;
  status: Status = "Syncing";
  failure = "";
  disposed = false;
  private busy = false;
  private timer?: number;
  private notify: () => void;
  constructor(owner: string, notify: () => void) {
    this.owner = owner;
    this.key = owner ? "kc:" + owner : guest;
    this.notify = notify;
  }
  private show(status: Status) {
    this.status = status;
    if (!this.disposed) this.notify();
  }
  private async persist() {
    try {
      await set(this.key, this.cache);
    } catch {
      this.show("Storage full");
      return false;
    }
    return true;
  }
  async open(starter?: Build) {
    this.failure = "";
    try {
      const local = await get<Cache>(this.key);
      if (this.disposed) return;
      if (local) local.desk = readDesk(local.desk);
      if (!this.owner) {
        const old = local ? undefined : legacy();
        this.cache = local ?? {
          desk: old ?? fresh(starter),
          revision: 0,
          dirty: !!old,
          pending: [],
        };
        if (old) {
          if (!(await this.persist())) return;
          localStorage.setItem("kc:migrated", "1");
        }
        this.show("Local only");
        return;
      }
      if (local?.dirty) {
        this.cache = local;
        this.show("Syncing");
        await this.flush();
        return;
      }
      const cloud = await remoteDesk(this.owner);
      if (this.disposed) return;
      if (cloud) {
        this.cache = cloud;
        await this.persist();
        this.show("Synced");
      } else {
        const offline = await get<Cache>(guest);
        if (this.disposed) return;
        const desk = offline?.dirty ? readDesk(offline.desk) : fresh(starter);
        this.cache = {
          desk,
          revision: 0,
          dirty: true,
          pending: desk.history.map((q) => q.draft.number),
        };
        if ((await this.persist()) && offline?.dirty) await del(guest);
        await this.flush();
      }
    } catch {
      if (this.disposed) return;
      this.cache = await get<Cache>(this.key).catch(() => undefined);
      this.failure = this.cache
        ? ""
        : "Could not open your workspace. Check your connection and retry.";
      this.show(navigator.onLine ? "Sync failed" : "Offline");
    }
  }
  change(desk: Desk, changed?: number[]) {
    if (!this.cache || this.disposed) return;
    this.cache = {
      ...this.cache,
      desk,
      dirty: true,
      pending: [...new Set([...this.cache.pending, ...(changed ?? [])])],
    };
    void this.persist();
    if (!this.owner || this.status === "Conflict") {
      this.notify();
      return;
    }
    this.show(navigator.onLine ? "Syncing" : "Offline");
    this.schedule(changed ? 0 : 550);
  }
  private schedule(ms: number) {
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.flush(), ms);
  }
  async flush() {
    if (
      this.busy ||
      this.disposed ||
      !this.owner ||
      !this.cache ||
      this.status === "Conflict"
    )
      return;
    if (!navigator.onLine) {
      this.show("Offline");
      return;
    }
    this.busy = true;
    const sent = this.cache;
    try {
      if (!sent.dirty) {
        const { data, error } = await db
          .from("kc_workspaces")
          .select("revision")
          .eq("owner", this.owner)
          .single();
        if (error) throw error;
        if (data.revision !== sent.revision) {
          const latest = await remoteDesk(this.owner);
          if (!latest) throw Error();
          if (sent !== this.cache) {
            this.show("Conflict");
            return;
          }
          this.cache = latest;
          await this.persist();
        }
        if (!this.cache.dirty) this.show("Synced");
        return;
      }
      const { history, ...payload } = sent.desk;
      const changed_quotes = history.filter((q) =>
        sent.pending.includes(q.draft.number),
      );
      const { data, error } = await db.rpc("kc_commit", {
        expected: sent.revision,
        payload,
        changed_quotes,
      });
      if (this.disposed) return;
      if (error) {
        if (error.message.includes("KC_CONFLICT")) {
          this.show("Conflict");
          return;
        }
        throw error;
      }
      const more = this.cache !== sent;
      this.cache = {
        ...this.cache,
        revision: data,
        dirty: more,
        pending: more ? this.cache.pending : [],
      };
      await this.persist();
      this.show(this.cache.dirty ? "Syncing" : "Synced");
    } catch {
      this.show(navigator.onLine ? "Sync failed" : "Offline");
      this.schedule(12000);
    } finally {
      this.busy = false;
      if (this.cache?.dirty && this.status === "Syncing") this.schedule(200);
    }
  }
  async reloadCloud() {
    if (!this.cache) return;
    backup(this.cache.desk);
    const latest = await remoteDesk(this.owner);
    if (!latest) throw Error();
    this.cache = latest;
    await this.persist();
    this.show("Synced");
  }
  close() {
    this.disposed = true;
    clearTimeout(this.timer);
  }
}
