// supertest ships as CJS: the namespace import is only used for its types, the
// default import is the callable factory under ESM interop.
import supertest from "supertest";
import type * as request from "supertest";

const httpRequest: typeof supertest = (supertest as unknown as { default?: typeof supertest }).default ?? supertest;
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as path from "node:path";

export interface TestClient {
  post(path: string): request.Test;
  get(path: string): request.Test;
  patch(path: string): request.Test;
  put(path: string): request.Test;
  delete(path: string): request.Test;
  close(): Promise<void>;
}

// Deployed mode: hit a real URL over HTTP
class RemoteClient implements TestClient {
  constructor(private baseUrl: string) {}
  post(path: string) {
    return httpRequest(this.baseUrl).post(path);
  }
  get(path: string) {
    return httpRequest(this.baseUrl).get(path);
  }
  patch(path: string) {
    return httpRequest(this.baseUrl).patch(path);
  }
  put(path: string) {
    return httpRequest(this.baseUrl).put(path);
  }
  delete(path: string) {
    return httpRequest(this.baseUrl).delete(path);
  }
  async close() {}
}

const repoRoot = path.resolve(fileURLToPath(new URL(".", import.meta.url)), "..", "..");
const docsRoot = path.join(repoRoot, "apps", "docs");

function run(command: string, args: string[], cwd: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, stdio: "inherit", shell: process.platform === "win32" });
    child.on("error", reject);
    child.on("exit", code => (code === 0 ? resolve() : reject(new Error(`${command} ${args.join(" ")} exited with ${code}`))));
  });
}

/**
 * Local mode: build the Astro site (only when the output is missing) and serve
 * the produced static output from an in-process preview server on a random port.
 * The docs app is a static SSR/SSG Astro site, so "mocked dependencies" here
 * means no network/CMS access is needed — all content comes from local MDX.
 */
class LocalClient implements TestClient {
  private server: { port: number; stop(): Promise<void> } | null = null;
  private baseUrl = "";

  async init() {
    const distIndex = path.join(docsRoot, "dist", "index.html");
    if (!existsSync(distIndex)) {
      console.log("[test] No build output found — building the Astro docs app (this can take a minute)...");
      const astroBin = path.join(docsRoot, "node_modules", ".bin", "astro");
      const useLocalBin = existsSync(astroBin);
      await run(useLocalBin ? astroBin : "npx", useLocalBin ? ["build"] : ["astro", "build"], docsRoot);
    }

    // Resolve Astro from the docs app so its own dependency tree is used.
    const requireFromDocs = createRequire(path.join(docsRoot, "package.json"));
    const astro = await import(pathToFileURL(requireFromDocs.resolve("astro")).href);

    this.server = await astro.preview({
      root: docsRoot,
      server: { port: 0, host: "127.0.0.1" },
      logLevel: "error",
    });

    this.baseUrl = `http://127.0.0.1:${this.server!.port}`;
    console.log(`[test] Local preview server listening on ${this.baseUrl}`);
  }

  post(path: string) {
    return httpRequest(this.baseUrl).post(path);
  }
  get(path: string) {
    return httpRequest(this.baseUrl).get(path);
  }
  patch(path: string) {
    return httpRequest(this.baseUrl).patch(path);
  }
  put(path: string) {
    return httpRequest(this.baseUrl).put(path);
  }
  delete(path: string) {
    return httpRequest(this.baseUrl).delete(path);
  }

  async close() {
    if (this.server) {
      await this.server.stop();
      this.server = null;
    }
  }
}

export async function createClient(): Promise<TestClient> {
  const appUrl = process.env.APP_URL;
  if (appUrl) {
    console.log(`[test] Running against deployed app: ${appUrl}`);
    return new RemoteClient(appUrl.replace(/\/$/, ""));
  }
  console.log("[test] Running locally with in-memory mocks");
  const client = new LocalClient();
  await client.init();
  return client;
}
