/**
 * Funnel analytics: what the website reports to the Worker, and how it's checked.
 * No cookies and nothing personal: a random id per browser tab (sessionStorage) so a visit's steps
 * can be counted once, plus the page and where the visitor came from.
 *
 * The funnel: view -> form_focus (clicked into the email box) -> submit_click -> signup.
 */
export const TRACKED_KINDS = ["view", "form_focus", "submit_click"] as const;
export type TrackedKind = (typeof TRACKED_KINDS)[number];

export interface TrackedEvent {
  kind: TrackedKind;
  page: string; // "/", "/seattle"
  source: string; // "instagram.com", "google", "direct"
  session: string; // random per tab
}

const SESSION = /^[a-z0-9]{8,32}$/;

/** Clean a source label: lowercased host or utm value, "direct" if none, at most 60 chars. */
export function cleanSource(raw: unknown): string {
  const s = String(raw ?? "").trim().toLowerCase().replace(/^www\./, "").replace(/[^a-z0-9._-]/g, "").slice(0, 60);
  return s || "direct";
}

/** Validate a beacon body. Returns null for anything that isn't one of ours. */
export function parseTracked(body: unknown): TrackedEvent | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const kind = String(b.kind ?? "") as TrackedKind;
  if (!TRACKED_KINDS.includes(kind)) return null;
  const session = String(b.session ?? "");
  if (!SESSION.test(session)) return null;
  const page = String(b.page ?? "/").slice(0, 80);
  if (!/^\/[a-z0-9/_-]*$/i.test(page)) return null;
  return { kind, page, source: cleanSource(b.source), session };
}

/**
 * The browser side, inlined into every page. Works out the source once per tab (utm_source, else the
 * referring site, else "direct"), sends a "view", and reports the first click into the email box and
 * each press of the submit button. Also fills the form's hidden source/session fields so the signup
 * itself is tagged with where the person came from.
 */
export function trackerScript(endpoint: string): string {
  return `<script>(()=>{try{const S=sessionStorage;let id=S.getItem("ac_s");if(!id){id=Math.random().toString(36).slice(2,12)+Date.now().toString(36);S.setItem("ac_s",id)}
let src=S.getItem("ac_src");if(!src){const u=new URLSearchParams(location.search).get("utm_source");let r="";try{const h=new URL(document.referrer).hostname;if(h&&h!==location.hostname)r=h}catch(e){}src=u||r||"direct";S.setItem("ac_src",src)}
const page=location.pathname.replace(/^\\/calls-for-artists/,"").replace(/\\/$/,"")||"/";
const send=k=>{const b=JSON.stringify({kind:k,page,source:src,session:id});navigator.sendBeacon?navigator.sendBeacon(${JSON.stringify(endpoint)},b):fetch(${JSON.stringify(endpoint)},{method:"POST",body:b,keepalive:true})};
send("view");
document.querySelectorAll("form[data-signup]").forEach(f=>{const s=f.querySelector("[name=source]"),i=f.querySelector("[name=session]");if(s)s.value=src;if(i)i.value=id;
let focused=false;f.querySelector("[name=email]")?.addEventListener("focus",()=>{if(!focused){focused=true;send("form_focus")}});
f.querySelector("button[type=submit]")?.addEventListener("click",()=>send("submit_click"))})}catch(e){}})()</script>`;
}
