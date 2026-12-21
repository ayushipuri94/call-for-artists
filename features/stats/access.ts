/**
 * Keeps the stats page private with Cloudflare Access (Zero Trust). Access signs in the visitor
 * (a one-time code to the owner's email) and adds a signed token to each request. This checks
 * that token's signature, audience, issuer and expiry, and that the email is the owner's.
 * Until Access is set up (team domain and audience unset), nobody gets in.
 */

export interface AccessConfig {
  teamDomain: string; // "ayushidrawsablank.cloudflareaccess.com"
  audience: string; // the Access application's AUD tag
  allowedEmails: string[];
}

interface Jwk extends JsonWebKey {
  kid: string;
}

const certCache = new Map<string, { keys: Jwk[]; until: number }>();

async function certs(teamDomain: string, fetcher: typeof fetch): Promise<Jwk[]> {
  const hit = certCache.get(teamDomain);
  if (hit && hit.until > Date.now()) return hit.keys;
  const res = await fetcher(`https://${teamDomain}/cdn-cgi/access/certs`);
  if (!res.ok) throw new Error(`certs ${res.status}`);
  const { keys } = (await res.json()) as { keys: Jwk[] };
  certCache.set(teamDomain, { keys, until: Date.now() + 3600e3 });
  return keys;
}

const b64urlBytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
const b64urlJson = (s: string) => JSON.parse(new TextDecoder().decode(b64urlBytes(s))) as Record<string, unknown>;

/** The signed-in owner's email, or null if the request isn't allowed. */
export async function accessEmail(req: Request, cfg: Partial<AccessConfig>, fetcher: typeof fetch = fetch): Promise<string | null> {
  if (!cfg.teamDomain || !cfg.audience || !cfg.allowedEmails?.length) return null;
  const token = req.headers.get("cf-access-jwt-assertion");
  if (!token) return null;
  const [h, p, sig] = token.split(".");
  if (!h || !p || !sig) return null;
  try {
    const header = b64urlJson(h);
    const payload = b64urlJson(p);
    const key = (await certs(cfg.teamDomain, fetcher)).find((k) => k.kid === header.kid);
    if (!key || header.alg !== "RS256") return null;
    const cryptoKey = await crypto.subtle.importKey("jwk", key, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", cryptoKey, b64urlBytes(sig), new TextEncoder().encode(`${h}.${p}`));
    if (!ok) return null;
    const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if (!aud.includes(cfg.audience)) return null;
    if (payload.iss !== `https://${cfg.teamDomain}`) return null;
    if (typeof payload.exp !== "number" || payload.exp * 1000 < Date.now()) return null;
    const email = String(payload.email ?? "").toLowerCase();
    return cfg.allowedEmails.map((e) => e.toLowerCase()).includes(email) ? email : null;
  } catch {
    return null;
  }
}
