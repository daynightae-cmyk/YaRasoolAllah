import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const verifier = fileURLToPath(new URL('./verify.mjs', import.meta.url));
const productionGraph = fileURLToPath(new URL('../../docs/seerah-universe/graph/patches.json', import.meta.url));

function run(path) {
  const result = spawnSync(process.execPath, [verifier, path], { encoding: 'utf8' });
  const output = result.status === 0 ? result.stdout : result.stderr;
  try {
    return { status: result.status, report: JSON.parse(output) };
  } catch {
    assert.fail(`Verifier did not emit JSON. exit=${result.status}\nstdout=${result.stdout}\nstderr=${result.stderr}`);
  }
}

function fixture(graph, raw = null) {
  const directory = mkdtempSync(join(tmpdir(), 'seerah-graph-test-'));
  const path = join(directory, 'patches.json');
  writeFileSync(path, raw ?? JSON.stringify(graph));
  return { directory, path };
}

function validGraph() {
  return {
    schemaVersion: '1.0.0',
    nodes: ['P00', 'P01', 'P02'],
    edges: [
      { from: 'P00', to: 'P01', source: 'fixture' },
      { from: 'P01', to: 'P02', source: 'fixture' },
    ],
    mustPrecede: [{ from: 'P00', to: 'P02', reason: 'fixture path', source: 'fixture' }],
  };
}

test('production graph: structural DAG, deterministic order, lineage checks, and explicit P30 review finding', () => {
  const first = run(productionGraph);
  assert.equal(first.status, 0, first.report.errors?.map(error => error.message).join('\n'));
  assert.equal(first.report.nodeCount, 50);
  assert.equal(first.report.edgeCount, 123);
  assert.equal(first.report.acyclic, true);
  assert.equal(first.report.failedPrerequisiteChecks.length, 0);
  assert.equal(first.report.longestChain.nodes, first.report.longestChain.edges + 1);
  assert.equal(first.report.longestChain.path.length, first.report.longestChain.nodes);
  assert.equal(first.report.semanticStatus, 'REVIEW_REQUIRED');
  const finding = first.report.reviewFindings.find(item => item.ruleId === 'P30-NARROWING-TRANSITIVE-001');
  assert.ok(finding, 'P30 transitive narrowing conflict must not be hidden');
  assert.ok(finding.unexpectedAncestors.includes('P16'));
  const second = run(productionGraph);
  assert.deepEqual(second.report.deterministicTopologicalSort, first.report.deterministicTopologicalSort);
  assert.equal(second.report.inputFileSha256, first.report.inputFileSha256);
  assert.equal(second.report.scriptSha256, first.report.scriptSha256);
});

