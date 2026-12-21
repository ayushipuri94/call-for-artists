import { describe, expect, it } from "vitest";
import { FakeSheets } from "../../shared/sheets/fake";
import { unsubscribe } from "../unsubscribe/handler";
import { handleSubscribe, subscribe, type SignupDeps } from "./handler";
import { SUBSCRIBER_COLUMNS, SheetSubscriberStore } from "../../shared/storage/sheets/subscribers";

const setup = (human = true) => {
  const sheets = new FakeSheets({ Subscribers: [[...SUBSCRIBER_COLUMNS]] });
  const store = new SheetSubscriberStore(sheets);
  let n = 0;
  const deps: SignupDeps = {
    store,
    verifyHuman: async () => human,
    now: () => "2026-12-21T10:00:00Z",
    newToken: () => `tok${++n}`,
    basePath: "/calls-for-artists",
  };
  return { sheets, store, deps };
};
const input = { email: " Ayu@Example.com ", region: "seattle", consent: true, turnstileToken: "t", ip: "1.2.3.4" };

describe("signup", () => {
  it("saves a new subscriber with consent", async () => {
    const { store, deps } = setup();
    expect(await subscribe(input, deps)).toEqual({ ok: true, status: "subscribed" });
    expect(await store.findByEmail("ayu@example.com")).toMatchObject({
      email: "ayu@example.com",
      region: "seattle",
      status: "active",
      consent: { ip: "1.2.3.4", formTextVersion: "2026-12-v1" },
    });
  });

  it("does not duplicate, and switches region if they sign up again", async () => {
    const { sheets, store, deps } = setup();
    await subscribe(input, deps);
    expect(await subscribe({ ...input, region: "vancouver" }, deps)).toEqual({ ok: true, status: "already-subscribed" });
    expect(await sheets.getValues("Subscribers!A2:H")).toHaveLength(1);
    expect((await store.findByEmail("ayu@example.com"))?.region).toBe("vancouver");
  });

  it("rejects bad input and bots", async () => {
    expect(await subscribe({ ...input, email: "nope" }, setup().deps)).toMatchObject({ error: "invalid-email" });
    expect(await subscribe({ ...input, region: "tokyo" }, setup().deps)).toMatchObject({ error: "invalid-region" });
    expect(await subscribe({ ...input, consent: false }, setup().deps)).toMatchObject({ error: "no-consent" });
    expect(await subscribe(input, setup(false).deps)).toMatchObject({ error: "bot-check-failed" });
  });

  it("unsubscribes by token, and a later signup resubscribes with the same token", async () => {
    const { store, deps } = setup();
    await subscribe(input, deps);
    expect(await unsubscribe("tok1", store)).toBe(true);
    expect(await unsubscribe("wrong", store)).toBe(false);
    expect(await store.listActive("seattle")).toHaveLength(0);
    expect(await subscribe(input, deps)).toEqual({ ok: true, status: "resubscribed" });
    expect((await store.findByEmail("ayu@example.com"))?.unsubscribeToken).toBe("tok1");
  });

  it("plain form posts redirect", async () => {
    const { deps } = setup();
    const form = new URLSearchParams({ email: "a@b.co", region: "seattle", consent: "on", "cf-turnstile-response": "x" });
    const res = await handleSubscribe(
      new Request("https://x/api/subscribe", { method: "POST", body: form, headers: { "content-type": "application/x-www-form-urlencoded" } }),
      deps,
    );
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/calls-for-artists/thanks");
  });
});
