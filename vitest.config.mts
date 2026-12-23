import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // tsconfig keeps jsx "preserve" for Next; tests that import .tsx need it compiled.
  oxc: { jsx: { runtime: "automatic" } },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src/", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    // Imports "next/server" without an extension, which only a bundler resolves.
    server: { deps: { inline: ["next-auth"] } },
    include: ["**/*.test.ts"],
    // .claude/worktrees holds other checkouts with their own node_modules.
    exclude: ["node_modules", ".next", ".claude", ".open-next", ".wrangler"],
  },
});
