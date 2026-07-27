import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createClient, TestClient } from "./utils/client";
import { fetchPage, expectHtml, extractAssetPaths } from "./utils/pages";

describe("Home page (SSR/SSG)", () => {
  let client: TestClient;

  beforeAll(async () => {
    client = await createClient();
  }, 600_000);

  afterAll(async () => {
    await client.close();
  });

  it("GET / returns 200 with an HTML document", async () => {
    const res = await client.get("/");
    expectHtml(res);
  });

  it("GET / renders the site title and meta description", async () => {
    const res = await client.get("/");

    expect(res.status).toBe(200);
    expect(res.text).toMatch(/<title>[^<]*Driver\.js[^<]*<\/title>/i);
    expect(res.text).toMatch(/name=["']?description["']?/i);
  });

  it("GET / links to the documentation section", async () => {
    const res = await client.get("/");

    expect(res.status).toBe(200);
    // The landing page always links into /docs/... somewhere (nav + footer).
    expect(res.text).toMatch(/href=["']?\/docs\//i);
  });

  it("GET / references the client bundle so the page is interactive", async () => {
    const res = await client.get("/");

    expect(res.status).toBe(200);
    const scripts = extractAssetPaths(res.text, "js");
    expect(scripts.length).toBeGreaterThan(0);
  });

  it("GET /index.html serves the same landing page", async () => {
    const res = await fetchPage(client, "/index.html");

    expectHtml(res);
    expect(res.text).toMatch(/Driver\.js/i);
  });
});
