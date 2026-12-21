/** Tracking params that make the same page look like different URLs. */
const TRACKING = /^(utm_|fbclid$|gclid$|mc_cid$|mc_eid$|ref$|igshid$)/i;

/** Same call, same string: lowercase host, no www, no tracking params, no hash, no trailing slash. */
export function cleanUrl(raw: string): string {
  const u = new URL(raw.trim());
  u.hash = "";
  u.hostname = u.hostname.toLowerCase().replace(/^www\./, "");
  for (const key of [...u.searchParams.keys()]) {
    if (TRACKING.test(key)) u.searchParams.delete(key);
  }
  u.searchParams.sort();
  if (u.pathname.length > 1 && u.pathname.endsWith("/")) u.pathname = u.pathname.slice(0, -1);
  return u.toString();
}

export function hostOf(url: string): string {
  return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
}

/** Loose text key: "The 2027 Public-Art Roster!" -> "the 2027 public art roster" */
export function squash(s: string): string {
  return s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/** SHA-256, first 16 hex chars. WebCrypto works in both Node and Cloudflare Workers. */
export async function shortHash(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .slice(0, 8)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** "0", "", "free", "$0", "none" -> free. Anything with a non-zero number -> paid. */
export function isFreeEntry(fee: string | undefined): boolean {
  if (fee === undefined) return false; // unknown is not free
  const f = fee.trim().toLowerCase();
  if (f === "" ) return false;
  if (/\b(free|none|no fee)\b/.test(f)) return true;
  const nums = f.match(/\d+(\.\d+)?/g);
  return nums !== null && nums.every((n) => Number(n) === 0);
}

/**
 * Sheets sometimes turns typed dates into its own formats. Bring them back to YYYY-MM-DD:
 * "46376" (Sheets serial day), "12/20/2026" (US), "2026-12-20" (already fine).
 * Anything else is returned unchanged so validation can reject it with a clear reason.
 */
export function normalizeDate(raw: string): string {
  const s = raw.trim();
  if (/^\d{5}$/.test(s)) {
    const d = new Date(Date.UTC(1899, 11, 30) + Number(s) * 86_400_000);
    return d.toISOString().slice(0, 10);
  }
  const us = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (us) return `${us[3]}-${us[1]!.padStart(2, "0")}-${us[2]!.padStart(2, "0")}`;
  return s;
}
