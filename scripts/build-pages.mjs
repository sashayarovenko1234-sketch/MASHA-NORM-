import { build } from "vite";
import { readFile, writeFile, cp, rm } from "node:fs/promises";

// GitHub Pages serves main at its root. Keep the sources and public library in place.
await build({ mode: "pages" });
const html = await readFile("pages-build/index.html", "utf8");
const index = html.replaceAll("./assets/", "./site-assets/")
  .replaceAll("./favicon.svg", "./public/favicon.svg")
  .replaceAll("./fonts/fonts.css", "./public/fonts/fonts.css");
await rm("site-assets", { recursive: true, force: true });
await cp("pages-build/assets", "site-assets", { recursive: true });
await writeFile("index.html", index);
