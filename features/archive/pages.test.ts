import { describe, expect, it } from "vitest";
import { PLACES, placeInfo, REGION_KEYS } from "../../shared/config/regions";
import type { Opportunity } from "../../shared/types/opportunity";
import { renderIssueEmail } from "../newsletter/template";
import { callCard, landingPage, messagePage, placePage, sitemap, unsubscribeConfirmPage } from "./pages";

const cfg = { siteUrl: "https://x.test/calls", basePath: "/calls", turnstileSiteKey: "k" };
const call = (over: Partial<Opportunity> = {}): Opportunity => ({
  id: "abc", altKey: "k", title: "Spring <Show>", organization: "Gallery", url: "https://g.test/c", deadline: "2027-02-12",
  region: "seattle", city: "Bellevue", summary: "A juried show.", mediums: "painting; drawing", entry_fee: "0", isFree: true, compensation: "$500 prize",
  status: "open", firstSeen: "", lastSeen: "", sentIn: [], ...over,
});

const doodles = (html: string) => html.match(/<div class="doodles"[\s\S]*?<\/div>/)?.[0];
const tabs = (html: string) => html.match(/<nav class="tabs"[\s\S]*?<\/nav>/)?.[0];

describe("accepts label", () => {
  it("tidies Muse's mediums text", async () => {
    const { acceptsLabel } = await import("../curate/view");
    expect(acceptsLabel("all media")).toBe("All mediums");
    expect(acceptsLabel("All fine-art mediums")).toBe("All mediums");
    expect(acceptsLabel("painting; mural")).toBe("Painting, mural");
    expect(acceptsLabel("")).toBe("");
  });
});

describe("one template for every page", () => {
  const pages: Record<string, string> = {
    home: landingPage(cfg),
    ...Object.fromEntries(PLACES.map((p) => [p, placePage(cfg, p, [call(), call({ id: "r", region: "remote", title: "Online Prize" })], "2027-01-01")])),
    message: messagePage(cfg, "Thanks", "<p>hi</p>"),
    unsubscribe: unsubscribeConfirmPage(cfg, "t"),
  };

  it("every page has the identical doodle wallpaper and a tab for every city plus Remote", () => {
    const wallpapers = new Set(Object.values(pages).map(doodles));
    expect(wallpapers.size).toBe(1);
    for (const html of Object.values(pages)) {
      for (const p of PLACES) expect(tabs(html)).toContain(`>${placeInfo(p).label}</a>`);
    }
  });

  it("each call shows on exactly one page: city pages are local only, remote has its own", () => {
    expect(pages.seattle).toContain("Spring &lt;Show&gt;");
    expect(pages.seattle).not.toContain("Online Prize");
    expect(pages.remote).toContain("Online Prize");
    expect(pages.remote).not.toContain("Spring &lt;Show&gt;");
  });

  it("marks the current tab only", () => {
    expect(tabs(pages.home!)).toMatch(/aria-current="page">Home/);
    for (const p of PLACES) expect(tabs(pages[p]!)).toMatch(new RegExp(`aria-current="page">${placeInfo(p).label}`));
  });

  it("signup offers one button per city and the sitemap lists every city", () => {
    for (const r of REGION_KEYS) expect(pages.home!).toContain(`value="${r}"`);
    for (const p of PLACES) expect(sitemap(cfg, "2027-01-01")).toContain(`/calls/${p}<`);
  });

  it("website card and email describe a call with the same words, escaped", () => {
    const web = callCard(call(), 0);
    const email = renderIssueEmail({ issueId: "i", region: "seattle", picks: [call()], siteUrl: cfg.siteUrl, unsubscribeUrl: "u", mailingAddress: "PO" });
    for (const text of ["Deadline Fri, Feb 12", "Free to enter", "Painting, drawing", "Gallery · Bellevue", "Spring &lt;Show&gt;", "$500 prize"]) {
      expect(web).toContain(text);
      expect(email.html).toContain(text);
    }
    expect(web).not.toContain("<Show>");
  });
});

