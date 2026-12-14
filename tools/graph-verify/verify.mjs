#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const inputPath = process.argv[2] ?? 'docs/seerah-universe/graph/patches.json';
const scriptPath = fileURLToPath(import.meta.url);
const sha256 = value => createHash('sha256').update(value).digest('hex');
const scriptSha256 = sha256(readFileSync(scriptPath));
let raw = '';
let inputFileSha256 = null;

function fail(errors, extra = {}) {
  console.error(JSON.stringify({
    status: 'FAILED',
    verification: 'NOT_VERIFIED',
    inputFile: inputPath,
    inputFileSha256,
    scriptSha256,
    errors,
    ...extra,
  }, null, 2));
  process.exitCode = 1;
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validate(graph) {
  const errors = [];
  if (!isRecord(graph)) return [{ code: 'SCHEMA_ROOT', message: 'Root must be an object.' }];
  if (typeof graph.schemaVersion !== 'string' || !graph.schemaVersion) {
    errors.push({ code: 'SCHEMA_VERSION', message: 'schemaVersion must be a non-empty string.' });
  }
  if (!Array.isArray(graph.nodes) || graph.nodes.length === 0) {
    errors.push({ code: 'NODES_REQUIRED', message: 'nodes must be a non-empty array.' });
    return errors;
  }
  const seenNodes = new Set();
  graph.nodes.forEach((node, index) => {
    if (typeof node !== 'string' || !/^P\d{2}[a-z]?$/.test(node)) {
      errors.push({ code: 'NODE_INVALID', index, value: node, message: 'Patch IDs must match ^P\\d{2}[a-z]?$.' });
    } else if (seenNodes.has(node)) {
      errors.push({ code: 'NODE_DUPLICATE', index, node, message: `Duplicate patch ID: ${node}.` });
    }
    seenNodes.add(node);
  });
  const nodes = graph.nodes.filter(node => typeof node === 'string');
  const nodeSet = new Set(nodes);
  if (!Array.isArray(graph.edges)) {
    errors.push({ code: 'EDGES_REQUIRED', message: 'edges must be an array.' });
  }
  const seenEdges = new Set();
  (Array.isArray(graph.edges) ? graph.edges : []).forEach((edge, index) => {
    if (!isRecord(edge) || typeof edge.from !== 'string' || typeof edge.to !== 'string' || typeof edge.source !== 'string' || !edge.source) {
      errors.push({ code: 'EDGE_SCHEMA', index, edge, message: 'Each edge requires from, to, and a non-empty source.' });
      return;
    }
    if (edge.from === edge.to) errors.push({ code: 'EDGE_SELF', index, node: edge.from, message: `Self-dependency: ${edge.from}.` });
    for (const node of [edge.from, edge.to]) {
      if (!nodeSet.has(node)) errors.push({ code: 'EDGE_UNKNOWN_NODE', index, node, edge: [edge.from, edge.to], message: `Edge references unknown node: ${node}.` });
    }
    const key = `${edge.from}\0${edge.to}`;
    if (seenEdges.has(key)) errors.push({ code: 'EDGE_DUPLICATE', index, edge: [edge.from, edge.to], message: `Duplicate edge: ${edge.from} -> ${edge.to}.` });
    seenEdges.add(key);
  });
  if (graph.mustPrecede !== undefined && !Array.isArray(graph.mustPrecede)) {
    errors.push({ code: 'PREREQUISITES_SCHEMA', message: 'mustPrecede must be an array when present.' });
  }
  (Array.isArray(graph.mustPrecede) ? graph.mustPrecede : []).forEach((rule, index) => {
    if (!isRecord(rule) || typeof rule.from !== 'string' || typeof rule.to !== 'string' || typeof rule.reason !== 'string' || typeof rule.source !== 'string') {
      errors.push({ code: 'PREREQUISITE_SCHEMA', index, rule, message: 'Each prerequisite requires from, to, reason, and source.' });
      return;
    }
    if (rule.from === rule.to) errors.push({ code: 'PREREQUISITE_SELF', index, node: rule.from, message: `Self-prerequisite: ${rule.from}.` });
    for (const node of [rule.from, rule.to]) {
      if (!nodeSet.has(node)) errors.push({ code: 'PREREQUISITE_UNKNOWN_NODE', index, node, rule: [rule.from, rule.to], message: `Prerequisite references unknown node: ${node}.` });
    }
  });
  if (graph.connectivity !== undefined) {
    if (!isRecord(graph.connectivity) || typeof graph.connectivity.requiredRoot !== 'string' || typeof graph.connectivity.requiredTerminal !== 'string') {
      errors.push({ code: 'CONNECTIVITY_SCHEMA', message: 'connectivity requires requiredRoot and requiredTerminal strings.' });
    } else {
      for (const node of [graph.connectivity.requiredRoot, graph.connectivity.requiredTerminal]) {
        if (!nodeSet.has(node)) errors.push({ code: 'CONNECTIVITY_UNKNOWN_NODE', node, message: `Connectivity references unknown node: ${node}.` });
      }
    }
  }
  (Array.isArray(graph.reviewRules) ? graph.reviewRules : []).forEach((rule, index) => {
    if (!isRecord(rule) || typeof rule.id !== 'string' || typeof rule.scenePatch !== 'string' || !Array.isArray(rule.forbiddenAncestorsUntilHistoricalReview) || rule.disposition !== 'manual-review') {
      errors.push({ code: 'REVIEW_RULE_SCHEMA', index, message: 'Review rules require id, scenePatch, forbidden ancestor array, and manual-review disposition.' });
      return;
    }
    for (const node of [rule.scenePatch, ...rule.forbiddenAncestorsUntilHistoricalReview]) {
      if (!nodeSet.has(node)) errors.push({ code: 'REVIEW_RULE_UNKNOWN_NODE', index, node, message: `Review rule references unknown node: ${node}.` });
    }
  });
  return errors;
}

function stronglyConnectedComponents(nodes, adjacency) {
  let nextIndex = 0;
  const indices = new Map();
  const low = new Map();
  const onStack = new Set();
  const stack = [];
  const components = [];
  function visit(node) {
    indices.set(node, nextIndex);
    low.set(node, nextIndex);
    nextIndex += 1;
    stack.push(node);
    onStack.add(node);
    for (const next of adjacency.get(node)) {
      if (!indices.has(next)) {
        visit(next);
        low.set(node, Math.min(low.get(node), low.get(next)));
      } else if (onStack.has(next)) {
        low.set(node, Math.min(low.get(node), indices.get(next)));
      }
    }
    if (low.get(node) === indices.get(node)) {
      const component = [];
      let member;
      do {
        member = stack.pop();
        onStack.delete(member);
        component.push(member);
      } while (member !== node);
      if (component.length > 1) components.push(component);
    }
  }
  for (const node of nodes) if (!indices.has(node)) visit(node);
  return components;
}

function main() {
  let graph;
  try {
    raw = readFileSync(inputPath, 'utf8');
    inputFileSha256 = sha256(raw);
    graph = JSON.parse(raw);
  } catch (error) {
    fail([{ code: 'INPUT_READ_OR_JSON', message: error.message }]);
    return;
  }
  const validationErrors = validate(graph);
  if (validationErrors.length) {
    fail(validationErrors);
    return;
  }

  const { nodes, edges } = graph;
  const order = new Map(nodes.map((node, index) => [node, index]));
  const adjacency = new Map(nodes.map(node => [node, []]));
  const reverse = new Map(nodes.map(node => [node, []]));
  const indegree = new Map(nodes.map(node => [node, 0]));
  for (const edge of edges) {
    adjacency.get(edge.from).push(edge.to);
    reverse.get(edge.to).push(edge.from);
    indegree.set(edge.to, indegree.get(edge.to) + 1);
  }
  for (const list of adjacency.values()) list.sort((a, b) => order.get(a) - order.get(b));
  for (const list of reverse.values()) list.sort((a, b) => order.get(a) - order.get(b));

  const cyclicComponents = stronglyConnectedComponents(nodes, adjacency);
  if (cyclicComponents.length) {
    fail(cyclicComponents.map((component, index) => ({
      code: 'CYCLE_DETECTED',
      cycleComponent: index + 1,
      nodes: component,
      message: `Cycle detected among: ${component.join(', ')}.`,
    })), { cycleComponentCount: cyclicComponents.length });
    return;
  }

  const ready = nodes.filter(node => indegree.get(node) === 0);
  const topologicalSort = [];
  while (ready.length) {
    ready.sort((a, b) => order.get(a) - order.get(b));
    const node = ready.shift();
    topologicalSort.push(node);
    for (const next of adjacency.get(node)) {
      indegree.set(next, indegree.get(next) - 1);
      if (indegree.get(next) === 0) ready.push(next);
    }
  }
  if (topologicalSort.length !== nodes.length) {
    fail([{ code: 'TOPOLOGICAL_SORT_INCOMPLETE', message: 'Topological sort did not include every node.' }]);
    return;
  }

  function reachable(from, to) {
    const seen = new Set();
    const stack = [from];
    while (stack.length) {
      const current = stack.pop();
      if (current === to) return true;
      if (seen.has(current)) continue;
      seen.add(current);
      for (const next of adjacency.get(current)) stack.push(next);
    }
    return false;
  }

  const prerequisiteChecks = (graph.mustPrecede ?? []).map(rule => ({
    from: rule.from,
    to: rule.to,
    reason: rule.reason,
    source: rule.source,
    holds: reachable(rule.from, rule.to),
  }));
  const failedPrerequisiteChecks = prerequisiteChecks.filter(check => !check.holds);
  const structuralErrors = failedPrerequisiteChecks.map(check => ({
    code: 'PREREQUISITE_NOT_REACHABLE',
    from: check.from,
    to: check.to,
    message: `Required path is absent: ${check.from} -> ${check.to}.`,
  }));

  const root = graph.connectivity?.requiredRoot;
  const terminal = graph.connectivity?.requiredTerminal;
  const unreachableFromRoot = root ? nodes.filter(node => !reachable(root, node)) : [];
  const cannotReachTerminal = terminal ? nodes.filter(node => !reachable(node, terminal)) : [];
  if (unreachableFromRoot.length) structuralErrors.push({ code: 'ROOT_UNREACHABLE_NODES', root, nodes: unreachableFromRoot });
  // Not every patch must flow into P90: v0.3 deliberately allows independent
  // capabilities to proceed in parallel, and World Memory (P28) is not a Badr
  // prerequisite. Terminal reachability is therefore reported, not an error.
  const isolatedNodes = nodes.filter(node => adjacency.get(node).length === 0 && reverse.get(node).length === 0);
  if (isolatedNodes.length) structuralErrors.push({ code: 'ISOLATED_NODES', nodes: isolatedNodes });
  if (structuralErrors.length) {
    fail(structuralErrors, { topologicalSort, prerequisiteChecks });
    return;
  }

  const distance = new Map(nodes.map(node => [node, 0]));
  const predecessor = new Map(nodes.map(node => [node, null]));
  let bestNode = nodes[0];
  for (const node of topologicalSort) {
    for (const next of adjacency.get(node)) {
      const candidate = distance.get(node) + 1;
      if (candidate > distance.get(next)) {
        distance.set(next, candidate);
        predecessor.set(next, node);
      }
      if (distance.get(next) > distance.get(bestNode)) bestNode = next;
    }
  }
  const longestPath = [];
  for (let node = bestNode; node !== null; node = predecessor.get(node)) longestPath.push(node);
  longestPath.reverse();

  const reviewFindings = [];
  for (const rule of graph.reviewRules ?? []) {
    const unexpectedAncestors = rule.forbiddenAncestorsUntilHistoricalReview.filter(node => reachable(node, rule.scenePatch));
    if (unexpectedAncestors.length) {
      reviewFindings.push({
        ruleId: rule.id,
        scenePatch: rule.scenePatch,
        disposition: rule.disposition,
        unexpectedAncestors,
        reason: rule.reason,
      });
    }
  }

  const result = {
    status: 'PASS',
    verification: 'LOCALLY_VERIFIED_STRUCTURAL_DAG',
    semanticStatus: reviewFindings.length ? 'REVIEW_REQUIRED' : 'NOT_EVALUATED',
    nodeCount: nodes.length,
    edgeCount: edges.length,
    acyclic: true,
    cycleComponentCount: 0,
    deterministicTopologicalSort: topologicalSort,
    roots: nodes.filter(node => reverse.get(node).length === 0),
    terminals: nodes.filter(node => adjacency.get(node).length === 0),
    longestChain: {
      edges: distance.get(bestNode),
      nodes: distance.get(bestNode) + 1,
      path: longestPath,
      unitNote: 'edges counts dependency links; nodes counts patches including both endpoints',
    },
    prerequisiteChecks,
    failedPrerequisiteChecks: [],
    connectivity: { requiredRoot: root ?? null, requiredTerminal: terminal ?? null, unreachableFromRoot, cannotReachTerminal, terminalReachabilityIsInformational: true },
    isolatedNodes: [],
    reviewFindings,
    inputFile: inputPath,
    inputFileSha256,
    scriptSha256,
    scriptRunAt: new Date().toISOString(),
  };
  console.log(JSON.stringify(result, null, 2));
}

main();
