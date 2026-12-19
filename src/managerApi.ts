import { db } from "./store";
import type { Shop } from "../supabase/functions/_shared/shop";
export type Access = { shop: Shop; session: string; expires: string };
export async function request<T>(
  action: string,
  session: string,
  body: object = {},
): Promise<T> {
  const { data, error } = await db.functions.invoke("kc-manager", {
    body: { action, session, ...body },
  });
  if (error) {
    let message = "Could not reach the manager. Check your connection.";
    if (error.context instanceof Response)
      message =
        (await error.context.json().catch(() => null))?.message ?? message;
    throw Error(message);
  }
  return data as T;
}
