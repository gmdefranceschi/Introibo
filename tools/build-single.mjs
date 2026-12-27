// Packs the whole app, fonts and texts included, into dist/introibo.html, one file that opens without a server.
// Needs esbuild once:  npm install --no-save esbuild && node tools/build-single.mjs
import { build } from "esbuild";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("..", import.meta.url));
const pack = async (entry, opt = {}) => (await build({ entryPoints: [root + entry], bundle: true, write: false, charset: "utf8", target: "safari17", ...opt })).outputFiles[0].text;
const js = await pack("src/app.js", { format: "iife" }), css = await pack("css/app.css", { loader: { ".woff2": "dataurl" } });
const data = Object.fromEntries(readdirSync(root + "data").map((f) => [f.replace(".json", ""), JSON.parse(readFileSync(`${root}data/${f}`, "utf8"))]));
const safe = (s) => s.replace(/<\/(script)/gi, "<\\/$1");
let html = readFileSync(root + "index.html", "utf8").replace(/<link rel="(manifest|apple-touch-icon|icon)".*\n/g, "");
html = html.replace(/<link rel="stylesheet".*>/, () => `<style>${css}</style>`)
  .replace(/<script type="module".*<\/script>/, () => `<script>window.__INTROIBO_DATA__=${safe(JSON.stringify(data))};</script>\n<script>${safe(js)}</script>`);
mkdirSync(root + "dist", { recursive: true });
writeFileSync(root + "dist/introibo.html", html);
console.log("dist/introibo.html", Math.round(html.length / 1024), "KB");
