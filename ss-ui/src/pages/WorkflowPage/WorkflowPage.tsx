import React, { useState, useEffect } from 'react';
import styles from './WorkflowPage.module.scss';

/* ── Types ────────────────────────────────────────────────────────── */
interface WorkflowNode {
  id: string;
  type: string;
  description: string;
}

interface WorkflowEdge {
  from: string;
  to: string;
}

interface WorkflowGraph {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

/* ── Hardcoded fallback (dark_noc pipeline) ───────────────────────── */
const FALLBACK_GRAPH: WorkflowGraph = {
  nodes: [
    { id: 'entry_dispatcher', type: 'router', description: 'Route query' },
    { id: 'classify_intent', type: 'llm', description: 'Classify intent' },
    { id: 'select_strategy', type: 'strategy_selector', description: 'Select retrieval strategy' },
    { id: 'retrieve_documents', type: 'retrieval', description: 'Search Knowledge Base + MCP' },
    { id: 'analyze_telemetry', type: 'llm', description: 'Analyze with context' },
    { id: 'infer_root_cause', type: 'llm', description: 'Infer root cause' },
    { id: 'confidence_gate', type: 'router', description: 'Evaluate confidence' },
    { id: 'plan_remediation', type: 'llm', description: 'Plan remediation' },
    { id: 'request_approval', type: 'human', description: 'Human review' },
    { id: 'execute_actions', type: 'tool', description: 'Execute actions' },
    { id: 'finalize', type: 'llm', description: 'Format response' },
  ],
  edges: [
    { from: '__start__', to: 'entry_dispatcher' },
    { from: 'entry_dispatcher', to: 'classify_intent' },
    { from: 'classify_intent', to: 'select_strategy' },
    { from: 'select_strategy', to: 'retrieve_documents' },
    { from: 'retrieve_documents', to: 'analyze_telemetry' },
    { from: 'analyze_telemetry', to: 'infer_root_cause' },
    { from: 'infer_root_cause', to: 'confidence_gate' },
    { from: 'confidence_gate', to: 'plan_remediation' },
    { from: 'confidence_gate', to: 'retrieve_documents' },
    { from: 'plan_remediation', to: 'request_approval' },
    { from: 'request_approval', to: 'execute_actions' },
    { from: 'execute_actions', to: 'finalize' },
    { from: 'finalize', to: '__end__' },
  ],
};

/* ── Data Sources ─────────────────────────────────────────────────── */
const DATA_SOURCES = [
  {
    name: 'Knowledge Base',
    description: 'Knowledge base — vector search + graph RAG',
    icon: 'KB',
    iconClass: 'sourceIconKadb' as const,
  },
  {
    name: 'MCP: Sanity T&E',
    description: 'Travel & Expense fabricated data',
    icon: 'MC',
    iconClass: 'sourceIconMcp' as const,
  },
  {
    name: 'MCP: Confluence',
    description: 'Confluence KB pages (VPN required)',
    icon: 'MC',
    iconClass: 'sourceIconMcp' as const,
  },
];

/* ── Style map by node type ───────────────────────────────────────── */
const TYPE_STYLE: Record<string, string> = {
  llm: styles.typeLlm,
  router: styles.typeRouter,
  strategy_selector: styles.typeStrategySelector,
  retrieval: styles.typeRetrieval,
  human: styles.typeHuman,
  tool: styles.typeTool,
};


const LEGEND_ITEMS = [
  { label: 'LLM', color: '#3b82f6' },
  { label: 'Router', color: '#eab308' },
  { label: 'Retrieval', color: '#22c55e' },
  { label: 'Human', color: '#f97316' },
  { label: 'Tool', color: '#a855f7' },
];

/* ── Helper: format node id for display ───────────────────────────── */
function formatNodeName(id: string): string {
  return id
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/* ── Topological layout: order nodes by edges ─────────────────────── */
function buildLevels(graph: WorkflowGraph): string[][] {
  // Build adjacency
  const adj = new Map<string, string[]>();
  const inDeg = new Map<string, number>();

  // Add virtual start/end
  const allIds = new Set<string>();
  allIds.add('__start__');
  allIds.add('__end__');
  graph.nodes.forEach((n) => allIds.add(n.id));

  allIds.forEach((id) => {
    adj.set(id, []);
    inDeg.set(id, 0);
  });

  graph.edges.forEach((e) => {
    adj.get(e.from)?.push(e.to);
    inDeg.set(e.to, (inDeg.get(e.to) || 0) + 1);
  });

  // BFS-based level assignment
  const levels: string[][] = [];
  const level = new Map<string, number>();
  const queue: string[] = [];

  allIds.forEach((id) => {
    if ((inDeg.get(id) || 0) === 0) {
      queue.push(id);
      level.set(id, 0);
    }
  });

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const curLevel = level.get(cur) || 0;
    if (!levels[curLevel]) levels[curLevel] = [];
    levels[curLevel].push(cur);

    (adj.get(cur) || []).forEach((next) => {
      const newDeg = (inDeg.get(next) || 1) - 1;
      inDeg.set(next, newDeg);
      const existingLevel = level.get(next);
      const proposedLevel = curLevel + 1;
      // Always use the max level to ensure proper ordering
      if (existingLevel === undefined || proposedLevel > existingLevel) {
        level.set(next, proposedLevel);
      }
      if (newDeg === 0) {
        queue.push(next);
      }
    });
  }

  // Rebuild levels from the level map (max-based)
  const finalLevels: string[][] = [];
  level.forEach((lv, id) => {
    if (!finalLevels[lv]) finalLevels[lv] = [];
    if (!finalLevels[lv].includes(id)) {
      finalLevels[lv] = finalLevels[lv].filter((x) => x !== id);
      finalLevels[lv].push(id);
    }
  });

  // Remove any duplicate entries across levels (keep the highest level)
  const seen = new Set<string>();
  for (let i = finalLevels.length - 1; i >= 0; i--) {
    if (!finalLevels[i]) continue;
    finalLevels[i] = finalLevels[i].filter((id) => {
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  }

  return finalLevels.filter((l) => l && l.length > 0);
}

/* ── Arrow SVG between rows ───────────────────────────────────────── */
const DownArrow: React.FC<{ hasLoop?: boolean }> = ({ hasLoop }) => (
  <div className={styles.arrowConnector}>
    <svg viewBox="0 0 24 28">
      <line
        x1="12" y1="0" x2="12" y2="22"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <polygon
        points="8,19 12,26 16,19"
        fill="currentColor"
      />
    </svg>
    {hasLoop && (
      <span className={styles.branchLabel}>loop</span>
    )}
  </div>
);

/* ── Node Component ───────────────────────────────────────────────── */
const NodeCard: React.FC<{ node: WorkflowNode | null; id: string }> = ({ node, id }) => {
  if (!node) {
    // Terminal node (__start__ or __end__)
    const label = id === '__start__' ? 'START' : 'END';
    return (
      <div className={`${styles.nodeCard} ${styles.typeTerminal}`}>
        <span className={styles.nodeName}>{label}</span>
      </div>
    );
  }

  const typeClass = TYPE_STYLE[node.type] || styles.typeTerminal;

  return (
    <div className={`${styles.nodeCard} ${typeClass}`}>
      <span className={styles.nodeName}>{formatNodeName(node.id)}</span>
      <span className={styles.nodeDesc}>{node.description}</span>
      <span className={styles.nodeType}>{node.type.replace('_', ' ')}</span>
    </div>
  );
};

/* ── Main Component ───────────────────────────────────────────────── */
const WorkflowPage: React.FC = () => {
  const [graph, setGraph] = useState<WorkflowGraph | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchGraph() {
      try {
        const baseUrl = process.env.REACT_APP_CHAT_API_URL || '/api/v1/';
        const resp = await fetch(`${baseUrl}workflow/graph`);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const data = await resp.json();
        if (!cancelled) {
          setGraph(data);
          setError(null);
        }
      } catch {
        if (!cancelled) {
          setGraph(FALLBACK_GRAPH);
          setError('Could not reach workflow API -- showing hardcoded dark_noc pipeline.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchGraph();
    return () => { cancelled = true; };
  }, []);

  if (loading) {
    return (
      <div className={styles.page}>
        <div className={styles.loading}>Loading workflow graph...</div>
      </div>
    );
  }

  const g = graph || FALLBACK_GRAPH;
  const nodeMap = new Map<string, WorkflowNode>();
  g.nodes.forEach((n) => nodeMap.set(n.id, n));

  const levels = buildLevels(g);

  // Detect loop edges (confidence_gate -> retrieve_documents)
  const loopEdges = g.edges.filter((e) => {
    const fromLevel = levels.findIndex((lv) => lv.includes(e.from));
    const toLevel = levels.findIndex((lv) => lv.includes(e.to));
    return toLevel <= fromLevel && toLevel >= 0;
  });

  return (
    <div className={styles.page}>
      <div>
        <h1 className={styles.pageTitle}>Agent Workflow</h1>
        <p className={styles.pageSubtitle}>
          Visual representation of the self-service agent pipeline (dark_noc use case)
        </p>
      </div>

      {error && <div className={styles.errorBanner}>{error}</div>}

      <div className={styles.graphContainer}>
        <div className={styles.graphNodes}>
          {levels.map((levelNodes, levelIdx) => {
            // Check if any loop edge targets a node in the NEXT level
            const hasLoopBelow = loopEdges.some((e) => {
              const targetLevel = levels.findIndex((lv) => lv.includes(e.to));
              return levelNodes.includes(e.from) && targetLevel < levelIdx;
            });

            return (
              <React.Fragment key={levelIdx}>
                <div className={styles.nodeRow}>
                  {levelNodes.map((nodeId) => (
                    <NodeCard
                      key={nodeId}
                      id={nodeId}
                      node={nodeMap.get(nodeId) || null}
                    />
                  ))}
                </div>
                {levelIdx < levels.length - 1 && (
                  <>
                    {hasLoopBelow && (
                      <div className={styles.branchRow}>
                        <span className={styles.branchLabel}>-- loop back on low confidence --</span>
                      </div>
                    )}
                    <DownArrow />
                  </>
                )}
              </React.Fragment>
            );
          })}
        </div>

        <div className={styles.legend}>
          {LEGEND_ITEMS.map((item) => (
            <div key={item.label} className={styles.legendItem}>
              <span className={styles.legendDot} style={{ background: item.color }} />
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className={styles.dataSourcesSection}>
        <h2 className={styles.sectionTitle}>Data Sources</h2>
        <div className={styles.sourcesList}>
          {DATA_SOURCES.map((src) => (
            <div key={src.name} className={styles.sourceCard}>
              <div className={`${styles.sourceIcon} ${styles[src.iconClass]}`}>
                {src.icon}
              </div>
              <div>
                <div className={styles.sourceName}>{src.name}</div>
                <div className={styles.sourceDesc}>{src.description}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export { WorkflowPage };
