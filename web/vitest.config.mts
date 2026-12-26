import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: { alias: { "@": at("./"), "server-only": at("./tests/empty.ts") } },
  test: { include: ["tests/**/*.test.ts"] },
});
