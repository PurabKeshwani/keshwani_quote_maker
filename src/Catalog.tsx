import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { get, set } from "idb-keyval";
import { db } from "./store";
import { buildLibrary, type Shop } from "../supabase/functions/_shared/shop";
const context = createContext<Shop | null>(null);
export function useShop() {
  return useContext(context)!;
}
export function buildGroups(shop: Shop) {
  return shop.categories.map((c) => c.name);
}
const cacheKey = "kc:public-shop-v1";
export function remember(shop: Shop) {
  return set(cacheKey, buildLibrary(shop)).catch(() => {});
}
export function Catalog({ children }: { children: ReactNode }) {
  const [shop, show] = useState<Shop>();
  const [failure, setFailure] = useState(false);
  useEffect(() => {
    let stopped = false,
      loading = false;
    let retries = 0;
    let retry: number | undefined;
    async function refresh() {
      if (loading) return;
      loading = true;
      const cached = await get<Shop>(cacheKey).catch(() => undefined);
      const local = cached && buildLibrary(cached);
      if (cached && Object.keys(cached).length > 3) void remember(cached);
      if (stopped) return;
      if (local)
        show((old) => (old && old.revision >= local.revision ? old : local));
      try {
        const { data, error } = await db
          .rpc("kc_shop", { known: local?.revision ?? 0 })
          .abortSignal(AbortSignal.timeout(12000));
        if (error) throw error;
        if (!stopped && data) {
          show(buildLibrary(data));
          await remember(data);
        }
        if (!stopped) setFailure(false);
      } catch {
        if (!stopped && !local && navigator.onLine && retries++ === 0) {
          retry = window.setTimeout(refresh, 350);
        } else if (!stopped) setFailure(true);
      } finally {
        loading = false;
      }
    }
    void refresh();
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      stopped = true;
      clearTimeout(retry);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
    };
  }, []);
  if (!shop)
    return (
      <div className="center">
        {failure ? (
          <>
            Builds unavailable.{" "}
            <button className="outline" onClick={() => location.reload()}>
              Retry
            </button>
          </>
        ) : (
          "Opening builds…"
        )}
      </div>
    );
  return <context.Provider value={shop}>{children}</context.Provider>;
}
