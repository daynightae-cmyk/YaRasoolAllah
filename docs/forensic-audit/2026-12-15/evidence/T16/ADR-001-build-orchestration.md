# ADR-001: Unified Build Orchestration

## Status
Proposed

## Context
The repository has multiple independent build scripts that must run in a specific order:
- `build-hadith-corpus.mjs` — generates hadith JSON in `client/public/data/hadith/`
- `build-seerah-scenes.mjs` — generates 3D scene plates for Seerah
- `build-world-plates.mjs` — generates cinematic world plates
- `build-hero-threshold.mjs` — generates hero thresholds
- `vite build` — builds client React app (copies `client/public/` → `dist/public/`)
- `esbuild` — bundles server to `dist/index.js`

Currently, developers must manually run these in order, or CI runs only `npm run build` (which only runs vite + esbuild). Data build scripts are run separately and manually.

## Decision
Create `scripts/build-all.mjs` as a single orchestration entry point that:
1. Runs data build scripts in dependency order
2. Runs `vite build` (client)
3. Runs `esbuild` (server)
4. Validates outputs

```javascript
// scripts/build-all.mjs
const { spawnSync } = require('node:child_process');

const steps = [
  { name: 'Hadith Corpus', cmd: 'node', args: ['scripts/build-hadith-corpus.mjs'] },
  { name: 'Seerah Scenes', cmd: 'node', args: ['scripts/build-seerah-scenes.mjs'] },
  { name: 'World Plates', cmd: 'node', args: ['scripts/build-world-plates.mjs'] },
  { name: 'Hero Thresholds', cmd: 'node', args: ['scripts/build-hero-threshold.mjs'] },
  { name: 'Client Build (Vite)', cmd: 'npm', args: ['run', 'build:client'] },  // new script: vite build only
  { name: 'Server Build (esbuild)', cmd: 'npm', args: ['run', 'build:server'] }, // new script: esbuild only
];

for (const step of steps) {
  console.log(`[build-all] ${step.name}...`);
  const result = spawnSync(step.cmd, step.args, { stdio: 'inherit', shell: true });
  if (result.status !== 0) {
    console.error(`[build-all] FAILED: ${step.name}`);
    process.exit(result.status);
  }
}
console.log('[build-all] All steps completed successfully');
```

Add to `package.json`:
```json
{
  "scripts": {
    "build:client": "vite build",
    "build:server": "esbuild server/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist",
    "build:all": "node scripts/build-all.mjs",
    "build": "npm run build:client && npm run build:server"  // keep for backward compat
  }
}
```

## Consequences
- **Positive**: Single command for full build; CI can run `npm run build:all`; eliminates manual ordering errors
- **Negative**: Adds maintenance burden for the orchestrator script; build time increases (but can be parallelized later)
- **Migration**: Update CI (`quality.yml`) to use `npm run build:all` instead of `npm run build`

## Related
- ADR-003 (Data Flow Canonicalization) — data builds should source from `data-sources/`