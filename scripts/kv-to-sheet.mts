/**
 * Move signups the front door saved in KV into the Sheet's Subscribers tab, then delete them from KV.
 * Runs in CI once the full Worker is live (it reads subscribers from the Sheet).
 * Needs CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, GOOGLE_SERVICE_ACCOUNT.
 */
import { GoogleSheetsClient } from "../shared/sheets/client";
import { SheetSubscriberStore } from "../shared/storage/sheets/subscribers";
import { isRegion } from "../shared/config/regions";

const SHEET_ID = "1l8eQrPz8uFbjohj4YFgYOtNmFtaiBwJCirjyiBfPDYc";
const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token, GOOGLE_SERVICE_ACCOUNT: key } = process.env;
const api = (path: string, init: RequestInit = {}) =>
  fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/storage/kv/namespaces${path}`, {
    ...init,
    headers: { authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
  });

const list = (await (await api("?per_page=100")).json()) as { result: { id: string; title: string }[] };
const ns = list.result.find((n) => n.title === "art-calls-subscribers" || n.title.endsWith("-art-calls-subscribers"))?.id;
if (!ns) {
  console.log("No signups KV yet; nothing to move.");
  process.exit(0);
}
const store = new SheetSubscriberStore(new GoogleSheetsClient(SHEET_ID, JSON.parse(key!)));
const keys = ((await (await api(`/${ns}/keys?limit=1000`)).json()) as { result: { name: string }[] }).result.map((k) => k.name);
let moved = 0;
for (const email of keys) {
  const s = (await (await api(`/${ns}/values/${encodeURIComponent(email)}`)).json()) as Record<string, string>;
  if (!isRegion(s.region)) continue;
  const existing = await store.findByEmail(email);
  await store.save({
    email,
    region: s.region,
    status: "active",
    consent: { at: s.consent_at, ip: s.consent_ip ?? "", formTextVersion: s.form_text_version },
    unsubscribeToken: existing?.unsubscribeToken || s.unsubscribe_token,
    createdAt: existing?.createdAt || s.created_at,
  });
  await api(`/${ns}/values/${encodeURIComponent(email)}`, { method: "DELETE" });
  moved++;
}
console.log(`Moved ${moved} signup(s) from KV to the Sheet.`);
