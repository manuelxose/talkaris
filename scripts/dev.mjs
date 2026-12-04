#!/usr/bin/env node
// Talkaris local development orchestrator. Single command: `npm run dev`.
// Platform-agnostic: works on Windows and Linux. Uses the configured database,
// runs migrations
// and launches the API, widget, portal and ingest worker with hot reload.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, copyFileSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createConnection } from "node:net";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const root = resolve(scriptDir, "..");
process.chdir(root);

const isWin = process.platform === "win32";
const node = process.execPath;
const tsxCli = resolve(root, "node_modules", "tsx", "dist", "cli.mjs");
const ngCli = resolve(root, "node_modules", "@angular", "cli", "bin", "ng.js");
const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms));

// ---------------------------------------------------------------------------
// Env files: create from examples on first run so a fresh clone works too.
// ---------------------------------------------------------------------------
const APP_ENV_DIRS = ["chat-api", "portal", "ingest-worker", "ops-cli"];
for (const app of APP_ENV_DIRS) {
  const dir = join("apps", app);
  const envFile = join(dir, ".env");
  const example = join(dir, ".env.example");
  if (!existsSync(envFile) && existsSync(example)) {
    copyFileSync(example, envFile);
    console.log(`[dev] created ${envFile} from ${example}`);
  }
}

function readEnvFile(path) {
  const env = {};
  if (!existsSync(path)) return env;
  for (const raw of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    env[line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
  }
  return env;
}

const apiEnv = readEnvFile(join("apps", "chat-api", ".env"));
const portalEnv = readEnvFile(join("apps", "portal", ".env"));
const workerEnv = readEnvFile(join("apps", "ingest-worker", ".env"));

const DEFAULT_DB_URL = "postgres://postgres:postgres@localhost:5434/tecnoria_chat";
// Docker Desktop publishes on IPv4; resolving `localhost` can prefer ::1 and
// miss it, so pin to 127.0.0.1 for the dev flow.
function normalizeDbUrl(url) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname === "localhost") parsed.hostname = "127.0.0.1";
    return parsed.toString();
  } catch {
    return url;
  }
}
const dbUrl = normalizeDbUrl(process.env.DATABASE_URL || apiEnv.DATABASE_URL || DEFAULT_DB_URL);
const apiPort = apiEnv.PORT || "4101";
const widgetPort = "4102";
const portalPort = portalEnv.PORT || "4103";

// ---------------------------------------------------------------------------
// Process helpers
// ---------------------------------------------------------------------------
// Services are spawned as direct Node processes (no cmd/npm wrappers) so that
// Ctrl+C in the terminal reaches every process and they all exit on their own.
// stdin is ignored so a TTY terminal can't block them (e.g. Angular CLI reading
// from an interactive console in some setups).
function spawnProc(command, args, { env = {}, cwd } = {}) {
  return spawn(command, args, {
    stdio: ["ignore", "inherit", "inherit"],
    env: { ...process.env, ...env },
    ...(cwd ? { cwd } : {}),
  });
}

function run(command, args, opts = {}) {
  return new Promise((resolveRun, reject) => {
    const child = spawnProc(command, args, opts);
    child.once("error", reject);
    child.once("close", (code, signal) => {
      if (code === 0) resolveRun();
      else reject(new Error(`\`${command} ${args.join(" ")}\` exited with ${code ?? signal}`));
    });
  });
}

function tryConnect(host, port, timeoutMs) {
  return new Promise((resolveConnect) => {
    const socket = createConnection({ host, port });
    const done = (ok) => {
      socket.destroy();
      resolveConnect(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
  });
}

function dbHosts(hostname) {
  return hostname === "localhost" ? ["127.0.0.1", "::1"] : [hostname];
}

async function waitFor(check, label, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await check()) return;
    await sleep(250);
  }
  throw new Error(`[dev] ${label} not ready within ${timeoutMs}ms`);
}

function dbReachable() {
  return Promise.race(dbHostsList.map((h) => tryConnect(h, dbPort, 1500).then((ok) => ok)));
}

