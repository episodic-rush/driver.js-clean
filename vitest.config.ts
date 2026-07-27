import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.spec.ts"],
    // Booting/serving one Astro preview server per file is cheap, but the first
    // run may need to build the site — keep generous timeouts.
    testTimeout: 120_000,
    hookTimeout: 600_000,
    teardownTimeout: 60_000,
    // Preview servers bind real ports; run files sequentially to stay tidy.
    fileParallelism: false,
    reporters: "default",
  },
});
