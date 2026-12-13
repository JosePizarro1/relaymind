import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
const run = (...args) => {
  const result = spawnSync(
    process.execPath,
    [process.env.npm_execpath, ...args],
    { stdio: "inherit" },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
};
const forge = (...args) =>
  run("exec", "--yes", "--package=@forge/cli@16.1.0", "--", "forge", ...args);
const unregistered = () =>
  readFileSync("manifest.yml", "utf8").includes(
    "00000000-0000-4000-8000-000000000000",
  );
if (!process.stdin.isTTY)
  throw Error(
    "Usa una terminal interactiva para revisar la cuenta y los permisos.",
  );
run("run", "verify");
const rl = createInterface({ input: process.stdin, output: process.stdout });
let site;
try {
  site = (
    await rl.question(
      "Sitio Jira Cloud (empresa.atlassian.net) o Enter para un sitio de desarrollo de Atlassian: ",
    )
  )
    .trim()
    .toLowerCase()
    .replace(/^https:\/\//, "")
    .replace(/\/$/, "");
  if (site && !/^[a-z0-9][a-z0-9-]*\.atlassian\.net$/.test(site))
    throw Error("Indica solo el dominio de Jira Cloud.");
} finally {
  rl.close();
}
if (!process.env.FORGE_API_TOKEN && !process.argv.includes("--connected"))
  forge("login");
forge("whoami");
if (unregistered()) {
  console.log("Selecciona el Developer Space RelayMind en Forge.");
  forge("register", "RelayMind");
  if (unregistered())
    throw Error("No se encontró el ID registrado. Se detuvo el despliegue.");
}
forge("lint");
forge("deploy", "-e", "development");
forge(
  "install",
  "-e",
  "development",
  ...(site ? ["--site", site] : ["--demo-site"]),
  "-p",
  "Jira",
  ...(process.argv.includes("--upgrade") ? ["--upgrade"] : []),
);
forge("install", "list");
