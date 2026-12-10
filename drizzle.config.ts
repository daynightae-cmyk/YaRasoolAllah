import { X509Certificate } from "node:crypto";
import { defineConfig } from "drizzle-kit";

const rawUrl = process.env.SUPABASE_DATABASE_URL?.trim();
const rawCa = process.env.SUPABASE_CA_CERT?.trim();

if (!rawUrl || !rawCa) {
  throw new Error("SUPABASE_DATABASE_URL and SUPABASE_CA_CERT are required for Drizzle Kit.");
}

const databaseUrl = new URL(rawUrl);
if (!["postgres:", "postgresql:"].includes(databaseUrl.protocol)) {
  throw new Error("SUPABASE_DATABASE_URL must use the PostgreSQL protocol.");
}

const ca = rawCa.replaceAll("\\n", "\n");
if (!new X509Certificate(ca).ca) {
  throw new Error("SUPABASE_CA_CERT must contain a valid CA certificate.");
}

const port = databaseUrl.port ? Number(databaseUrl.port) : 5432;

export default defineConfig({
  out: "./migrations",
  schema: "./shared/schema.ts",
  dialect: "postgresql",
  dbCredentials: {
    host: databaseUrl.hostname,
    port,
    user: decodeURIComponent(databaseUrl.username),
    password: decodeURIComponent(databaseUrl.password),
    database: databaseUrl.pathname.slice(1),
    ssl: { ca, rejectUnauthorized: true },
  },
});
