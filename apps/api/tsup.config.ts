import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  target: "node20",
  platform: "node",
  clean: true,
  // Умумий пакет TypeScript манбаси бўлгани учун уни бандлга қўшамиз.
  noExternal: ["@obmen/shared"],
});
