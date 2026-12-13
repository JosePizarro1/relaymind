import { build } from "esbuild";
import fs from "node:fs";
import postcss from "postcss";
import tailwind from "tailwindcss";
fs.mkdirSync("static/app", { recursive: true });
const { css } = await postcss([tailwind({ content: ["./ui/*.tsx"] })]).process(
  fs.readFileSync("ui/style.css", "utf8"),
  { from: "ui/style.css" },
);
for (const local of [true, false]) {
  const out = await build({
    entryPoints: ["ui/app.tsx"],
    write: false,
    bundle: true,
    minify: true,
    target: "es2020",
    define: { LOCAL: String(local), "process.env.NODE_ENV": '"production"' },
  });
  const js = out.outputFiles[0].text;
  const html =
    '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>RelayMind · Continuity lab</title>' +
    (local
      ? "<style>" + css + "</style>"
      : '<link rel="stylesheet" href="./app.css">') +
    '</head><body><div id="root"></div>' +
    (local
      ? "<script>" + js.replace(/<\/script/gi, "<\\/script") + "</script>"
      : '<script src="./app.js"></script>') +
    "</body></html>";
  if (!local) {
    fs.writeFileSync("static/app/app.js", js);
    fs.writeFileSync("static/app/app.css", css);
  }
  fs.writeFileSync(local ? "DEMO.html" : "static/app/index.html", html);
}
fs.writeFileSync('static/app/orbit.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#5446d9"/><circle cx="16" cy="16" r="10" fill="none" stroke="white" stroke-width="2"/><circle cx="16" cy="16" r="4" fill="white"/><circle cx="24" cy="10" r="4" fill="#6defcb"/></svg>')
await import("./preview.mjs");
