import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createClient, TestClient } from "./utils/client";
import { fetchPage, expectHtml } from "./utils/pages";

// Dynamic route: src/pages/docs/[guideId].astro renders one page per MDX guide.
const GUIDE_IDS = ["installation", "basic-usage", "api", "configuration", "hints", "theming"];

describe("Docs pages (dynamic route)", () => {
  let client: TestClient;

  beforeAll(async () => {
    client = await createClient();
  }, 600_000);

  afterAll(async () => {
    await client.close();
  });

  it.each(GUIDE_IDS)("GET /docs/%s returns a rendered guide", async guideId => {
    const res = await fetchPage(client, `/docs/${guideId}`);

    expectHtml(res);
    // Every guide page renders its frontmatter title inside an <h1>.
    expect(res.text).toMatch(/<h1[^>]*>[\s\S]{1,200}<\/h1>/i);
    expect(res.text).toMatch(/<title>[^<]+<\/title>/i);
  });

  it("guide pages render the sidebar navigation with links to other guides", async () => {
    const res = await fetchPage(client, "/docs/installation");

    expect(res.status).toBe(200);
    const links = new Set(res.text.match(/\/docs\/[a-z0-9-]+/gi) ?? []);
    // Sidebar lists many guides, so far more than just the current page.
    expect(links.size).toBeGreaterThan(3);
  });

  it("a guide page renders MDX body content (code samples / prose)", async () => {
    const res = await fetchPage(client, "/docs/installation");

    expect(res.status).toBe(200);
    expect(res.text).toMatch(/<(p|pre|code)[\s>]/i);
    expect(res.text).toMatch(/driver\.js/i);
  });

  it("different guides render different content", async () => {
    const [installation, api] = await Promise.all([
      fetchPage(client, "/docs/installation"),
      fetchPage(client, "/docs/api"),
    ]);

    expect(installation.status).toBe(200);
    expect(api.status).toBe(200);
    expect(installation.text).not.toBe(api.text);
  });

  it("handles an unknown guide id without a server error", async () => {
    const unknown = `does-not-exist-${Date.now()}`;
    const res = await client.get(`/docs/${unknown}`);

    // Static hosts differ: some answer 404/403, others rewrite to a fallback
    // page with 200. Either is fine — a 5xx is not.
    expect(res.status).toBeLessThan(500);
    expect(res.status).not.toBe(0);
  });
});
