import fs from "node:fs";
import { build } from "esbuild";
import { resolve } from "node:path";
const bundle = await build({
  entryPoints: ["ui/app.tsx"],
  bundle: true,
  write: false,
  minify: true,
  alias: { "@forge/bridge": resolve("scripts/preview-bridge.ts") },
  define: { LOCAL: "false", "process.env.NODE_ENV": '"production"' },
});
const css = fs.readFileSync("static/app/app.css", "utf8");
const html =
  '<meta charset="utf-8"><style>' +
  css +
  '</style><div id="root"></div><script>' +
  bundle.outputFiles[0].text.replace(/<\/script/gi, "<\\/script") +
  "</script>";
const frame = Buffer.from(html).toString("base64");
const shell = fs.readFileSync("scripts/shell.html", "utf8");
fs.writeFileSync("JIRA-PREVIEW.html", shell.replace("__CONTENT__", frame));
