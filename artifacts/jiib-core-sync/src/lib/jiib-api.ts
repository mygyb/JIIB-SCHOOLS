import { retryFetch } from "./retry-fetch";
import { supabase } from "@/lib/supabase";
import { forceSignOut } from "@/lib/device";

export const HQ_PROOF_KEY = "jiib.hq-proof";

export async function jiibApi<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const { data } = await supabase?.auth.getSession() ?? { data: { session: null } };
  const headers = new Headers(init.headers);
  if (data.session?.access_token) {
    headers.set("Authorization", `Bearer ${data.session.access_token}`);
  }
  try {
    const proof = sessionStorage.getItem(HQ_PROOF_KEY);
    if (proof) headers.set("x-hq-proof", proof);
  } catch { /* storage unavailable */ }
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const response = await retryFetch(path, { ...init, headers });
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = await response.json() as { error?: string; message?: string; code?: string };
      if (body.code === "account_blocked") void forceSignOut("blocked");
      if (body.code === "school_suspended") void forceSignOut("suspended");
      message = body.error || body.message || message;
      if (response.status === 402 && body.code === "read_only") window.dispatchEvent(new CustomEvent("jiib:subscribe-required", { detail: { message } }));
    } catch {
      // Keep the HTTP error if the server did not return JSON.
    }
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return await response.json() as T;
}
