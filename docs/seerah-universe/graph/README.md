# Living Seerah Universe — patch graph

`patches.json` is the machine-readable build graph for the 50 patches in the
Living Seerah Universe v0.2 specification with the v0.3 correction layer
applied as build-order edges only.

## Commands

```bash
npm run verify:graph   # structural DAG verification + semantic findings
npm run test:graph     # verifier contract tests
npm run generate:graph # regenerate patches.mmd from patches.json
```

`verify.mjs` fails closed on malformed JSON, duplicate IDs or edges, self-edges,
unknown endpoints, cycles, failed prerequisites and isolated nodes, and reports
terminal reachability informationally. `render-mermaid.mjs` writes the diagram
from the same JSON; `test:graph` compares both edge sets so Mermaid cannot drift.

## Current result

- 50 patches, 123 edges, acyclic.
- Deterministic topological order from P00 to P90.
- Longest chain: 13 edges / 14 nodes.

## Open semantic finding

The narrowed P30 still reaches P16 through P17a. The verifier emits
`P30-NARROWING-TRANSITIVE-001` and keeps `semanticStatus: REVIEW_REQUIRED`.
P30 is **not** declared historically verified or semantically narrowed; CR-08
and CR-12 remain open/blocked in the run's conflict register. No extra patch was
invented to hide the dependency.

This tooling verifies graph structure, not historical content. The v0.2
specification remains the canonical prose source.