// ---------------------------------------------------------------------------
// Dependencies + database
// ---------------------------------------------------------------------------
if (!existsSync(join("node_modules"))) {
  console.log("[dev] node_modules missing, installing dependencies (one-time)...");
  if (isWin) {
    await run(process.env.ComSpec || "cmd.exe", ["/d", "/s", "/c", "npm ci"]);
  } else {
    await run("npm", ["ci"]);
  }
}

const db = new URL(dbUrl);
const dbHostsList = dbHosts(db.hostname);
const dbPort = Number(db.port || 5432);

if (!(await dbReachable())) {
  console.log(`[dev] postgres not reachable at ${db.hostname}:${dbPort}; starting it with docker compose...`);
  try {
    await run("docker", ["compose", "-f", "infra/docker-compose.yml", "up", "-d", "postgres"]);
  } catch (error) {
    console.error("[dev] could not start postgres with docker compose.");
    console.error("[dev] Start the Docker daemon (Docker Desktop on Windows, dockerd on Linux) or");
    console.error("[dev] point DATABASE_URL in apps/chat-api/.env at a reachable postgres, then retry.");
    console.error(`[dev] ${error.message}`);
    process.exit(1);
  }
  await waitFor(dbReachable, `postgres at ${db.hostname}:${dbPort}`, 90000);
}
console.log(`[dev] postgres ready at ${db.hostname}:${dbPort}`);

console.log("[dev] running migrations...");
await run(node, [tsxCli, "src/migrate.ts"], { cwd: join(root, "apps", "chat-api"), env: { DATABASE_URL: dbUrl } });

// ---------------------------------------------------------------------------
// Services
// ---------------------------------------------------------------------------
const children = [];
let shuttingDown = false;

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n[dev] ${signal}: stopping services...`);
  for (const child of children) {
    if (child.exitCode !== null) continue;
    try {
      if (isWin) {
        spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
      } else {
        child.kill("SIGTERM");
      }
    } catch {
      // best effort
    }
  }
}
process.on("SIGINT", () => { shutdown("SIGINT"); process.exitCode = 130; });
process.on("SIGTERM", () => { shutdown("SIGTERM"); process.exitCode = 143; });

function start(name, command, args, opts = {}) {
  console.log(`[dev] starting ${name}...`);
  const child = spawnProc(command, args, opts);
  children.push(child);
  child.once("exit", (code, signal) => {
    if (!shuttingDown) {
      console.error(`[dev] ${name} exited (${code ?? signal}); other services keep running.`);
    }
  });
  return child;
}

async function waitForHttp(url, label, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (children.some((child) => child.exitCode !== null)) {
      throw new Error(`[dev] a service exited before ${label} was ready`);
    }
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1500) });
      if (res.ok) {
        console.log(`[dev] ${label} ready at ${url}`);
        return;
      }
    } catch {
      // not ready yet
    }
    await sleep(250);
  }
  throw new Error(`[dev] ${label} not ready within ${timeoutMs}ms at ${url}`);
}

try {
start("chat-api", node, [tsxCli, "watch", "src/main.ts"], { cwd: join(root, "apps", "chat-api"), env: { ...apiEnv, DATABASE_URL: dbUrl } });
start("widget", node, [join(root, "apps", "widget", "server.mjs")], { env: { PORT: widgetPort, HOST: "0.0.0.0" } });
start("portal", node, [ngCli, "serve", "--port", portalPort], { cwd: join(root, "apps", "portal"), env: { ...portalEnv, NG_CLI_ANALYTICS: "false" } });
start("ingest-worker", node, [tsxCli, "watch", "src/main.ts", "--watch"], { cwd: join(root, "apps", "ingest-worker"), env: { ...workerEnv, DATABASE_URL: dbUrl } });

await waitForHttp(`http://localhost:${apiPort}/health`, "chat-api", 90000);
await waitForHttp(`http://localhost:${widgetPort}/frame.html`, "widget", 30000);
await waitForHttp(`http://localhost:${portalPort}/health`, "portal", 240000);

console.log("");
console.log("[dev] Talkaris is up:");
console.log(`  portal   http://localhost:${portalPort}`);
console.log(`  api      http://localhost:${apiPort}/health`);
console.log(`  widget   http://localhost:${widgetPort}/embed.js`);
console.log("[dev] Press Ctrl+C to stop all services.");
} catch (error) {
  shutdown("startup failure");
  throw error;
}
