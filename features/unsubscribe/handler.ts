import type { SubscriberStore } from "../../shared/types/subscriber";

/**
 * GET  /unsubscribe?token=...  -> confirmation page with a button (link scanners can't unsubscribe people)
 * POST /unsubscribe?token=...  -> unsubscribes. Gmail/Yahoo one-click (RFC 8058) posts here directly.
 */
export async function unsubscribe(token: string, store: SubscriberStore): Promise<boolean> {
  const sub = await store.findByToken(token);
  if (!sub) return false;
  if (sub.status !== "unsubscribed") await store.save({ ...sub, status: "unsubscribed" });
  return true;
}

export function unsubscribeUrl(siteUrl: string, token: string): string {
  return `${siteUrl}/unsubscribe?token=${encodeURIComponent(token)}`;
}
