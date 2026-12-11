import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import {
  CampaignPattern,
  ComplaintRecord,
  Neo4jGraphData,
  Neo4jGraphEdge,
  Neo4jGraphNode,
} from '../types/cybershield';
import { formatINR } from '../utils/crypto';

interface FraudGraphCanvasProps {
  graph: Neo4jGraphData | null;
  complaints: ComplaintRecord[];
  selectedCaseId: string;
  onSelectCase: (caseId: string) => void;
  onRefreshGraph?: () => void;
  isSyncing?: boolean;
  campaigns?: CampaignPattern[];
  activeCampaignId?: string | null;
  onSelectCampaign?: (campaignId: string | null) => void;
}

type PositionedNode = Neo4jGraphNode & {
  x: number;
  y: number;
  degree: number;
  amount: number;
  caseIdRef?: string;
};

const NODE_TYPE_LABELS: Record<Neo4jGraphNode['type'], string> = {
  Bank: 'BankAccount',
  Victim: 'Person',
  Identifier: 'Mule Hub / UPI',
  Transaction: 'Transaction',
  Case: 'Case File',
  Document: 'Evidence Doc',
};

const EDGE_DISPLAY_LABELS: Record<string, string> = {
  ONWARD_HOP: 'ONWARD_HOP',
  TO_IDENTIFIER: 'TO_IDENTIFIER',
  VIA_BANK: 'HAS_TRANSACTION',
  REPORTED_TRANSFER: 'REPORTED_TRANSFER',
  FILED: 'FILED_BY',
  HAS_EVIDENCE: 'HAS_EVIDENCE',
  MENTIONS_IDENTIFIER: 'MENTIONS_ID',
};

