import { defineConfig } from "vite";

export default defineConfig(({ mode }) => ({
  root: "src",
  publicDir: "../public",
  base: "./",
  build: {
    outDir: mode === "pages" ? "../pages-build" : "../dist",
    emptyOutDir: true,
    copyPublicDir: mode !== "pages",
  },
}));
