#!/usr/bin/env node
/**
 * Production DB-persistence verification (fail-closed).
 *
 * Proves that a real Postgres connection makes user accounts survive a server
 * restart — the one thing memory persistence cannot do.
 *
 *   node scripts/verify-db-persistence.mjs
 *
 * Behaviour:
 *  - With no SUPABASE_DATABASE_URL / JWT_SECRET it reports BLOCKED and exits 0, so it is
 *    CI-safe: absence of an authorized production connection is a known state,
 *    not a failure. It NEVER fabricates a pass.
 *  - With both set it starts the production server, registers a reader, restarts
 *    the server, asserts the same reader resolves from the database, and deletes
 *    only that exact reader row before writing the report.
 *
 * Secrets are never printed; only "present"/"absent" is recorded.
 */
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const evidenceDir = join(repoRoot, "artifacts", "db-persistence");
const PORT = Number(process.env.VERIFY_PORT ?? 3210);
const BASE = `http://127.0.0.1:${PORT}`;

const databaseUrl = process.env.SUPABASE_DATABASE_URL?.trim() ?? "";
const jwtSecret = process.env.JWT_SECRET?.trim() ?? "";
const caCert = process.env.SUPABASE_CA_CERT?.replaceAll("\\n", "\n").trim() ?? "";

const report = {
  startedAt: new Date().toISOString(),
  databaseUrl: databaseUrl ? "present" : "absent",
  jwtSecret: jwtSecret ? "present" : "absent",
  status: "unknown",
  steps: [],
  runtimeErrors: [],
};

function writeReport() {
  mkdirSync(evidenceDir, { recursive: true });
  report.finishedAt = new Date().toISOString();
  writeFileSync(
    join(evidenceDir, "report.json"),
    `${JSON.stringify(report, null, 2)}\n`,
    "utf8",
  );
}

function step(name, ok, detail) {
  report.steps.push({ name, ok, detail: detail ?? null });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
}

async function waitForHealth(timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return await res.json();
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  return null;
}

function startServer() {
  const child = spawn(process.execPath, ["dist/index.js"], {
    cwd: repoRoot,
    env: {
      ...process.env,
      NODE_ENV: "production",
      SUPABASE_DATABASE_URL: databaseUrl,
      SUPABASE_CA_CERT: caCert,
      JWT_SECRET: jwtSecret,
      PORT: String(PORT),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (b) => process.stdout.write(`  [server] ${b}`));
  child.stderr.on("data", (b) => {
    const text = String(b);
    report.runtimeErrors.push(text.trim());
    process.stderr.write(`  [server:err] ${text}`);
  });
  return child;
}

function stopServer(child) {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null) return resolve();
    child.once("exit", () => resolve());
    child.kill();
    setTimeout(() => {
      if (child.exitCode === null) child.kill("SIGKILL");
      resolve();
    }, 3000);
  });
}

async function main() {
  if (!databaseUrl || !jwtSecret || !caCert) {
    report.status = "blocked";
    report.reason =
      "SUPABASE_DATABASE_URL, JWT_SECRET, and/or SUPABASE_CA_CERT are absent. No authorized " +
      "verified-TLS production connection is available, so durable persistence cannot be " +
      "exercised. Production keeps failing closed (RUNTIME_CONFIG_MISSING).";
    report.steps.push({
      name: "config present",
      ok: null,
      detail: "SUPABASE_DATABASE_URL/JWT_SECRET/SUPABASE_CA_CERT absent - BLOCKED",
    });
    writeReport();
    console.log(`\nDB persistence verify: BLOCKED — ${report.reason}`);
    process.exit(0);
  }

  step("config present", true, "SUPABASE_DATABASE_URL, SUPABASE_CA_CERT, and JWT_SECRET set");

  let server = startServer();
  try {
    const health1 = await waitForHealth(30000);
    if (!health1) throw new Error("server did not become healthy (boot 1)");
    const mode = health1.persistence;
    step("boot 1 health", mode === "postgres", `persistence=${mode}`);
    if (mode !== "postgres") throw new Error(`expected postgres, got ${mode}`);

    const unique = process.env.VERIFY_USERNAME?.trim() || `reader-${Date.now()}`;
    if (!/^[a-zA-Z0-9._-]{3,40}$/.test(unique)) {
      throw new Error("VERIFY_USERNAME must be 3-40 safe ASCII characters.");
    }
    const registered = await fetch(`${BASE}/api/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        username: unique,
        email: `${unique}@example.com`,
        password: "long-enough-pass",
      }),
    });
    const created = await registered.json().catch(() => ({}));
    step("register", registered.status === 201, `status=${registered.status}`);
    if (registered.status !== 201 || !created.token) {
      throw new Error(`register failed: ${registered.status}`);
    }
    const token = created.token;

    await stopServer(server);

    server = startServer();
    const health2 = await waitForHealth(30000);
    if (!health2) throw new Error("server did not become healthy (boot 2)");
    step("boot 2 health", health2.persistence === "postgres", `persistence=${health2.persistence}`);

    const me = await fetch(`${BASE}/api/auth/me`, {
      headers: { authorization: `Bearer ${token}` },
    });
    const meBody = await me.json().catch(() => ({}));
    const persisted = me.status === 200 && Boolean(meBody?.user ?? meBody?.username);
    step("user survives restart", persisted, `status=${me.status}`);

    /**
     * The probe must not leave an account behind. Deleting only the exact
     * unique username created above keeps the target database in the same
     * state the report claims, and the evidence records the row count.
     */
    const ca = caCert;
    const { Client } = await import("pg");
    const cleanup = new Client({
      connectionString: databaseUrl,
      ssl: { ca, rejectUnauthorized: true },
      connectionTimeoutMillis: 15_000,
    });
    await cleanup.connect();
    let removed = 0;
    try {
      const deleted = await cleanup.query(
        "delete from public.users where username = $1 returning id",
        [unique],
      );
      removed = deleted.rowCount ?? 0;
    } finally {
      await cleanup.end().catch(() => undefined);
    }
    step("temporary user removed", removed === 1, `deleted=${removed}`);

    report.status = persisted && removed === 1 ? "pass" : "fail";
    writeReport();
    await stopServer(server);
    console.log(`\nDB persistence verify: ${report.status.toUpperCase()}`);
    process.exit(report.status === "pass" ? 0 : 1);
  } catch (error) {
    report.status = "fail";
    report.reason = error instanceof Error ? error.message : String(error);
    writeReport();
    await stopServer(server);
    console.error(`\nDB persistence verify: FAIL — ${report.reason}`);
    process.exit(1);
  }
}

main();
