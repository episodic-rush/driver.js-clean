import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createClient, TestClient } from "./utils/client";
import { fetchPage, extractAssetPaths } from "./utils/pages";

describe("Static assets & SEO files", () => {
  let client: TestClient;

  beforeAll(async () => {
    client = await createClient();
  }, 600_000);

  afterAll(async () => {
    await client.close();
  });

  it("serves every stylesheet referenced by the home page", async () => {
    const page = await client.get("/");
    expect(page.status).toBe(200);

    const stylesheets = extractAssetPaths(page.text, "css");
    expect(stylesheets.length).toBeGreaterThan(0);

    for (const href of stylesheets) {
      const res = await client.get(href);
      expect(res.status).toBe(200);
      expect(res.headers["content-type"]).toMatch(/css/i);
    }
  });

  it("serves every script bundle referenced by the home page", async () => {
    const page = await client.get("/");
    expect(page.status).toBe(200);

    const scripts = extractAssetPaths(page.text, "js");
    expect(scripts.length).toBeGreaterThan(0);

    for (const src of scripts) {
      const res = await client.get(src);
      expect(res.status).toBe(200);
      expect(res.headers["content-type"]).toMatch(/javascript|ecmascript/i);
    }
  });

  it("serves public assets such as the favicon", async () => {
    const res = await client.get("/favicon.ico");

    expect(res.status).toBe(200);
    expect(Number(res.headers["content-length"] ?? 1)).toBeGreaterThan(0);
  });

  it("serves robots.txt", async () => {
    const res = await fetchPage(client, "/robots.txt");

    expect(res.status).toBe(200);
    expect(res.text).toMatch(/user-agent/i);
  });

  it("serves the generated sitemap index", async () => {
    const res = await client.get("/sitemap-index.xml");

    expect(res.status).toBe(200);
    expect(res.text).toMatch(/<\?xml/i);
    expect(res.text).toMatch(/sitemap/i);
  });

  it("does not 5xx on a missing hashed asset", async () => {
    const res = await client.get(`/_astro/missing-${Date.now()}.js`);

    // Hosts answer 404 or 403 for absent keys; some rewrite to index.html (200).
    expect(res.status).toBeLessThan(500);
  });
});