test('valid fixture: longest path is reported in both edges and nodes', () => {
  const { directory, path } = fixture(validGraph());
  try {
    const { status, report } = run(path);
    assert.equal(status, 0);
    assert.equal(report.longestChain.edges, 2);
    assert.equal(report.longestChain.nodes, 3);
    assert.deepEqual(report.longestChain.path, ['P00', 'P01', 'P02']);
    assert.deepEqual(report.deterministicTopologicalSort, ['P00', 'P01', 'P02']);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('invalid JSON fails closed', () => {
  const { directory, path } = fixture(null, '{not-json');
  try {
    const { status, report } = run(path);
    assert.equal(status, 1);
    assert.equal(report.errors[0].code, 'INPUT_READ_OR_JSON');
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('duplicate node fails closed', () => {
  const graph = validGraph();
  graph.nodes.push('P01');
  const { directory, path } = fixture(graph);
  try {
    const { status, report } = run(path);
    assert.equal(status, 1);
    assert.ok(report.errors.some(error => error.code === 'NODE_DUPLICATE'));
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('duplicate edge fails closed', () => {
  const graph = validGraph();
  graph.edges.push(graph.edges[0]);
  const { directory, path } = fixture(graph);
  try {
    const { status, report } = run(path);
    assert.equal(status, 1);
    assert.ok(report.errors.some(error => error.code === 'EDGE_DUPLICATE'));
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('self dependency fails closed', () => {
  const graph = validGraph();
  graph.edges.push({ from: 'P01', to: 'P01', source: 'bad fixture' });
  const { directory, path } = fixture(graph);
  try {
    const { status, report } = run(path);
    assert.equal(status, 1);
    assert.ok(report.errors.some(error => error.code === 'EDGE_SELF'));
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('unknown edge endpoint fails closed', () => {
  const graph = validGraph();
  graph.edges.push({ from: 'P02', to: 'P99', source: 'bad fixture' });
  const { directory, path } = fixture(graph);
  try {
    const { status, report } = run(path);
    assert.equal(status, 1);
    assert.ok(report.errors.some(error => error.code === 'EDGE_UNKNOWN_NODE' && error.node === 'P99'));
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('all cyclic strongly connected components are reported', () => {
  const graph = {
    schemaVersion: '1.0.0',
    nodes: ['P00', 'P01', 'P02', 'P03'],
    edges: [
      { from: 'P00', to: 'P01', source: 'cycle A' },
      { from: 'P01', to: 'P00', source: 'cycle A' },
      { from: 'P02', to: 'P03', source: 'cycle B' },
      { from: 'P03', to: 'P02', source: 'cycle B' },
    ],
  };
  const { directory, path } = fixture(graph);
  try {
    const { status, report } = run(path);
    assert.equal(status, 1);
    assert.equal(report.cycleComponentCount, 2);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('missing required prerequisite path fails closed', () => {
  const graph = validGraph();
  graph.mustPrecede = [{ from: 'P02', to: 'P00', reason: 'impossible order', source: 'bad fixture' }];
  const { directory, path } = fixture(graph);
  try {
    const { status, report } = run(path);
    assert.equal(status, 1);
    assert.ok(report.errors.some(error => error.code === 'PREREQUISITE_NOT_REACHABLE'));
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('unknown prerequisite node fails closed instead of crashing adjacency lookup', () => {
  const graph = validGraph();
  graph.mustPrecede = [{ from: 'P99', to: 'P00', reason: 'unknown', source: 'bad fixture' }];
  const { directory, path } = fixture(graph);
  try {
    const { status, report } = run(path);
    assert.equal(status, 1);
    assert.ok(report.errors.some(error => error.code === 'PREREQUISITE_UNKNOWN_NODE'));
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('isolated and root-unreachable nodes fail closed', () => {
  const graph = validGraph();
  graph.nodes.push('P03');
  const { directory, path } = fixture(graph);
  try {
    const { status, report } = run(path);
    assert.equal(status, 1);
    assert.ok(report.errors.some(error => error.code === 'ISOLATED_NODES'));
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('generated Mermaid stays in sync with every graph edge', () => {
  const directory = mkdtempSync(join(tmpdir(), 'seerah-mermaid-test-'));
  const renderer = fileURLToPath(new URL('./render-mermaid.mjs', import.meta.url));
  const output = join(directory, 'patches.mmd');
  try {
    const rendered = spawnSync(process.execPath, [renderer, productionGraph, output], { encoding: 'utf8' });
    assert.equal(rendered.status, 0, rendered.stderr);
    const graph = JSON.parse(readFileSync(productionGraph, 'utf8'));
    const mermaid = readFileSync(output, 'utf8');
    const actual = new Set([...mermaid.matchAll(/^\s*(P\d{2}[a-z]?) --> (P\d{2}[a-z]?)\s*$/gm)].map(match => `${match[1]}\0${match[2]}`));
    const expected = new Set(graph.edges.map(edge => `${edge.from}\0${edge.to}`));
    assert.deepEqual(actual, expected);
    assert.match(mermaid, /GENERATED by tools\/graph-verify\/render-mermaid\.mjs/);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
