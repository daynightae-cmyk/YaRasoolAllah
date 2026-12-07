import { existsSync, readFileSync } from "node:fs";

/**
 * Load a local, untracked `.env` into `process.env` **without overriding**
 * values the host already provided.
 *
 * The project keeps secrets (e.g. `NVIDIA_API_KEY`) out of tracked files and
 * injects them at runtime. This helper lets a developer's `npm run dev` pick up
 * their local `.env` while leaving CI/production untouched (the file is absent
 * there) and never clobbering explicitly-set environment variables.
 */
export function loadLocalEnv(file = ".env"): void {
  if (!existsSync(file)) return;

  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    return;
  }

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;

    const key = line.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    // Host-provided values win over the local file.
    if (process.env[key] !== undefined) continue;

    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

loadLocalEnv();