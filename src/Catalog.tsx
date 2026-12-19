import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { get, set } from "idb-keyval";
import { db } from "./store";
import type { Shop } from "../supabase/functions/_shared/shop";
const context = createContext<Shop | null>(null);
export function useShop() {
  return useContext(context)!;
}
export function buildGroups(shop: Shop) {
  return shop.categories.filter((c) => c.scope === "build").map((c) => c.name);
}
const cacheKey = "kc:public-shop-v1";
export function remember(shop: Shop) {
  const inventory = shop.inventory.map(
    ({ id, category, name, icon, rate }) => ({
      id,
      category,
      name,
      icon,
      rate,
    }),
  );
  return set(cacheKey, { ...shop, inventory }).catch(() => {});
}
export function Catalog({ children }: { children: ReactNode }) {
  const [shop, show] = useState<Shop>();
  const [failure, setFailure] = useState(false);
  useEffect(() => {
    let stopped = false,
      loading = false;
    async function refresh() {
      if (loading) return;
      loading = true;
      const local = await get<Shop>(cacheKey).catch(() => undefined);
      if (stopped) return;
      if (local)
        show((old) => (old && old.revision >= local.revision ? old : local));
      try {
        const { data, error } = await db
          .rpc("kc_shop", { known: local?.revision ?? 0 })
          .abortSignal(AbortSignal.timeout(12000));
        if (error) throw error;
        if (!stopped && data) {
          show(data);
          await remember(data);
        }
        if (!stopped) setFailure(false);
      } catch {
        if (!stopped) setFailure(true);
      } finally {
        loading = false;
      }
    }
    void refresh();
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      stopped = true;
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
    };
  }, []);
  if (!shop)
    return (
      <div className="center">
        {failure ? (
          <>
            Catalogue unavailable.{" "}
            <button className="outline" onClick={() => location.reload()}>
              Retry
            </button>
          </>
        ) : (
          "Opening catalogue…"
        )}
      </div>
    );
  return <context.Provider value={shop}>{children}</context.Provider>;
}
