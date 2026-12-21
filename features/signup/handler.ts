import { cleanSource } from "../analytics/events";
import { isRegion } from "../../shared/config/regions";
import type { Subscriber, SubscriberRegion, SubscriberStore } from "../../shared/types/subscriber";

/** Bump this whenever the consent sentence on the form changes. */
export const CONSENT_TEXT_VERSION = "2026-12-v1";
export const CONSENT_TEXT =
  "Yes, email me a weekly list of open calls for artists in my city. I can unsubscribe any time with one click.";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface SignupDeps {
  store: SubscriberStore;
  /** Checks the Turnstile bot-check token with Cloudflare. */
  verifyHuman: (token: string, ip: string) => Promise<boolean>;
  now: () => string;
  newToken: () => string;
  /** Where to send people after a plain (no-JS) form post, e.g. "/calls-for-artists". */
  basePath: string;
}

export type SignupOutcome =
  | { ok: true; status: "subscribed" | "already-subscribed" | "resubscribed" }
  | { ok: false; error: "invalid-email" | "invalid-region" | "no-consent" | "bot-check-failed" };

export async function subscribe(
  input: { email: string; region: string; consent: boolean; turnstileToken: string; ip: string; source?: string },
  deps: SignupDeps,
): Promise<SignupOutcome> {
  const email = input.email.trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 254) return { ok: false, error: "invalid-email" };
  if (!isRegion(input.region)) return { ok: false, error: "invalid-region" };
  if (!input.consent) return { ok: false, error: "no-consent" };
  if (!(await deps.verifyHuman(input.turnstileToken, input.ip))) return { ok: false, error: "bot-check-failed" };

  const existing = await deps.store.findByEmail(email);
  if (existing?.status === "active") {
    // Same answer either way, so the form can't be used to check who's subscribed.
    if (existing.region !== input.region) await deps.store.save({ ...existing, region: input.region as SubscriberRegion });
    return { ok: true, status: "already-subscribed" };
  }

  const now = deps.now();
  const sub: Subscriber = {
    email,
    region: input.region as SubscriberRegion,
    status: "active",
    consent: { at: now, ip: input.ip, formTextVersion: CONSENT_TEXT_VERSION },
    unsubscribeToken: existing?.unsubscribeToken || deps.newToken(),
    createdAt: existing?.createdAt || now,
    ...(existing?.source || input.source ? { source: existing?.source || input.source! } : {}),
  };
  await deps.store.save(sub);
  return { ok: true, status: existing ? "resubscribed" : "subscribed" };
}

/** HTTP wrapper: accepts a normal form post (redirects) or JSON (returns JSON). */
export async function handleSubscribe(req: Request, deps: SignupDeps): Promise<Response> {
  const isJson = (req.headers.get("content-type") ?? "").includes("application/json");
  const body: Record<string, unknown> = isJson
    ? ((await req.json().catch(() => ({}))) as Record<string, unknown>)
    : Object.fromEntries(await req.formData().catch(() => new FormData()));
  // Honeypot: a hidden field people never see. Bots fill it; answer as if it worked and save nothing.
  if (String(body.website ?? "")) return isJson ? Response.json({ ok: true, status: "subscribed" }) : new Response(null, { status: 303, headers: { location: `${deps.basePath}/thanks` } });
  const outcome = await subscribe(
    {
      email: String(body.email ?? ""),
      region: String(body.region ?? ""),
      consent: body.consent === true || body.consent === "yes" || body.consent === "on",
      turnstileToken: String(body["cf-turnstile-response"] ?? ""),
      ip: req.headers.get("cf-connecting-ip") ?? "",
      source: cleanSource(body.source),
    },
    deps,
  );
  if (isJson) return Response.json(outcome, { status: outcome.ok ? 200 : 400 });
  const to = outcome.ok ? `${deps.basePath}/thanks` : `${deps.basePath}/?error=${outcome.error}`;
  return new Response(null, { status: 303, headers: { location: to } });
}

/** Cloudflare Turnstile server-side check. */
export function turnstileVerifier(secret: string) {
  return async (token: string, ip: string): Promise<boolean> => {
    if (!token) return false;
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret, response: token, remoteip: ip }),
    });
    return ((await res.json()) as { success?: boolean }).success === true;
  };
}