export function FraudGraphCanvas({
  graph,
  complaints,
  selectedCaseId,
  onSelectCase,
  onRefreshGraph,
  isSyncing = false,
  campaigns = [],
  activeCampaignId = null,
  onSelectCampaign,
}: FraudGraphCanvasProps) {
  const { isDark } = useTheme();
  const [searchTerm, setSearchTerm] = useState('');
  const [showFilters, setShowFilters] = useState(true);
  const [filterTab, setFilterTab] = useState<'nodes' | 'edges'>('edges');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const dragRef = useRef<{ active: boolean; sx: number; sy: number; px: number; py: number }>({
    active: false,
    sx: 0,
    sy: 0,
    px: 0,
    py: 0,
  });
  const viewportRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheelNative = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.12 : -0.12;
      setZoom((z) => Math.max(0.55, Math.min(2.2, +(z + delta).toFixed(2))));
    };
    el.addEventListener('wheel', onWheelNative, { passive: false });
    return () => el.removeEventListener('wheel', onWheelNative);
  }, []);

  // Fallback graph built directly from live Firestore complaints if Neo4j hasn't responded yet
  const effectiveGraph = useMemo(() => {
    if (graph && graph.nodes.length > 0) return graph;
    const nodeMap = new Map<string, Neo4jGraphNode>();
    const edgeMap = new Map<string, Neo4jGraphEdge>();
    const pushEdge = (edge: Neo4jGraphEdge) => {
      if (!edgeMap.has(edge.id)) edgeMap.set(edge.id, edge);
    };
    for (const c of complaints) {
      const vId = `victim:${c.victimName.toLowerCase()}`;
      const cId = `case:${c.id}`;
      const bId = `bank:${c.bankName}`;
      const iId = `ident:${c.suspectIdentifier.toLowerCase()}`;
      if (!nodeMap.has(vId)) nodeMap.set(vId, { id: vId, label: c.victimName, type: 'Victim', meta: { location: c.location } });
      if (!nodeMap.has(cId)) nodeMap.set(cId, { id: cId, label: c.id, type: 'Case', meta: { reportedAmount: c.reportedAmount, priority: c.priority } });
      if (!nodeMap.has(bId)) nodeMap.set(bId, { id: bId, label: c.bankName, type: 'Bank', meta: { short: c.bankShort } });
      if (c.suspectIdentifier && !nodeMap.has(iId)) nodeMap.set(iId, { id: iId, label: c.suspectIdentifier, type: 'Identifier' });
      pushEdge({ id: `${vId}-FILED-${cId}`, source: vId, target: cId, type: 'FILED' });
      pushEdge({ id: `${cId}-BANK-${bId}`, source: cId, target: bId, type: 'VIA_BANK' });
      if (c.suspectIdentifier) {
        pushEdge({ id: `${bId}-ID-${iId}`, source: bId, target: iId, type: 'TO_IDENTIFIER' });
      }
    }
    const edges = [...edgeMap.values()];
    return {
      connected: false,
      nodes: [...nodeMap.values()],
      edges,
      clusters: [],
      stats: { nodeCount: nodeMap.size, edgeCount: edges.length },
    };
  }, [graph, complaints]);

  const [hiddenNodeTypes, setHiddenNodeTypes] = useState<Set<string>>(new Set());
  const [hiddenEdgeTypes, setHiddenEdgeTypes] = useState<Set<string>>(new Set());

  const maxAmount = useMemo(() => {
    let max = 100000;
    for (const n of effectiveGraph.nodes) {
      const amt = Number(n.meta?.reportedAmount || n.meta?.amount || 0);
      if (amt > max) max = amt;
    }
    return max;
  }, [effectiveGraph.nodes]);

  const [minAmountFilter, setMinAmountFilter] = useState(0);
  const [maxAmountFilter, setMaxAmountFilter] = useState<number | null>(null);
  const effectiveMax = maxAmountFilter ?? maxAmount;

  // Compute radial + force-inspired Linkurious-style node positions
  const { positionedNodes, positionedMap, degreeMap } = useMemo(() => {
    const cx = 440;
    const cy = 270;
    const deg = new Map<string, number>();
    for (const e of effectiveGraph.edges) {
      deg.set(e.source, (deg.get(e.source) || 0) + 1);
      deg.set(e.target, (deg.get(e.target) || 0) + 1);
    }

    const banks = effectiveGraph.nodes.filter((n) => n.type === 'Bank');
    const persons = effectiveGraph.nodes.filter((n) => n.type === 'Victim');
    const identifiers = effectiveGraph.nodes.filter((n) => n.type === 'Identifier');
    const secondaryHubs = effectiveGraph.nodes.filter(
      (n) => n.type === 'Transaction' || n.type === 'Case' || n.type === 'Document'
    );

    const list: PositionedNode[] = [];
    const map = new Map<string, PositionedNode>();

    const placeRing = (
      items: Neo4jGraphNode[],
      rx: number,
      ry: number,
      offsetAngle: number
    ) => {
      items.forEach((item, idx) => {
        const angle = offsetAngle + (idx / Math.max(items.length, 1)) * Math.PI * 2;
        const x = cx + Math.cos(angle) * rx;
        const y = cy + Math.sin(angle) * ry;
        const amt = Number(item.meta?.reportedAmount || item.meta?.amount || 0);
        const caseIdRef =
          item.type === 'Case'
            ? item.label
            : complaints.find(
                (c) =>
                  c.victimName.toLowerCase() === item.label.toLowerCase() ||
                  c.bankName.toLowerCase() === item.label.toLowerCase() ||
                  c.suspectIdentifier.toLowerCase() === item.label.toLowerCase()
              )?.id;
        const p: PositionedNode = {
          ...item,
          x,
          y,
          degree: deg.get(item.id) || 1,
          amount: amt,
          caseIdRef,
        };
        list.push(p);
        map.set(item.id, p);
      });
    };

    // Core cluster: shared mule Identifiers at center, Transactions/Cases/Docs around them
    if (identifiers.length === 1) {
      const item = identifiers[0];
      const p: PositionedNode = {
        ...item,
        x: cx,
        y: cy,
        degree: deg.get(item.id) || 1,
        amount: Number(item.meta?.reportedAmount || item.meta?.amount || 0),
        caseIdRef: undefined,
      };
      list.push(p);
      map.set(item.id, p);
    } else {
      placeRing(identifiers, 58, 44, 0.3);
    }

    placeRing(secondaryHubs, 122, 86, 0.75);

    // Middle ring: BankAccounts
    placeRing(banks, 225, 155, -0.65);

    // Outer ring: Persons (Victims)
    placeRing(persons, 348, 212, -0.35);

    return { positionedNodes: list, positionedMap: map, degreeMap: deg };
  }, [effectiveGraph, complaints]);

  const edgeTypeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of effectiveGraph.edges) {
      counts.set(e.type, (counts.get(e.type) || 0) + 1);
    }
    return counts;
  }, [effectiveGraph.edges]);

  const nodeTypeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of effectiveGraph.nodes) {
      counts.set(n.type, (counts.get(n.type) || 0) + 1);
    }
    return counts;
  }, [effectiveGraph.nodes]);

  const visibleNodes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return positionedNodes.filter((n) => {
      if (hiddenNodeTypes.has(n.type)) return false;
      if (n.amount > 0 && (n.amount < minAmountFilter || n.amount > effectiveMax)) {
        return false;
      }
      if (q && !n.label.toLowerCase().includes(q) && !n.type.toLowerCase().includes(q)) {
        // Keep connected neighbors dim instead of hiding everything if search is active
        return true;
      }
      return true;
    });
  }, [positionedNodes, hiddenNodeTypes, minAmountFilter, effectiveMax, searchTerm]);

  const visibleNodeSet = useMemo(() => new Set(visibleNodes.map((n) => n.id)), [visibleNodes]);

  const visibleEdges = useMemo(() => {
    return effectiveGraph.edges.filter((e) => {
      if (hiddenEdgeTypes.has(e.type)) return false;
      if (!visibleNodeSet.has(e.source) || !visibleNodeSet.has(e.target)) return false;
      return true;
    });
  }, [effectiveGraph.edges, hiddenEdgeTypes, visibleNodeSet]);

  // Histogram buckets for transaction amounts
  const histogramBuckets = useMemo(() => {
    const buckets = [0, 0, 0, 0, 0, 0, 0, 0];
    const cap = Math.max(maxAmount, 1);
    for (const n of positionedNodes) {
      if (n.amount <= 0) continue;
      const idx = Math.min(7, Math.floor((n.amount / cap) * 7.99));
      buckets[idx] += 1;
    }
    const maxCount = Math.max(1, ...buckets);
    return buckets.map((count) => Math.max(count > 0 ? 18 : 6, Math.round((count / maxCount) * 100)));
  }, [positionedNodes, maxAmount]);

  const activeFocusId = hoveredId || selectedNodeId;
  const searchLower = searchTerm.trim().toLowerCase();

  // Semantic zoom level: <0.85 Pattern Aggregate | 0.85..1.34 Network Overview | >=1.35 Forensic Detail
  const zoomMode: 'aggregate' | 'network' | 'forensic' =
    zoom < 0.85 ? 'aggregate' : zoom >= 1.35 ? 'forensic' : 'network';

  const effectiveCampaigns = useMemo<CampaignPattern[]>(() => {
    if (campaigns && campaigns.length > 0) return campaigns;
    if (graph?.campaigns && graph.campaigns.length > 0) return graph.campaigns;
    const byIdent = new Map<string, ComplaintRecord[]>();
    for (const c of complaints) {
      const k = (c.suspectIdentifier || c.id).trim().toLowerCase();
      byIdent.set(k, [...(byIdent.get(k) || []), c]);
    }
    let idx = 1;
    return [...byIdent.entries()].map(([k, items]) => {
      const banks = [...new Set(items.map((x) => x.bankName).filter(Boolean))];
      const totalExposure = items.reduce((s, x) => s + x.reportedAmount, 0);
      const frozenAmount = items.reduce((s, x) => s + x.frozenAmount, 0);
      return {
        id: `CAMP-${String(idx++).padStart(2, '0')}`,
        title:
          items.length >= 2
            ? `${items[0].suspectIdentifier || k} Syndicate`
            : `${items[0].fraudType} · ${items[0].suspectIdentifier || k}`,
        patternType: items.length >= 2 ? 'SHARED_MULE_HUB' : 'SINGLE_INCIDENT_LEAD',
        patternLabel:
          items.length >= 2 ? 'Shared Mule Beneficiary Ring' : 'Direct Beneficiary Lead',
        severity: items.length >= 2 ? 'High' : 'Elevated',
        confidenceScore: Math.min(96, 65 + items.length * 10),
        totalExposure,
        frozenAmount,
        caseCount: items.length,
        caseIds: items.map((x) => x.id),
        victimCount: new Set(items.map((x) => x.victimName)).size,
        bankChain: banks,
        sharedIdentifiers: [items[0].suspectIdentifier || k],
        nodeIds: [
          `ident:${k}`,
          ...items.map((x) => `case:${x.id}`),
          ...banks.map((b) => `bank:${b}`),
        ],
        edgeIds: [],
        summary: `${items.length} case(s) via ${items[0].suspectIdentifier || k}.`,
      };
    });
  }, [campaigns, graph?.campaigns, complaints]);

  const activeCampaignObj = useMemo(
    () => effectiveCampaigns.find((c) => c.id === activeCampaignId) || null,
    [effectiveCampaigns, activeCampaignId]
  );
  const campaignNodeSet = useMemo(
    () => new Set(activeCampaignObj?.nodeIds || []),
    [activeCampaignObj]
  );
  const campaignEdgeSet = useMemo(
    () => new Set(activeCampaignObj?.edgeIds || []),
    [activeCampaignObj]
  );

  // Macro aggregate layout for Pattern Aggregate view (when zoomed out < 0.85)
  const macroCampaigns = useMemo(() => {
    const cx = 440;
    const cy = 270;
    const count = effectiveCampaigns.length;
    const positioned = effectiveCampaigns.map((camp, idx) => {
      if (count === 1) return { ...camp, x: cx, y: cy };
      const angle = -0.45 + (idx / Math.max(count, 1)) * Math.PI * 2;
      const rx = count <= 2 ? 210 : 255;
      const ry = count <= 2 ? 0 : 145;
      return {
        ...camp,
        x: cx + Math.cos(angle) * rx,
        y: cy + Math.sin(angle) * ry,
      };
    });
    const bridges: Array<{
      id: string;
      source: typeof positioned[number];
      target: typeof positioned[number];
      sharedLabel: string;
    }> = [];
    for (let i = 0; i < positioned.length; i++) {
      for (let j = i + 1; j < positioned.length; j++) {
        const a = positioned[i];
        const b = positioned[j];
        const sharedBanks = a.bankChain.filter((bk) => b.bankChain.includes(bk));
        const sharedCases = a.caseIds.filter((cid) => b.caseIds.includes(cid));
        if (sharedBanks.length > 0 || sharedCases.length > 0) {
          bridges.push({
            id: `${a.id}<->${b.id}`,
            source: a,
            target: b,
            sharedLabel:
              sharedCases.length > 0
                ? `${sharedCases.length} overlapping case(s)`
                : `Shared ${sharedBanks[0]}`,
          });
        }
      }
    }
    return { positioned, bridges };
  }, [effectiveCampaigns]);

  const toggleNodeType = (type: string) => {
    setHiddenNodeTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  };

  const toggleEdgeType = (type: string) => {
    setHiddenEdgeTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  };

  const resetAllFilters = () => {
    setHiddenNodeTypes(new Set());
    setHiddenEdgeTypes(new Set());
    setMinAmountFilter(0);
    setMaxAmountFilter(null);
    setSearchTerm('');
    setSelectedNodeId(null);
  };

  const selectedNode = selectedNodeId ? positionedMap.get(selectedNodeId) || null : null;

  return (
    <div
      className={`rounded-md border overflow-hidden flex flex-col ${
        isDark
          ? 'bg-[#111317] border-white/12 text-white'
          : 'bg-[#f8fafc] border-black/12 text-[#0f172a]'
      }`}
    >
      {/* Top Linkurious-Style Graph Toolbar */}
      <div
        className={`px-3 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 ${
          isDark ? 'bg-[#171920] border-white/10' : 'bg-white border-black/10'
        }`}
      >
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <span className="material-symbols-outlined text-[18px] opacity-60">
            search
          </span>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search BankAccount, Person, UPI handle, or Case..."
            className={`w-full max-w-sm text-xs px-2.5 py-1.5 rounded border focus:outline-none ${
              isDark
                ? 'bg-[#0c0e12] border-white/15 text-white placeholder:text-white/40'
                : 'bg-slate-50 border-black/15 text-slate-900 placeholder:text-slate-400'
            }`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Semantic Zoom Level Switcher */}
          <div
            className={`inline-flex items-center rounded border p-0.5 text-[11px] font-medium ${
              isDark ? 'border-white/15 bg-[#0c0e12]' : 'border-black/15 bg-slate-100'
            }`}
            role="group"
            aria-label="Graph zoom detail level"
          >
            <button
              type="button"
              onClick={() => {
                setZoom(0.7);
                setPan({ x: 0, y: 0 });
              }}
              className={`px-2 py-1 rounded cursor-pointer transition-colors ${
                zoomMode === 'aggregate'
                  ? 'bg-blue-600 text-white'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              Patterns
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className={`px-2 py-1 rounded cursor-pointer transition-colors ${
                zoomMode === 'network'
                  ? 'bg-blue-600 text-white'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              Network
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1.45);
                setPan({ x: 0, y: 0 });
              }}
              className={`px-2 py-1 rounded cursor-pointer transition-colors ${
                zoomMode === 'forensic'
                  ? 'bg-blue-600 text-white'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              Forensic
            </button>
          </div>

          {onRefreshGraph && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={onRefreshGraph}
              className={`px-2.5 py-1 rounded border text-xs font-medium cursor-pointer disabled:opacity-50 ${
                isDark
                  ? 'border-white/15 bg-white/5 hover:bg-white/10'
                  : 'border-black/15 bg-slate-100 hover:bg-slate-200'
              }`}
            >
              {isSyncing ? 'Syncing…' : 'Sync Network'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowFilters((s) => !s)}
            className={`px-2.5 py-1 rounded border text-xs font-medium flex items-center gap-1 cursor-pointer ${
              showFilters
                ? 'bg-blue-600 text-white border-blue-600'
                : isDark
                  ? 'border-white/15 bg-white/5'
                  : 'border-black/15 bg-slate-100'
            }`}
          >
            <span className="material-symbols-outlined text-[15px]">tune</span>
            <span>Filters</span>
          </button>
        </div>
      </div>

      {/* Main Split Canvas + Right Filter Drawer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[560px]">
        {/* Graph Viewport */}
        <div
          ref={viewportRef}
          className={`${showFilters ? 'lg:col-span-9' : 'lg:col-span-12'} relative overflow-hidden select-none ${
            isDark ? 'bg-[#0b0d11]' : 'bg-white'
          }`}
          onMouseDown={(e) => {
            if ((e.target as HTMLElement).closest('g[data-node]')) return;
            dragRef.current = {
              active: true,
              sx: e.clientX,
              sy: e.clientY,
              px: pan.x,
              py: pan.y,
            };
          }}
          onMouseMove={(e) => {
            if (!dragRef.current.active) return;
            setPan({
              x: dragRef.current.px + (e.clientX - dragRef.current.sx),
              y: dragRef.current.py + (e.clientY - dragRef.current.sy),
            });
          }}
          onMouseUp={() => {
            dragRef.current.active = false;
          }}
          onMouseLeave={() => {
            dragRef.current.active = false;
          }}
        >
          <svg
            viewBox="0 0 880 540"
            role="img"
            aria-label="Interactive Money Mule Network Graph"
            className="w-full h-[560px] cursor-grab active:cursor-grabbing"
          >
            <defs>
              <marker
                id="arrow-red"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#dc2626" />
              </marker>
              <marker
                id="arrow-slate"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill={isDark ? '#64748b' : '#94a3b8'} />
              </marker>
            </defs>

            {zoomMode === 'aggregate' ? (
              /* Semantic Zoom-Out View: Aggregate Campaign Patterns Meta-Graph */
              <g transform={`translate(${pan.x} ${pan.y})`}>
                {macroCampaigns.bridges.map((br) => (
                  <g key={br.id}>
                    <line
                      x1={br.source.x}
                      y1={br.source.y}
                      x2={br.target.x}
                      y2={br.target.y}
                      stroke="#dc2626"
                      strokeWidth={2.2}
                      strokeDasharray="6 4"
                      strokeOpacity={0.65}
                    />
                    <g
                      transform={`translate(${(br.source.x + br.target.x) / 2}, ${(br.source.y + br.target.y) / 2})`}
                    >
                      <rect
                        x={-54}
                        y={-10}
                        width={108}
                        height={18}
                        rx={4}
                        fill={isDark ? '#171920' : '#ffffff'}
                        stroke="#dc2626"
                        strokeOpacity={0.5}
                      />
                      <text
                        y={3}
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="600"
                        fill={isDark ? '#fca5a5' : '#b91c1c'}
                      >
                        {br.sharedLabel}
                      </text>
                    </g>
                  </g>
                ))}

                {macroCampaigns.positioned.map((camp) => {
                  const isCampSelected = activeCampaignId === camp.id;
                  const ringColor =
                    camp.severity === 'Critical'
                      ? '#dc2626'
                      : camp.severity === 'High'
                        ? '#ea580c'
                        : '#2563eb';
                  const subBankLine =
                    camp.bankChain.slice(0, 2).join(' → ') +
                    (camp.bankChain.length > 2 ? ` +${camp.bankChain.length - 2}` : '');

                  return (
                    <g
                      key={camp.id}
                      data-node="true"
                      transform={`translate(${camp.x}, ${camp.y})`}
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectCampaign?.(isCampSelected ? null : camp.id);
                        setZoom(1.05);
                        setPan({ x: 0, y: 0 });
                        if (camp.caseIds[0]) onSelectCase(camp.caseIds[0]);
                      }}
                    >
                      {isCampSelected && (
                        <circle
                          r={78}
                          fill="none"
                          stroke={ringColor}
                          strokeWidth={3}
                          strokeOpacity={0.5}
                        />
                      )}
                      <circle
                        r={68}
                        fill={isDark ? '#171920' : '#ffffff'}
                        stroke={ringColor}
                        strokeWidth={3.5}
                      />
                      <circle r={58} fill={ringColor} fillOpacity={isDark ? 0.16 : 0.08} />
                      <text
                        y={-26}
                        textAnchor="middle"
                        fontSize="8"
                        fontWeight="700"
                        fill={ringColor}
                      >
                        {camp.patternLabel.toUpperCase().slice(0, 18)}
                      </text>
                      <text
                        y={-6}
                        textAnchor="middle"
                        fontSize="11.5"
                        fontWeight="700"
                        fill={isDark ? '#f8fafc' : '#0f172a'}
                      >
                        {camp.caseCount} {camp.caseCount === 1 ? 'Case' : 'Cases'} · {formatINR(camp.totalExposure)}
                      </text>
                      <text
                        y={12}
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="600"
                        fill={isDark ? '#cbd5e1' : '#334155'}
                      >
                        {camp.sharedIdentifiers[0]?.slice(0, 20) || camp.id}
                      </text>
                      <text
                        y={28}
                        textAnchor="middle"
                        fontSize="8.5"
                        fill={isDark ? '#94a3b8' : '#64748b'}
                      >
                        {subBankLine || `${camp.victimCount} Victim(s)`}
                      </text>
                      {/* Confidence badge */}
                      <circle
                        cx={50}
                        cy={-46}
                        r={14}
                        fill={ringColor}
                        stroke="#ffffff"
                        strokeWidth={1.5}
                      />
                      <text
                        x={50}
                        y={-42.5}
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="700"
                        fill="#ffffff"
                      >
                        {camp.confidenceScore}%
                      </text>
                    </g>
                  );
                })}
              </g>
            ) : (
            <g transform={`translate(${440 + pan.x} ${270 + pan.y}) scale(${zoom}) translate(-440 -270)`}>
              {/* Curved Bezier Edges */}
              {visibleEdges.map((edge, idx) => {
                const s = positionedMap.get(edge.source);
                const t = positionedMap.get(edge.target);
                if (!s || !t) return null;
                const mx = (s.x + t.x) / 2;
                const my = (s.y + t.y) / 2;
                const dx = t.x - s.x;
                const dy = t.y - s.y;
                const curveOffset = ((idx % 3) - 1) * 26 + 18;
                const len = Math.hypot(dx, dy) || 1;
                const cx = mx - (dy / len) * curveOffset;
                const cy = my + (dx / len) * curveOffset;
                const isRiskEdge =
                  edge.type === 'ONWARD_HOP' ||
                  edge.type === 'TO_IDENTIFIER' ||
                  edge.type === 'MENTIONS_IDENTIFIER';
                const inCampaign =
                  campaignEdgeSet.size === 0 || campaignEdgeSet.has(edge.id);
                const isFocused =
                  inCampaign &&
                  (!activeFocusId ||
                    edge.source === activeFocusId ||
                    edge.target === activeFocusId);
                return (
                  <g key={edge.id}>
                    <path
                      d={`M ${s.x} ${s.y} Q ${cx} ${cy} ${t.x} ${t.y}`}
                      fill="none"
                      stroke={
                        isRiskEdge
                          ? '#dc2626'
                          : isDark
                            ? '#64748b'
                            : '#94a3b8'
                      }
                      strokeWidth={isRiskEdge ? 1.8 : 1.2}
                      strokeOpacity={isFocused ? (isRiskEdge ? 0.85 : 0.6) : 0.12}
                      markerEnd={isRiskEdge ? 'url(#arrow-red)' : 'url(#arrow-slate)'}
                    />
                    {zoomMode === 'forensic' && isFocused && (
                      <text
                        x={(s.x + 2 * cx + t.x) / 4}
                        y={(s.y + 2 * cy + t.y) / 4 - 3}
                        textAnchor="middle"
                        fontSize="7"
                        fontWeight="600"
                        fill={isRiskEdge ? '#f87171' : isDark ? '#94a3b8' : '#475569'}
                      >
                        {EDGE_DISPLAY_LABELS[edge.type] || edge.type}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Nodes */}
              {visibleNodes.map((node) => {
                const isBank = node.type === 'Bank';
                const isPerson = node.type === 'Victim';
                const isHub = !isBank && !isPerson;
                const isSelected =
                  node.id === selectedNodeId ||
                  (node.caseIdRef && node.caseIdRef === selectedCaseId);
                const inCampaign =
                  campaignNodeSet.size === 0 || campaignNodeSet.has(node.id);
                const matchesSearch =
                  (!searchLower ||
                    node.label.toLowerCase().includes(searchLower) ||
                    node.type.toLowerCase().includes(searchLower)) &&
                  inCampaign;
                const radius = isBank ? 21 : isPerson ? 12 : zoomMode === 'forensic' ? 11 : 9;
                const degree = degreeMap.get(node.id) || node.degree;

                return (
                  <g
                    key={node.id}
                    data-node="true"
                    transform={`translate(${node.x}, ${node.y})`}
                    className="cursor-pointer"
                    opacity={matchesSearch ? 1 : 0.25}
                    onMouseEnter={() => setHoveredId(node.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedNodeId(node.id);
                      if (node.caseIdRef) {
                        onSelectCase(node.caseIdRef);
                      }
                    }}
                  >
                    {/* Outer selection halo */}
                    {(isSelected || hoveredId === node.id) && (
                      <circle
                        r={radius + 6}
                        fill="none"
                        stroke={isBank ? '#dc2626' : '#3b82f6'}
                        strokeWidth={2}
                        strokeOpacity={0.75}
                      />
                    )}

                    {/* Node circle */}
                    {isBank ? (
                      <>
                        <circle
                          r={radius + 2}
                          fill={isDark ? '#1e293b' : '#ffffff'}
                          stroke="#b91c1c"
                          strokeWidth={2.5}
                        />
                        <circle r={radius - 2} fill="#991b1b" />
                        {/* Bank pillar icon */}
                        <path
                          d="M -7 5 L 7 5 L 7 7 L -7 7 Z M -6 4 L -6 -1 L -4 -1 L -4 4 Z M -1 4 L -1 -1 L 1 -1 L 1 4 Z M 4 4 L 4 -1 L 6 -1 L 6 4 Z M -8 -2 L 0 -7 L 8 -2 Z"
                          fill="#ffffff"
                        />
                        {/* Degree badge */}
                        <circle cx={radius - 2} cy={-radius + 2} r={8} fill="#7f1d1d" stroke="#ffffff" strokeWidth={1.2} />
                        <text
                          x={radius - 2}
                          y={-radius + 5}
                          textAnchor="middle"
                          fontSize="8.5"
                          fontWeight="700"
                          fill="#ffffff"
                        >
                          {degree}
                        </text>
                      </>
                    ) : isPerson ? (
                      <>
                        <circle
                          r={radius}
                          fill="#84a91c"
                          stroke="#ffffff"
                          strokeWidth={1.5}
                        />
                        <circle cx={0} cy={-2.5} r={2.5} fill="#ffffff" />
                        <path
                          d="M -4.5 5.5 C -4.5 2.5, 4.5 2.5, 4.5 5.5"
                          fill="#ffffff"
                        />
                      </>
                    ) : (
                      <circle
                        r={radius}
                        fill={node.type === 'Identifier' ? '#ea580c' : node.type === 'Document' ? '#0284c7' : '#f59e0b'}
                        stroke="#ffffff"
                        strokeWidth={1.5}
                      />
                    )}

                    {/* Clean Node Label (Linkurious-style: persistent for BankAccounts & Persons; in Forensic zoom >=1.35x expands ALL node labels & amounts!) */}
                    {(isBank ||
                      isPerson ||
                      zoomMode === 'forensic' ||
                      isSelected ||
                      hoveredId === node.id ||
                      (searchLower.length > 0 && matchesSearch)) && (
                      <g transform={`translate(0, ${radius + 14})`}>
                        <rect
                          x={-Math.min(78, Math.max(36, node.label.length * 3.4))}
                          y={-9}
                          width={Math.min(156, Math.max(72, node.label.length * 6.8))}
                          height={zoomMode === 'forensic' && node.amount > 0 ? 25 : 15}
                          rx={3}
                          fill={isDark ? 'rgba(15, 23, 42, 0.9)' : 'rgba(255, 255, 255, 0.94)'}
                          stroke={isDark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.1)'}
                        />
                        <text
                          y={1.5}
                          textAnchor="middle"
                          fontSize={isHub ? '8' : '9.5'}
                          fontWeight={isBank ? '700' : '600'}
                          fill={isDark ? '#f8fafc' : '#0f172a'}
                        >
                          {node.label.length > 20 ? node.label.slice(0, 18) + '…' : node.label}
                        </text>
                        {zoomMode === 'forensic' && node.amount > 0 && (
                          <text
                            y={11.5}
                            textAnchor="middle"
                            fontSize="7.5"
                            fontWeight="700"
                            fill="#3b82f6"
                          >
                            {formatINR(node.amount)}
                          </text>
                        )}
                      </g>
                    )}
                  </g>
                );
              })}
            </g>
            )}
          </svg>

          {/* Bottom-left semantic zoom & status indicator + Bottom-right zoom controls */}
          <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-2 pointer-events-none">
            <span
              className={`px-2.5 py-1 rounded border text-[11px] font-medium shadow-sm ${
                isDark
                  ? 'bg-[#171920]/95 border-white/15 text-white/90'
                  : 'bg-white/95 border-black/15 text-slate-700'
              }`}
            >
              {zoomMode === 'aggregate'
                ? `Pattern Aggregate (${Math.round(zoom * 100)}%) · ${effectiveCampaigns.length} Campaigns`
                : zoomMode === 'forensic'
                  ? `Forensic Detail (${Math.round(zoom * 100)}%)`
                  : `Network Overview (${Math.round(zoom * 100)}%)`}
            </span>
            <span
              className={`px-2.5 py-1 rounded border text-[11px] font-medium shadow-sm flex items-center gap-1 ${
                isDark
                  ? 'bg-[#171920]/95 border-white/15 text-emerald-400'
                  : 'bg-white/95 border-black/15 text-emerald-700'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Live sync ON
            </span>
          </div>

          <div
            className={`absolute bottom-3 right-3 flex items-center rounded border shadow-sm overflow-hidden ${
              isDark
                ? 'bg-[#171920]/95 border-white/15 text-white'
                : 'bg-white/95 border-black/15 text-slate-800'
            }`}
          >
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))}
              className="px-2.5 py-1 text-sm font-bold hover:bg-black/10 cursor-pointer"
            >
              −
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => setZoom((z) => Math.min(2.2, +(z + 0.15).toFixed(2)))}
              className="px-2.5 py-1 text-sm font-bold hover:bg-black/10 cursor-pointer border-x border-inherit"
            >
              +
            </button>
            <button
              type="button"
              aria-label="Recenter graph"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className="px-2.5 py-1 text-xs font-medium hover:bg-black/10 cursor-pointer"
            >
              ⌖
            </button>
          </div>

          {/* Selected Node Floating Info Bar */}
          {selectedNode && (
            <div
              className={`absolute top-3 left-3 max-w-xs rounded border px-3 py-2 text-xs shadow-md ${
                isDark
                  ? 'bg-[#171920]/95 border-white/15 text-white'
                  : 'bg-white/95 border-black/15 text-slate-900'
              }`}
            >
              <div className="font-semibold flex items-center justify-between gap-2">
                <span>
                  {NODE_TYPE_LABELS[selectedNode.type]} · {selectedNode.label}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(null)}
                  className="opacity-60 hover:opacity-100 cursor-pointer"
                >
                  ✕
                </button>
              </div>
              {selectedNode.amount > 0 && (
                <div className="font-mono text-[11px] opacity-80 mt-0.5">
                  Amount: {formatINR(selectedNode.amount)}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right-Hand FILTERS Panel */}
        {showFilters && (
          <aside
            className={`lg:col-span-3 border-t lg:border-t-0 lg:border-l flex flex-col ${
              isDark ? 'bg-[#171920] border-white/10' : 'bg-white border-black/10'
            }`}
          >
            <div className="px-4 py-3 border-b border-inherit flex items-center justify-between">
              <span className="text-xs font-bold tracking-wider uppercase">
                Filters
              </span>
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-2.5 py-1 rounded border border-inherit text-[11px] font-medium hover:border-blue-500 cursor-pointer"
              >
                Reset filters
              </button>
            </div>

            <div className="grid grid-cols-2 border-b border-inherit text-xs font-medium">
              <button
                type="button"
                onClick={() => setFilterTab('nodes')}
                className={`py-2.5 border-b-2 cursor-pointer ${
                  filterTab === 'nodes'
                    ? 'border-blue-600 text-blue-500'
                    : 'border-transparent opacity-65 hover:opacity-100'
                }`}
              >
                Nodes ({visibleNodes.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab('edges')}
                className={`py-2.5 border-b-2 cursor-pointer ${
                  filterTab === 'edges'
                    ? 'border-blue-600 text-blue-500'
                    : 'border-transparent opacity-65 hover:opacity-100'
                }`}
              >
                Edges ({visibleEdges.length})
              </button>
            </div>

            <div className="p-4 flex flex-col gap-3 text-xs overflow-y-auto max-h-[340px]">
              {filterTab === 'edges' ? (
                <>
                  {Array.from(edgeTypeCounts.entries()).map(([type, count]) => {
                    const enabled = !hiddenEdgeTypes.has(type);
                    return (
                      <label
                        key={type}
                        className="flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="font-mono text-[11px] truncate">
                          {EDGE_DISPLAY_LABELS[type] || type}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="opacity-65 tabular-nums">{count}</span>
                          <input
                            type="checkbox"
                            checked={enabled}
                            onChange={() => toggleEdgeType(type)}
                            className="accent-blue-600 w-4 h-4 cursor-pointer"
                          />
                        </div>
                      </label>
                    );
                  })}

                  {/* Transaction Amount Histogram & Bounds */}
                  <div className="pt-3 mt-1 border-t border-inherit flex flex-col gap-2">
                    <span className="font-semibold text-[11px] uppercase tracking-wider opacity-75">
                      Transaction Amount (INR)
                    </span>
                    <div className="h-14 flex items-end gap-1 px-1 pt-2 border-b border-inherit">
                      {histogramBuckets.map((pct, i) => (
                        <div
                          key={i}
                          style={{ height: `${pct}%` }}
                          className="flex-1 bg-blue-500/80 rounded-t-sm"
                        />
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] opacity-70">Lower bound</span>
                        <input
                          type="number"
                          min={0}
                          value={minAmountFilter}
                          onChange={(e) => setMinAmountFilter(Math.max(0, Number(e.target.value) || 0))}
                          className={`rounded border px-2 py-1 text-xs font-mono ${
                            isDark
                              ? 'bg-[#0c0e12] border-white/15 text-white'
                              : 'bg-slate-50 border-black/15 text-slate-900'
                          }`}
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] opacity-70">Upper bound</span>
                        <input
                          type="number"
                          min={0}
                          value={effectiveMax}
                          onChange={(e) => setMaxAmountFilter(Math.max(0, Number(e.target.value) || 0))}
                          className={`rounded border px-2 py-1 text-xs font-mono ${
                            isDark
                              ? 'bg-[#0c0e12] border-white/15 text-white'
                              : 'bg-slate-50 border-black/15 text-slate-900'
                          }`}
                        />
                      </label>
                    </div>
                    <div className="flex items-center justify-between pt-1 text-[11px]">
                      <span className="text-blue-500 font-bold text-sm tabular-nums">
                        {visibleEdges.length}
                      </span>
                      <span className="opacity-70">Valid active links</span>
                    </div>
                  </div>
                </>
              ) : (
                Array.from(nodeTypeCounts.entries()).map(([type, count]) => {
                  const enabled = !hiddenNodeTypes.has(type);
                  return (
                    <label
                      key={type}
                      className="flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="font-medium text-xs">
                        {NODE_TYPE_LABELS[type as Neo4jGraphNode['type']] || type}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="opacity-65 tabular-nums">{count}</span>
                        <input
                          type="checkbox"
                          checked={enabled}
                          onChange={() => toggleNodeType(type)}
                          className="accent-blue-600 w-4 h-4 cursor-pointer"
                        />
                      </div>
                    </label>
                  );
                })
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
