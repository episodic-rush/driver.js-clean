import { expect } from "vitest";
import type { TestClient } from "./client";
import type * as request from "supertest";

/**
 * The docs site is built with Astro's `build.format: "file"`, which emits
 * `/docs/installation.html`. Some static hosts (S3 + CloudFront, ALB origins,
 * nginx) rewrite extensionless URLs, others do not — so try the pretty URL
 * first and fall back to the explicit `.html` file.
 */
export async function fetchPage(client: TestClient, path: string): Promise<request.Response> {
  const first = await client.get(path);
  if (first.status === 200 || path === "/" || path.endsWith(".html")) {
    return first;
  }

  const fallback = await client.get(`${path}.html`);
  return fallback.status === 200 ? fallback : first;
}

export function expectHtml(res: request.Response) {
  expect(res.status).toBe(200);
  expect(res.headers["content-type"]).toMatch(/text\/html/i);
  expect(typeof res.text).toBe("string");
  expect(res.text.length).toBeGreaterThan(500);
  expect(res.text).toMatch(/<html[\s>]/i);
  expect(res.text).toMatch(/<\/html>/i);
}

/** Pull the asset URLs (`/_astro/...`, `/*.svg`, ...) referenced by a page. */
export function extractAssetPaths(html: string, extension: "css" | "js"): string[] {
  const pattern = new RegExp(`/_astro/[A-Za-z0-9._-]+\\.${extension}`, "g");
  return Array.from(new Set(html.match(pattern) ?? []));
}