describe("GEO", async () => {
  const { placePageData, placeMarkdown, llmsTxt } = await import("./geo");
  const geoCfg = { siteUrl: "https://x.test/calls", basePath: "/calls", turnstileSiteKey: "" };
  const call = {
    id: "a1", altKey: "k", title: "Mural <Wall>", organization: "4Culture", url: "https://4culture.org/call", deadline: "2027-01-15",
    region: "seattle", city: "Bellevue", summary: "Paint a wall.", mediums: "painting; mural", isFree: true, status: "open",
    firstSeen: "2026-12-01", lastSeen: "2026-12-21", sentIn: [],
  } as any;

  it("describes every open call as structured data", () => {
    const d: any = placePageData(geoCfg, "seattle", [call], "2026-12-21");
    const item = d["@graph"][0].mainEntity.itemListElement[0].item;
    expect(item).toMatchObject({ name: "Mural <Wall>", expires: "2027-01-15", genre: "Painting, mural", isAccessibleForFree: true });
    expect(d["@graph"][0].dateModified).toBe("2026-12-21");
  });

  it("writes a markdown list and an llms.txt index", () => {
    const md = placeMarkdown(geoCfg, "seattle", [call], "2026-12-21");
    expect(md).toContain("## Mural <Wall>");
    expect(md).toContain("- Accepts: Painting, mural");
    expect(md).toContain("Last updated 2026-12-21");
    expect(llmsTxt(geoCfg, [call], "2026-12-21")).toContain("(https://x.test/calls/seattle.md): 1 open now");
  });
});

describe("GEO summary and FAQ", async () => {
  const { placeSummary, websiteData } = await import("./geo");
  const o = (isFree: boolean, deadline: string) => ({ isFree, deadline }) as any;
  it("sums up a list in one quotable sentence", () => {
    expect(placeSummary("seattle", [o(true, "2026-12-31"), o(false, "2027-01-08")], "2026-12-21")).toMatch(
      /^As of Mon, Dec 21, there are 2 open calls in Seattle.*; 1 is free to enter\. Next deadline: Thu, Dec 31\.$/,
    );
    expect(placeSummary("remote", [], "2026-12-21")).toBe("As of Mon, Dec 21, there are no open calls you can apply to from anywhere. Check back Monday.");
  });
  it("shows the FAQ on home and describes it for AI", () => {
    const home = landingPage({ siteUrl: "https://x.test", basePath: "", turnstileSiteKey: "" });
    expect(home).toContain("<summary>What is a call for artists?</summary>");
    expect(JSON.stringify(websiteData({ siteUrl: "https://x.test", basePath: "", turnstileSiteKey: "" }))).toContain('"FAQPage"');
  });
});

describe("browse-by pages", async () => {
  const { categoryPage, sitemap: sm } = await import("./pages");
  const { inCategory, categoryBySlug } = await import("../../shared/config/categories");
  const cfg = { siteUrl: "https://x.test/calls", basePath: "/calls", turnstileSiteKey: "" };
  const mk = (id: string, extra: Record<string, unknown>) =>
    ({ id, altKey: id, title: `Call ${id}`, organization: "Org", url: `https://o.test/${id}`, deadline: "2027-02-01", region: "seattle",
       summary: "s", isFree: false, status: "open", firstSeen: "", lastSeen: "", sentIn: [], ...extra }) as any;

  it("matches calls by type, and by medium including all-media calls", () => {
    expect(inCategory(categoryBySlug("grants")!, { type: "grant" })).toBe(true);
    expect(inCategory(categoryBySlug("photography")!, { mediums: "painting; photography" })).toBe(true);
    expect(inCategory(categoryBySlug("photography")!, { mediums: "all media" })).toBe(true);
    expect(inCategory(categoryBySlug("photography")!, { mediums: "painting" })).toBe(false);
  });

  it("only exists with at least 3 open calls, and is listed in the sitemap then", () => {
    const two = [mk("a", { type: "grant" }), mk("b", { type: "grant" })];
    expect(categoryPage(cfg, "seattle", "grants", two, "2026-12-21")).toBeNull();
    expect(sm(cfg, "2026-12-21", two)).not.toContain("/seattle/grants");
    const three = [...two, mk("c", { type: "grant" })];
    const page = categoryPage(cfg, "seattle", "grants", three, "2026-12-21")!;
    expect(page).toContain("<title>Art grants in Seattle: 3 open now (Dec 2026)</title>");
    expect(page).toContain('"@type":"BreadcrumbList"');
    expect(sm(cfg, "2026-12-21", three)).toContain("https://x.test/calls/seattle/grants");
    expect(categoryPage(cfg, "seattle", "nonsense", three, "2026-12-21")).toBeNull();
  });
});

import { TOGGLES, toggleClasses, toggleCss } from "../../shared/config/toggles";

describe("toggles", () => {
  it("tags matching cards and hides the rest when ticked", () => {
    const free = { isFree: true } as Parameters<typeof toggleClasses>[0];
    const paid = { isFree: false } as Parameters<typeof toggleClasses>[0];
    expect(toggleClasses(free)).toBe(" t-free");
    expect(toggleClasses(paid)).toBe("");
    for (const t of TOGGLES) {
      expect(t.id).toMatch(/^[a-z-]+$/);
      expect(toggleCss()).toContain(`#only-${t.id}:checked) .card:not(.t-${t.id})`);
    }
  });
});
