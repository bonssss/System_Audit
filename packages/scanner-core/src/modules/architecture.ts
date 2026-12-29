import { ArchitectureAnalysis, ArchitectureEdge, ArchitectureNode, ScanIssue } from '@ai-scanner/shared';
import { ProjectFileEntry } from './statistics';
import { parseFileStructure } from '@ai-scanner/parser';

export interface ArchitectureAnalysisResult {
  architecture: ArchitectureAnalysis;
  issues: ScanIssue[];
}

const SCRIPT_EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.vue'];

function normalizePath(path: string): string | null {
  const result: string[] = [];
  for (const segment of path.split('/')) {
    if (segment === '' || segment === '.') continue;
    if (segment === '..') {
      if (result.length === 0) return null;
      result.pop();
    } else {
      result.push(segment);
    }
  }
  return result.join('/');
}

/** Resolves a relative import to a scanned file, or null when it points at something else */
function resolveImport(fromPath: string, specifier: string, knownPaths: Set<string>): string | null {
  const dir = fromPath.includes('/') ? fromPath.slice(0, fromPath.lastIndexOf('/')) : '';

  if (fromPath.endsWith('.py')) {
    // One leading dot is the current package, each further dot is one level up
    const dots = specifier.match(/^\.+/)?.[0].length ?? 0;
    const base = normalizePath(`${dir}/${'../'.repeat(dots - 1)}${specifier.slice(dots).replace(/\./g, '/')}`);
    if (base === null) return null;
    return [`${base}.py`, `${base}/__init__.py`].find((path) => knownPaths.has(path)) ?? null;
  }

  const base = normalizePath(`${dir}/${specifier}`);
  if (base === null) return null;
  // TypeScript projects may import "./x.js" where the source file is x.ts
  const withoutJs = base.replace(/\.[mc]?jsx?$/, '');
  const candidates = [
    base,
    ...SCRIPT_EXTENSIONS.map((ext) => base + ext),
    ...SCRIPT_EXTENSIONS.map((ext) => withoutJs + ext),
    ...SCRIPT_EXTENSIONS.map((ext) => `${base ? `${base}/` : ''}index${ext}`),
  ];
  return candidates.find((path) => knownPaths.has(path)) ?? null;
}

export function analyzeArchitecture(files: ProjectFileEntry[]): ArchitectureAnalysisResult {
  const issues: ScanIssue[] = [];
  const nodeMap = new Map<string, ArchitectureNode>();
  const edges: ArchitectureEdge[] = [];
  const adjList = new Map<string, Set<string>>();
  const knownPaths = new Set(files.map((f) => f.path));

  // Extract nodes and imports
  for (const file of files) {
    if (file.path.endsWith('.json') || file.path.endsWith('.lock') || file.path.endsWith('.md')) {
      continue;
    }

    const structure = parseFileStructure(file.content, file.path);
    const modId = file.path;

    if (!nodeMap.has(modId)) {
      nodeMap.set(modId, {
        id: modId,
        label: modId.split(/[/\\]/).pop() || modId,
        type: 'file',
        inDegree: 0,
        outDegree: 0,
      });
      adjList.set(modId, new Set());
    }

    for (const imp of structure.imports) {
      // Resolve relative import to matching file
      if (imp.moduleSpecifier.startsWith('.')) {
        const targetId = resolveImport(file.path, imp.moduleSpecifier, knownPaths);
        if (!targetId || targetId === modId) continue;

        edges.push({
          source: modId,
          target: targetId,
          weight: 1,
          type: 'import',
        });

        adjList.get(modId)?.add(targetId);
      }
    }
  }

  // Update in/out degrees
  for (const edge of edges) {
    const src = nodeMap.get(edge.source);
    const tgt = nodeMap.get(edge.target);
    if (src) src.outDegree += 1;
    if (tgt) tgt.inDegree += 1;
  }

  // Cycle detection (Tarjan or simple DFS)
  const circularDependencies: string[][] = [];
  const visited = new Set<string>();
  const recStack = new Set<string>();
  const path: string[] = [];

  // Depth-first with an explicit stack: recursion overflows on very long import chains
  for (const rootId of nodeMap.keys()) {
    if (visited.has(rootId)) continue;

    const pending = [adjList.get(rootId)!.values()];
    visited.add(rootId);
    recStack.add(rootId);
    path.push(rootId);

    while (pending.length > 0) {
      const next = pending[pending.length - 1].next();
      if (next.done) {
        pending.pop();
        recStack.delete(path.pop()!);
      } else if (recStack.has(next.value)) {
        circularDependencies.push(path.slice(path.indexOf(next.value)).concat(next.value));
      } else if (!visited.has(next.value)) {
        visited.add(next.value);
        recStack.add(next.value);
        path.push(next.value);
        pending.push((adjList.get(next.value) ?? new Set<string>()).values());
      }
    }
  }

  // Generate circular dependency issues
  for (const cycle of circularDependencies) {
    const from = cycle[0];
    const to = cycle[1] || cycle[0];
    issues.push({
      id: `arch-circ-${from}-${to}`,
      ruleId: 'ARCH-CIRCULAR-001',
      title: `Circular Dependency Detected: ${cycle.map((p) => p.split(/[/\\]/).pop()).join(' ➔ ')}`,
      description: `Circular reference loop found across ${cycle.length - 1} modules, risking runtime undefined exports and tight coupling.`,
      category: 'ARCHITECTURE',
      severity: 'HIGH',
      location: { filePath: from, startLine: 1, endLine: 1 },
      status: 'OPEN',
      createdAt: new Date().toISOString(),
    });
  }

  const circularEdges = new Set(
    circularDependencies.flatMap((cycle) => cycle.slice(1).map((target, i) => JSON.stringify([cycle[i], target])))
  );
  for (const edge of edges) {
    if (circularEdges.has(JSON.stringify([edge.source, edge.target]))) edge.isCircular = true;
  }

  // Check layer violations
  const layerViolations: { from: string; to: string; reason: string }[] = [];
  for (const edge of edges) {
    const src = edge.source.toLowerCase();
    const tgt = edge.target.toLowerCase();

    // Domain/Core importing Controller/UI
    if ((src.includes('domain') || src.includes('entity') || src.includes('model')) && (tgt.includes('controller') || tgt.includes('view') || tgt.includes('component'))) {
      const reason = 'Core domain/entity layer directly imports higher-level presentation/controller layer.';
      layerViolations.push({ from: edge.source, to: edge.target, reason });
      issues.push({
        id: `arch-layer-${edge.source}`,
        ruleId: 'ARCH-LAYER-001',
        title: 'Architectural Layer Boundary Inversion Violation',
        description: reason,
        category: 'ARCHITECTURE',
        severity: 'MEDIUM',
        location: { filePath: edge.source, startLine: 1, endLine: 1 },
        status: 'OPEN',
        createdAt: new Date().toISOString(),
      });
    }
  }

  const nodes = Array.from(nodeMap.values()).slice(0, 50); // Top 50 nodes for visual clarity
  const couplingScore = Math.max(0, 100 - circularDependencies.length * 15 - layerViolations.length * 10);
  const cohesionScore = Math.max(0, Math.min(100, Math.round(100 - (edges.length / Math.max(1, nodeMap.size)) * 5)));

  return {
    architecture: {
      nodes,
      edges: edges.slice(0, 80),
      totalNodes: nodeMap.size,
      totalEdges: edges.length,
      circularDependencies,
      layerViolations,
      packageCouplingScore: couplingScore,
      cohesionScore,
    },
    issues,
  };
}
