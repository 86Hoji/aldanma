/**
 * Graph preparation for the link-graph screen: collapse look-alike ad nodes into one cluster,
 * then place nodes with a small deterministic force layout (no dependency, ≤ ~20 nodes).
 */
import type { Graph, GraphEdge, GraphNode } from '@/api/types';

export interface LaidNode extends GraphNode {
  x: number;
  y: number;
  /** Number of ads folded into this node (cluster), else 1. */
  count: number;
  /** Reveal order (0 = first), breadth-first from the focus node. */
  order: number;
}

export interface LaidEdge extends GraphEdge {
  order: number;
}

export interface LaidGraph {
  nodes: LaidNode[];
  edges: LaidEdge[];
  width: number;
  height: number;
}

/** Ads that touch exactly the same features are folded into one node ("34 ta eʼlon"). */
function clusterAds(graph: Graph): {
  nodes: (GraphNode & { count: number })[];
  edges: GraphEdge[];
} {
  const neighbours = new Map<string, Set<string>>();
  for (const e of graph.edges) {
    (neighbours.get(e.source) ?? neighbours.set(e.source, new Set()).get(e.source)!).add(e.target);
    (neighbours.get(e.target) ?? neighbours.set(e.target, new Set()).get(e.target)!).add(e.source);
  }
  const groups = new Map<string, string[]>();
  for (const n of graph.nodes) {
    if (n.type !== 'ad') continue;
    const key = [...(neighbours.get(n.id) ?? [])].sort().join('|');
    groups.set(key, [...(groups.get(key) ?? []), n.id]);
  }
  const rename = new Map<string, string>();
  const clusterSize = new Map<string, number>();
  for (const ids of groups.values()) {
    if (ids.length < 2) continue;
    const head = ids[0]!;
    ids.forEach((id) => rename.set(id, head));
    clusterSize.set(head, ids.length);
  }
  const nodes = graph.nodes
    .filter((n) => !rename.has(n.id) || rename.get(n.id) === n.id)
    .map((n) => ({ ...n, count: clusterSize.get(n.id) ?? 1 }));
  const seen = new Set<string>();
  const edges: GraphEdge[] = [];
  for (const e of graph.edges) {
    const source = rename.get(e.source) ?? e.source;
    const target = rename.get(e.target) ?? e.target;
    const key = `${source}>${target}>${e.type}`;
    if (source === target || seen.has(key)) continue;
    seen.add(key);
    edges.push({ ...e, source, target });
  }
  return { nodes, edges };
}

/** Focus: the requested agency, else the riskiest agency, else the first node. */
function pickFocus(nodes: GraphNode[], focusId?: string): string | undefined {
  if (focusId && nodes.some((n) => n.id === focusId)) return focusId;
  const rank = { revoked: 0, suspended: 1, not_found: 2, active: 3 } as const;
  const agencies = nodes
    .filter((n) => n.type === 'agency')
    .sort((a, b) => rank[a.status ?? 'active'] - rank[b.status ?? 'active']);
  return agencies[0]?.id ?? nodes[0]?.id;
}

export function layoutGraph(graph: Graph, focusId?: string, width = 960, height = 560): LaidGraph {
  const { nodes, edges } = clusterAds(graph);
  const index = new Map(nodes.map((n, i) => [n.id, i]));

  // Breadth-first order from the focus: the reveal tells the story outward from the agency.
  const adj = nodes.map(() => [] as number[]);
  for (const e of edges) {
    const a = index.get(e.source);
    const b = index.get(e.target);
    if (a === undefined || b === undefined) continue;
    adj[a]!.push(b);
    adj[b]!.push(a);
  }
  const order = nodes.map(() => -1);
  const queue: number[] = [];
  const focus = index.get(pickFocus(nodes, focusId) ?? '') ?? 0;
  let next = 0;
  for (const start of [focus, ...nodes.map((_, i) => i)]) {
    if (order[start]! !== -1) continue;
    order[start] = next++;
    queue.push(start);
    while (queue.length) {
      const v = queue.shift()!;
      for (const w of adj[v]!) {
        if (order[w]! === -1) {
          order[w] = next++;
          queue.push(w);
        }
      }
    }
  }

  // Deterministic start: rings by BFS order, then a short force pass.
  const cx = width / 2;
  const cy = height / 2;
  const pos = nodes.map((_, i) => {
    if (i === focus) return { x: cx, y: cy };
    const angle = (order[i]! / Math.max(1, nodes.length - 1)) * Math.PI * 2 * 1.618;
    const r = 120 + (order[i]! % 3) * 70;
    return { x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r * 0.72 };
  });
  const ideal = Math.min(190, Math.max(120, 900 / Math.sqrt(nodes.length + 1)));
  for (let step = 0; step < 320; step++) {
    const cool = 1 - step / 320;
    const force = pos.map(() => ({ x: 0, y: 0 }));
    for (let i = 0; i < pos.length; i++) {
      for (let j = i + 1; j < pos.length; j++) {
        const dx = pos[i]!.x - pos[j]!.x;
        const dy = pos[i]!.y - pos[j]!.y;
        const d2 = Math.max(dx * dx + dy * dy, 400);
        const rep = (ideal * ideal) / d2;
        force[i]!.x += dx * rep * 0.02;
        force[i]!.y += dy * rep * 0.02;
        force[j]!.x -= dx * rep * 0.02;
        force[j]!.y -= dy * rep * 0.02;
      }
    }
    for (let i = 0; i < adj.length; i++) {
      for (const j of adj[i]!) {
        const dx = pos[j]!.x - pos[i]!.x;
        const dy = pos[j]!.y - pos[i]!.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const pull = (d - ideal) / d;
        force[i]!.x += dx * pull * 0.04;
        force[i]!.y += dy * pull * 0.04;
      }
    }
    for (let i = 0; i < pos.length; i++) {
      force[i]!.x += (cx - pos[i]!.x) * 0.004;
      force[i]!.y += (cy - pos[i]!.y) * 0.006;
      if (i === focus) continue;
      pos[i]!.x += Math.max(-12, Math.min(12, force[i]!.x)) * cool;
      pos[i]!.y += Math.max(-12, Math.min(12, force[i]!.y)) * cool;
    }
  }

  // Fit into the frame with room for labels.
  const padX = 120;
  const padY = 60;
  const xs = pos.map((p) => p.x);
  const ys = pos.map((p) => p.y);
  const [minX, maxX, minY, maxY] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  const sx = (width - padX * 2) / Math.max(1, maxX - minX);
  const sy = (height - padY * 2) / Math.max(1, maxY - minY);
  const s = Math.min(sx, sy, 2.2);
  const ox = (width - (maxX - minX) * s) / 2;
  const oy = (height - (maxY - minY) * s) / 2;

  const laidNodes: LaidNode[] = nodes.map((n, i) => ({
    ...n,
    x: ox + (pos[i]!.x - minX) * s,
    y: oy + (pos[i]!.y - minY) * s,
    order: order[i]!,
  }));
  const laidEdges: LaidEdge[] = edges
    .filter((e) => index.has(e.source) && index.has(e.target))
    .map((e) => ({
      ...e,
      order: Math.max(order[index.get(e.source)!]!, order[index.get(e.target)!]!),
    }));
  return { nodes: laidNodes, edges: laidEdges, width, height };
}
