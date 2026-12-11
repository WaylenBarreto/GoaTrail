import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { FRAUD_NETWORK_CLUSTERS } from '../data/initialData';
import { ComplaintRecord, PortalView } from '../types/cybershield';
import { formatINR } from '../utils/crypto';
import {
  EASE_EXIT,
  EASE_SETTLE,
  LIST_ITEM_ANIMATE,
  SPRING_INDICATOR,
} from '../utils/motion';
import { SilkShaderCanvas } from './SilkShaderCanvas';
import { SpecularButton } from './SpecularButton';

interface InvestigatorPortalViewProps {
  complaints: ComplaintRecord[];
  onNavigatePortal: (portal: PortalView, caseId?: string) => void;
  onOpenLogin: () => void;
  onUpdatePriority: (
    caseId: string,
    priority: 'High' | 'Medium' | 'Standard'
  ) => void;
  onDispatchBankDirective: (caseId: string, note: string) => void;
}

type PriorityFilter = 'All' | 'High' | 'Medium' | 'Standard';

export function InvestigatorPortalView({
  complaints,
  onNavigatePortal,
  onOpenLogin,
  onUpdatePriority,
  onDispatchBankDirective,
}: InvestigatorPortalViewProps) {
  const [selectedId, setSelectedId] = useState(
    complaints[0]?.id ?? 'CS-2026-00142'
  );
  const selected =
    complaints.find((c) => c.id === selectedId) ?? complaints[0];

  const [activeNav, setActiveNav] = useState<'queue' | 'graph'>('queue');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('All');
  const [activeClusterId, setActiveClusterId] = useState<string | null>(null);
  const [directiveNote, setDirectiveNote] = useState('');
  const [dispatchFeedback, setDispatchFeedback] = useState<string | null>(null);

  const filteredComplaints = useMemo(() => {
    if (priorityFilter === 'All') {
      return complaints;
    }
    return complaints.filter((c) => c.priority === priorityFilter);
  }, [complaints, priorityFilter]);

  const highPriorityCount = complaints.filter(
    (c) => c.priority === 'High'
  ).length;
  const totalEvidenceCount = complaints.reduce(
    (sum, c) => sum + c.evidence.length,
    0
  );
  const totalExposure = complaints.reduce(
    (sum, c) => sum + c.reportedAmount,
    0
  );

  const activeCluster = useMemo(
    () =>
      activeClusterId
        ? FRAUD_NETWORK_CLUSTERS.find((cl) => cl.id === activeClusterId) ?? null
        : null,
    [activeClusterId]
  );

  // Build deterministic node coordinates for up to 4 visible graph complaints
  const graphCases = useMemo(() => complaints.slice(0, 4), [complaints]);

  const scrollToSection = (tab: 'queue' | 'graph', elementId: string) => {
    setActiveNav(tab);
    const el = document.getElementById(elementId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSelectCase = (caseId: string) => {
    setSelectedId(caseId);
    setDispatchFeedback(null);
  };

  const handleToggleCluster = (clusterId: string) => {
    if (activeClusterId === clusterId) {
      setActiveClusterId(null);
      return;
    }
    setActiveClusterId(clusterId);
    const cl = FRAUD_NETWORK_CLUSTERS.find((item) => item.id === clusterId);
    if (cl && cl.linkedCaseIds.length > 0) {
      handleSelectCase(cl.linkedCaseIds[0]);
    }
  };

  const handleDispatch = (e: React.FormEvent) => {
    e.preventDefault();
    const note =
      directiveNote.trim() ||
      `Priority lien & outbound hop trace directive issued for ${selected.bankName} ${selected.maskedAccount}.`;
    onDispatchBankDirective(selected.id, note);
    setDirectiveNote('');
    setDispatchFeedback(
      `Dispatched ${selected.bankRequestId} escalation to ${selected.bankName} nodal desk.`
    );
  };

  const isCaseHighlightedInGraph = (caseId: string) => {
    if (activeCluster) {
      return activeCluster.linkedCaseIds.includes(caseId);
    }
    return selected.id === caseId;
  };

  const isHopHighlighted = (hopId: 'SBI' | 'ICICI' | 'HDFC' | 'AXIS') => {
    if (activeCluster) {
      if (activeCluster.id === 'NET-GOA-01') {
        return hopId === 'HDFC' || hopId === 'SBI';
      }
      if (activeCluster.id === 'NET-GOA-02') {
        return hopId === 'SBI' || hopId === 'ICICI';
      }
    }
    if (selected.bankShort === 'HDFC') {
      return hopId === 'HDFC' || hopId === 'SBI';
    }
    if (selected.bankShort === 'SBI') {
      return hopId === 'SBI' || hopId === 'ICICI';
    }
    if (selected.bankShort === 'ICICI') {
      return hopId === 'ICICI';
    }
    if (selected.bankShort === 'Axis') {
      return hopId === 'AXIS';
    }
    return true;
  };

  return (
    <div className="min-h-screen relative flex flex-col bg-dark-surface text-dark-on-surface">
      <SilkShaderCanvas variant="fixed" />
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-dark-surface/60 pointer-events-none z-0"
      />

      <header className="sticky top-0 z-40 border-b border-dark-outline-variant bg-dark-surface/85 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 lg:h-16 flex items-center justify-between gap-3 sm:gap-gutter-md">
          <div className="flex items-center gap-gutter-md shrink-0">
            <button
              type="button"
              onClick={() => onNavigatePortal('landing')}
              className="flex items-center gap-gutter-sm rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dark-primary shrink-0 cursor-pointer"
            >
              <span className="inline-flex items-center justify-center w-9 h-9 rounded bg-dark-surface-container-high border border-dark-outline-variant text-dark-primary">
                <span
                  className="material-symbols-outlined text-title-lg"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  shield_lock
                </span>
              </span>
              <span className="font-headline text-title-md tracking-tight text-dark-on-surface whitespace-nowrap">
                GOATRAIL
              </span>
            </button>
          </div>

          <nav
            aria-label="Investigator portal navigation"
            className="hidden lg:flex items-center gap-3 xl:gap-5 shrink-0"
          >
            <button
              type="button"
              onClick={() => scrollToSection('queue', 'case-queue')}
              className={`relative font-label text-label-lg py-5 transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
                activeNav === 'queue'
                  ? 'text-dark-primary'
                  : 'text-dark-on-surface-variant hover:text-dark-on-surface'
              }`}
            >
              Case Queue
              {activeNav === 'queue' && (
                <motion.span
                  layoutId="investigator-active-tab"
                  transition={SPRING_INDICATOR}
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-dark-primary rounded-full"
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('graph', 'network-graph')}
              className={`relative font-label text-label-lg py-5 transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
                activeNav === 'graph'
                  ? 'text-dark-primary'
                  : 'text-dark-on-surface-variant hover:text-dark-on-surface'
              }`}
            >
              Network Graph
              {activeNav === 'graph' && (
                <motion.span
                  layoutId="investigator-active-tab"
                  transition={SPRING_INDICATOR}
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-dark-primary rounded-full"
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => onNavigatePortal('victim', selected.id)}
              className="font-label text-label-lg py-5 text-dark-on-surface-variant hover:text-dark-on-surface transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              Victim Portal
            </button>
            <button
              type="button"
              onClick={() => onNavigatePortal('bank')}
              className="font-label text-label-lg py-5 text-dark-on-surface-variant hover:text-dark-on-surface transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              Bank Portal
            </button>
            <button
              type="button"
              onClick={() => onNavigatePortal('admin')}
              className="font-label text-label-lg py-5 text-dark-on-surface-variant hover:text-dark-on-surface transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              Admin Portal
            </button>
          </nav>

          <div className="flex items-center gap-2 sm:gap-gutter-sm shrink-0">
            <div className="hidden xl:flex flex-col items-end mr-gutter-xs max-w-[165px] shrink-0">
              <span className="font-label text-label-lg text-dark-on-surface whitespace-nowrap truncate w-full text-right">
                Insp. R. Kulkarni
              </span>
              <span className="font-label text-label-sm text-dark-on-surface-variant whitespace-nowrap truncate w-full text-right">
                Panaji &amp; District Cells
              </span>
            </div>

            <SpecularButton
              size="sm"
              radius={8}
              tint="#ffffff"
              tintOpacity={0.06}
              textColor="#f5f5f5"
              lineColor="#ffffff"
              baseColor="#525252"
              intensity={1}
              idleIntensity={0.35}
              shineSize={10}
              shineFade={34}
              thickness={1.2}
              glow={1}
              followMouse
              proximity={250}
              onClick={onOpenLogin}
              title="Switch Portal"
              aria-label="Switch Portal"
              className="px-2.5 sm:px-gutter-md py-2 min-h-[44px] min-w-[44px] sm:min-h-10 whitespace-nowrap shrink-0"
            >
              <span
                className="material-symbols-outlined text-title-md"
                aria-hidden="true"
              >
                swap_horiz
              </span>
              <span className="hidden sm:inline">Switch Portal</span>
            </SpecularButton>

            <button
              type="button"
              onClick={() => onNavigatePortal('bank')}
              className="cs-btn-tactile inline-flex items-center justify-center gap-gutter-sm px-3 sm:px-gutter-md py-2 min-h-[44px] sm:min-h-10 rounded bg-dark-primary text-dark-on-primary font-label text-label-lg hover:bg-dark-primary-container hover:text-dark-on-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dark-primary whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="sm:hidden">Bank Desk</span>
              <span className="hidden sm:inline">Bank Desk View</span>
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-gutter-lg sm:py-gutter-xl flex flex-col gap-gutter-lg sm:gap-gutter-xl">
        {/* Page Header */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md border-b border-dark-outline-variant pb-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-mono text-mono-sm text-dark-on-surface-variant">
              POLICE INVESTIGATOR COMMAND
            </span>
            <h1 className="font-headline text-headline-md sm:text-headline-lg text-dark-on-surface">
              Case Triage, Fraud Network Graph &amp; Bank Directives
            </h1>
            <p className="font-body text-body-md text-dark-on-surface-variant max-w-prose">
              Assess Goa cyber cell complaints, trace multi-hop beneficiary
              accounts in the network graph, verify sealed victim evidence, and
              dispatch freeze requests to banking nodal desks.
            </p>
          </div>
        </section>

        {/* KPI Telemetry Strip */}
        <section
          aria-label="Investigation command summary"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-gutter-md"
        >
          <article className="cs-interactive-card rounded-md bg-dark-surface-container-low/90 border border-dark-outline-variant hover:border-dark-outline p-3.5 sm:p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              Active Case Queue
            </span>
            <span className="font-headline text-title-lg sm:text-headline-md text-dark-on-surface tabular-nums">
              {complaints.length}
            </span>
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              {highPriorityCount} high priority · {formatINR(totalExposure)}
            </span>
          </article>

          <article className="cs-interactive-card rounded-md bg-dark-surface-container-low/90 border border-dark-outline-variant hover:border-dark-outline p-3.5 sm:p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              Linked Network Clusters
            </span>
            <span className="font-headline text-title-lg sm:text-headline-md text-dark-primary tabular-nums">
              {FRAUD_NETWORK_CLUSTERS.length}
            </span>
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              Shared account &amp; UPI hops
            </span>
          </article>

          <article className="cs-interactive-card rounded-md bg-dark-surface-container-low/90 border border-dark-outline-variant hover:border-dark-outline p-3.5 sm:p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              Sealed Evidence Items
            </span>
            <span className="font-headline text-title-lg sm:text-headline-md text-dark-on-surface tabular-nums">
              {totalEvidenceCount}
            </span>
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              SHA-256 chain of custody
            </span>
          </article>

          <article className="cs-interactive-card rounded-md bg-dark-surface-container-low/90 border border-dark-outline-variant hover:border-dark-outline p-3.5 sm:p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              Median Triage SLA
            </span>
            <span className="font-headline text-title-lg sm:text-headline-md text-dark-on-surface tabular-nums">
              11m 40s
            </span>
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              Goa Cyber Cell benchmark
            </span>
          </article>
        </section>

        {/* Main 12-Column Command & Network Graph Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          {/* Left 7 Columns: Fraud Network Graph + Case Triage Table */}
          <section className="lg:col-span-7 flex flex-col gap-gutter-lg">
            {/* Interactive Fraud Network Graph */}
            <article
              id="network-graph"
              className="rounded-md bg-dark-surface-container-low/90 border border-dark-outline-variant p-4 sm:p-gutter-lg flex flex-col gap-gutter-md"
            >
              <header className="flex flex-wrap items-start justify-between gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <h2 className="font-title text-title-lg text-dark-on-surface">
                    Fraud Network Intelligence Graph
                  </h2>
                  <p className="font-body text-body-md text-dark-on-surface-variant">
                    Click any complaint node or network cluster to trace shared
                    UPI handles and beneficiary mule hops.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1 p-1 rounded bg-dark-surface-container border border-dark-outline-variant">
                  <button
                    type="button"
                    onClick={() => setActiveClusterId(null)}
                    className={`cs-btn-tactile px-2.5 py-1.5 min-h-[36px] rounded-sm font-mono text-mono-sm cursor-pointer ${
                      activeClusterId === null
                        ? 'bg-dark-primary text-dark-on-primary'
                        : 'text-dark-on-surface-variant hover:text-dark-on-surface'
                    }`}
                  >
                    ALL TRAILS
                  </button>
                  {FRAUD_NETWORK_CLUSTERS.map((cl) => (
                    <button
                      key={cl.id}
                      type="button"
                      onClick={() => handleToggleCluster(cl.id)}
                      className={`cs-btn-tactile px-2.5 py-1.5 min-h-[36px] rounded-sm font-mono text-mono-sm cursor-pointer ${
                        activeClusterId === cl.id
                          ? 'bg-dark-primary text-dark-on-primary'
                          : 'text-dark-on-surface-variant hover:text-dark-on-surface'
                      }`}
                    >
                      {cl.id}
                    </button>
                  ))}
                </div>
              </header>

              <p className="sm:hidden font-label text-label-sm text-dark-on-surface-variant">
                Swipe horizontally to inspect full hop graph
              </p>

              {/* Interactive SVG Topology Graph */}
              <div className="rounded bg-dark-surface-container-lowest border border-dark-outline-variant p-gutter-sm overflow-x-auto touch-pan-x">
                <svg
                  viewBox="0 0 720 300"
                  role="img"
                  aria-label="Fraud network topology connecting complaints, suspect handles, and beneficiary bank accounts"
                  className="w-full min-w-[540px] h-auto select-none"
                >
                  {/* Column Legend Labels */}
                  <text
                    x="18"
                    y="22"
                    fill="#71717A"
                    fontSize="10"
                    fontFamily="Spline Sans Mono, monospace"
                  >
                    COMPLAINTS (VICTIM INTAKE)
                  </text>
                  <text
                    x="275"
                    y="22"
                    fill="#71717A"
                    fontSize="10"
                    fontFamily="Spline Sans Mono, monospace"
                  >
                    SUSPECT IDENTIFIER
                  </text>
                  <text
                    x="530"
                    y="22"
                    fill="#71717A"
                    fontSize="10"
                    fontFamily="Spline Sans Mono, monospace"
                  >
                    BENEFICIARY / HOP ACCOUNT
                  </text>

                  {/* Edges: Complaint -> Suspect Identifier */}
                  {graphCases.map((c, idx) => {
                    const y = 62 + idx * 64;
                    const active = isCaseHighlightedInGraph(c.id);
                    return (
                      <path
                        key={`edge-cs-${c.id}`}
                        d={`M 186 ${y} C 228 ${y}, 235 ${y}, 272 ${y}`}
                        fill="none"
                        stroke={active ? '#FFFFFF' : '#3F3F46'}
                        strokeWidth={active ? 1.8 : 1.2}
                        strokeDasharray={active ? 'none' : '4 4'}
                        opacity={active ? 0.95 : 0.35}
                        style={{ transition: 'opacity 180ms ease, stroke 180ms ease' }}
                      />
                    );
                  })}

                  {/* Edges: Suspect Identifier -> Layer-1 Bank Account */}
                  {graphCases.map((c, idx) => {
                    const y = 62 + idx * 64;
                    const active = isCaseHighlightedInGraph(c.id);
                    const targetY =
                      c.bankShort === 'HDFC'
                        ? 62
                        : c.bankShort === 'SBI'
                          ? 126
                          : c.bankShort === 'ICICI'
                            ? 190
                            : 254;
                    return (
                      <path
                        key={`edge-bnk-${c.id}`}
                        d={`M 464 ${y} C 498 ${y}, 500 ${targetY}, 530 ${targetY}`}
                        fill="none"
                        stroke={active ? '#FFFFFF' : '#3F3F46'}
                        strokeWidth={active ? 1.8 : 1.2}
                        opacity={active ? 0.95 : 0.35}
                        style={{ transition: 'opacity 180ms ease, stroke 180ms ease' }}
                      />
                    );
                  })}

                  {/* Inter-Bank Mule Hop Links (NET-GOA-01: HDFC->SBI, NET-GOA-02: SBI->ICICI) */}
                  <path
                    d="M 694 62 C 714 62, 714 126, 694 126"
                    fill="none"
                    stroke={
                      isHopHighlighted('HDFC') && isHopHighlighted('SBI')
                        ? '#FFFFFF'
                        : '#52525B'
                    }
                    strokeWidth={
                      isHopHighlighted('HDFC') && isHopHighlighted('SBI')
                        ? 2
                        : 1.2
                    }
                    strokeDasharray="4 3"
                    opacity={
                      isHopHighlighted('HDFC') && isHopHighlighted('SBI')
                        ? 0.95
                        : 0.35
                    }
                  />
                  <path
                    d="M 694 126 C 714 126, 714 190, 694 190"
                    fill="none"
                    stroke={
                      isHopHighlighted('SBI') && isHopHighlighted('ICICI')
                        ? '#FFFFFF'
                        : '#52525B'
                    }
                    strokeWidth={
                      isHopHighlighted('SBI') && isHopHighlighted('ICICI')
                        ? 2
                        : 1.2
                    }
                    strokeDasharray="4 3"
                    opacity={
                      isHopHighlighted('SBI') && isHopHighlighted('ICICI')
                        ? 0.95
                        : 0.35
                    }
                  />

                  {/* Complaint Nodes (Column 1) */}
                  {graphCases.map((c, idx) => {
                    const y = 62 + idx * 64;
                    const isSelectedNode = selected.id === c.id;
                    const active = isCaseHighlightedInGraph(c.id);
                    return (
                      <g
                        key={`node-cs-${c.id}`}
                        onClick={() => handleSelectCase(c.id)}
                        className="cursor-pointer"
                        opacity={active ? 1 : 0.45}
                        style={{ transition: 'opacity 180ms ease' }}
                      >
                        <rect
                          x="16"
                          y={y - 22}
                          width="170"
                          height="44"
                          rx="6"
                          fill={isSelectedNode ? '#222226' : '#111114'}
                          stroke={isSelectedNode ? '#FFFFFF' : '#27272A'}
                          strokeWidth={isSelectedNode ? 1.5 : 1}
                        />
                        <text
                          x="28"
                          y={y - 4}
                          fill={isSelectedNode ? '#FFFFFF' : '#FAFAFA'}
                          fontSize="11"
                          fontWeight="600"
                          fontFamily="Spline Sans Mono, monospace"
                        >
                          {c.id}
                        </text>
                        <text
                          x="28"
                          y={y + 12}
                          fill="#A1A1AA"
                          fontSize="10"
                          fontFamily="Instrument Sans, sans-serif"
                        >
                          {c.victimName} · {formatINR(c.reportedAmount)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Suspect Handle Nodes (Column 2) */}
                  {graphCases.map((c, idx) => {
                    const y = 62 + idx * 64;
                    const active = isCaseHighlightedInGraph(c.id);
                    const handleLabel = c.suspectIdentifier.split(' · ')[0];
                    return (
                      <g
                        key={`node-sup-${c.id}`}
                        onClick={() => handleSelectCase(c.id)}
                        className="cursor-pointer"
                        opacity={active ? 1 : 0.45}
                        style={{ transition: 'opacity 180ms ease' }}
                      >
                        <rect
                          x="272"
                          y={y - 22}
                          width="192"
                          height="44"
                          rx="6"
                          fill="#18181B"
                          stroke={active ? '#71717A' : '#27272A'}
                          strokeWidth="1"
                        />
                        <text
                          x="284"
                          y={y - 4}
                          fill="#FAFAFA"
                          fontSize="11"
                          fontFamily="Spline Sans Mono, monospace"
                        >
                          {handleLabel}
                        </text>
                        <text
                          x="284"
                          y={y + 12}
                          fill="#A1A1AA"
                          fontSize="10"
                          fontFamily="Instrument Sans, sans-serif"
                        >
                          {c.fraudType} · {c.stationShort.split(' · ')[0]}
                        </text>
                      </g>
                    );
                  })}

                  {/* Beneficiary & Hop Account Nodes (Column 3) */}
                  {[
                    {
                      hop: 'HDFC' as const,
                      y: 62,
                      label: 'HDFC · XXXX-4821',
                      sub: 'Hold ₹32,000 · NET-GOA-01',
                      caseId: 'CS-2026-00142',
                    },
                    {
                      hop: 'SBI' as const,
                      y: 126,
                      label: 'SBI · XXXX-9104',
                      sub: 'Shared Mule · Hop ₹16,500',
                      caseId: 'CS-2026-00138',
                    },
                    {
                      hop: 'ICICI' as const,
                      y: 190,
                      label: 'ICICI · XXXX-3319',
                      sub: 'Shared Mule · Hop ₹41,000',
                      caseId: 'CS-2026-00131',
                    },
                    {
                      hop: 'AXIS' as const,
                      y: 254,
                      label: 'Axis · XXXX-7740',
                      sub: 'Recovered ₹45,000',
                      caseId: 'CS-2026-00125',
                    },
                  ].map((bankNode) => {
                    const active = isHopHighlighted(bankNode.hop);
                    return (
                      <g
                        key={bankNode.label}
                        onClick={() => handleSelectCase(bankNode.caseId)}
                        className="cursor-pointer"
                        opacity={active ? 1 : 0.45}
                        style={{ transition: 'opacity 180ms ease' }}
                      >
                        <rect
                          x="530"
                          y={bankNode.y - 22}
                          width="164"
                          height="44"
                          rx="6"
                          fill="#111114"
                          stroke={active ? '#FFFFFF' : '#27272A'}
                          strokeWidth={active ? 1.3 : 1}
                        />
                        <text
                          x="542"
                          y={bankNode.y - 4}
                          fill="#FAFAFA"
                          fontSize="11"
                          fontWeight="600"
                          fontFamily="Spline Sans Mono, monospace"
                        >
                          {bankNode.label}
                        </text>
                        <text
                          x="542"
                          y={bankNode.y + 12}
                          fill="#A1A1AA"
                          fontSize="10"
                          fontFamily="Instrument Sans, sans-serif"
                        >
                          {bankNode.sub}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Cluster Filter Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                {FRAUD_NETWORK_CLUSTERS.map((cluster) => {
                  const isActiveCluster = activeClusterId === cluster.id;
                  return (
                    <button
                      key={cluster.id}
                      type="button"
                      onClick={() => handleToggleCluster(cluster.id)}
                      className={`cs-interactive-card text-left rounded border p-gutter-md flex flex-col gap-gutter-sm cursor-pointer ${
                        isActiveCluster
                          ? 'bg-dark-surface-container-high border-dark-primary'
                          : 'bg-dark-surface-container border-dark-outline-variant hover:border-dark-outline'
                      }`}
                    >
                      <div className="w-full flex items-center justify-between gap-gutter-sm">
                        <span className="font-mono text-mono-sm text-dark-primary">
                          {cluster.id} · {cluster.primaryBank}
                        </span>
                        <span className="font-mono text-mono-sm text-dark-on-surface-variant tabular-nums">
                          {formatINR(cluster.totalExposure)}
                        </span>
                      </div>
                      <div className="font-mono text-mono-md text-dark-on-surface">
                        {cluster.identifier}
                      </div>
                      <div className="font-label text-label-sm text-dark-on-surface-variant">
                        Linked: {cluster.linkedCaseIds.join(' · ')}
                      </div>
                    </button>
                  );
                })}
              </div>
            </article>

            {/* Centralized Case Queue */}
            <div
              id="case-queue"
              className="rounded-md bg-dark-surface-container-low/90 border border-dark-outline-variant overflow-hidden"
            >
              <div className="px-4 sm:px-gutter-lg py-gutter-md border-b border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <h2 className="font-title text-title-lg text-dark-on-surface">
                    Centralized Case Queue
                  </h2>
                  <span className="font-label text-label-sm text-dark-on-surface-variant">
                    {filteredComplaints.length} of {complaints.length} Goa
                    complaints shown
                  </span>
                </div>

                <div
                  role="group"
                  aria-label="Filter case queue by priority"
                  className="flex flex-wrap items-center gap-1 p-1 rounded bg-dark-surface-container border border-dark-outline-variant"
                >
                  {(['All', 'High', 'Medium', 'Standard'] as const).map(
                    (filterVal) => (
                      <button
                        key={filterVal}
                        type="button"
                        onClick={() => setPriorityFilter(filterVal)}
                        className={`cs-btn-tactile px-2.5 py-1.5 min-h-[36px] rounded-sm font-label text-label-sm cursor-pointer ${
                          priorityFilter === filterVal
                            ? 'bg-dark-primary text-dark-on-primary'
                            : 'text-dark-on-surface-variant hover:text-dark-on-surface'
                        }`}
                      >
                        {filterVal}
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Mobile Tap Cards */}
              <div className="md:hidden divide-y divide-dark-outline-variant">
                {filteredComplaints.length === 0 ? (
                  <p className="px-4 py-gutter-lg text-center font-body text-body-md text-dark-on-surface-variant">
                    No complaints match the {priorityFilter} priority filter.
                  </p>
                ) : (
                  filteredComplaints.map((item) => {
                    const isSelected = item.id === selected.id;
                    return (
                      <button
                        key={`mob-inv-${item.id}`}
                        type="button"
                        onClick={() => handleSelectCase(item.id)}
                        className={`w-full text-left p-4 min-h-[68px] flex flex-col gap-1.5 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-dark-surface-container-high/70 border-l-2 border-l-dark-primary'
                            : 'hover:bg-dark-surface-container/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-mono-md text-dark-primary tabular-nums">
                            {item.id}
                          </span>
                          <span className="font-mono text-mono-md text-dark-on-surface tabular-nums">
                            {formatINR(item.reportedAmount)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-body text-body-md text-dark-on-surface truncate">
                            {item.victimName} · {item.fraudType}
                          </span>
                          <span className="font-mono text-mono-sm text-dark-on-surface-variant shrink-0">
                            {item.priority}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-dark-outline-variant bg-dark-surface-container">
                      <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-dark-on-surface-variant">
                        Complaint
                      </th>
                      <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-dark-on-surface-variant">
                        Suspect / Hop
                      </th>
                      <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-dark-on-surface-variant text-right">
                        Reported
                      </th>
                      <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-dark-on-surface-variant">
                        Priority
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-dark-outline-variant">
                    {filteredComplaints.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-gutter-md py-gutter-lg text-center font-body text-body-md text-dark-on-surface-variant"
                        >
                          No complaints match the {priorityFilter} priority filter.
                        </td>
                      </tr>
                    ) : (
                      filteredComplaints.map((item) => {
                        const isSelected = item.id === selected.id;
                        return (
                          <tr
                            key={item.id}
                            onClick={() => handleSelectCase(item.id)}
                            className={`transition-colors duration-state-change cursor-pointer ${
                              isSelected
                                ? 'bg-dark-surface-container-high/70'
                                : 'hover:bg-dark-surface-container/60'
                            }`}
                          >
                            <td className="px-gutter-md py-gutter-md">
                              <div className="font-mono text-mono-md text-dark-primary tabular-nums">
                                {item.id}
                              </div>
                              <div className="font-label text-label-sm text-dark-on-surface-variant">
                                {item.victimName} · {item.fraudType}
                              </div>
                            </td>
                            <td className="px-gutter-md py-gutter-md font-mono text-mono-sm text-dark-on-surface-variant">
                              {item.suspectIdentifier}
                            </td>
                            <td className="px-gutter-md py-gutter-md font-mono text-mono-md text-dark-on-surface text-right tabular-nums whitespace-nowrap">
                              {formatINR(item.reportedAmount)}
                            </td>
                            <td className="px-gutter-md py-gutter-md whitespace-nowrap">
                              <span className="font-mono text-mono-sm text-dark-on-surface">
                                {item.priority}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Right 5 Columns: Selected Case Triage & Bank Directive */}
          <aside className="lg:col-span-5 flex flex-col gap-gutter-lg lg:sticky lg:top-20">
            <AnimatePresence mode="wait">
              <motion.section
                key={selected.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  transition: { duration: 0.2, ease: EASE_SETTLE },
                }}
                exit={{
                  opacity: 0,
                  y: -4,
                  transition: { duration: 0.12, ease: EASE_EXIT },
                }}
                className="rounded-md bg-dark-surface-container-low/90 border border-dark-outline-variant p-4 sm:p-gutter-lg flex flex-col gap-gutter-md"
              >
                <header className="flex items-start justify-between gap-gutter-md border-b border-dark-outline-variant pb-gutter-md">
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-mono text-mono-sm text-dark-primary">
                      {selected.id} · {selected.assignedStation}
                    </span>
                    <h2 className="font-title text-title-lg text-dark-on-surface">
                      {selected.title}
                    </h2>
                  </div>
                </header>

                {/* Outbound Hop & Bank Hold Summary */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm rounded bg-dark-surface-container border border-dark-outline-variant p-gutter-md">
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-dark-on-surface-variant">
                      Reported / Frozen
                    </span>
                    <span className="font-mono text-mono-md text-dark-on-surface tabular-nums">
                      {formatINR(selected.reportedAmount)} /{' '}
                      <span className="text-dark-primary">
                        {formatINR(selected.frozenAmount)}
                      </span>
                    </span>
                  </div>
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-dark-on-surface-variant">
                      Outbound Trail
                    </span>
                    <span className="font-mono text-mono-sm text-dark-on-surface">
                      {selected.outboundHop}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-lg text-dark-on-surface">
                    Triage Priority
                  </span>
                  <div className="grid grid-cols-3 gap-gutter-xs">
                    {(['High', 'Medium', 'Standard'] as const).map((level) => (
                      <button
                        key={level}
                        type="button"
                        onClick={() => onUpdatePriority(selected.id, level)}
                        className={`cs-btn-tactile px-gutter-sm py-2 min-h-[44px] sm:min-h-10 rounded border font-label text-label-sm cursor-pointer ${
                          selected.priority === level
                            ? 'bg-dark-primary text-dark-on-primary border-dark-primary'
                            : 'bg-dark-surface-container text-dark-on-surface-variant border-dark-outline-variant hover:text-dark-on-surface'
                        }`}
                      >
                        {level}
                      </button>
                    ))}
                  </div>
                </div>

                <form
                  onSubmit={handleDispatch}
                  className="flex flex-col gap-gutter-md pt-gutter-sm border-t border-dark-outline-variant"
                >
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-lg text-dark-on-surface">
                      Bank Coordination Directive ({selected.bankRequestId})
                    </span>
                    <textarea
                      rows={3}
                      value={directiveNote}
                      onChange={(e) => setDirectiveNote(e.target.value)}
                      placeholder={`Instruct ${selected.bankName} nodal desk regarding ${selected.maskedAccount} hold or trail...`}
                      className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-dark-on-surface placeholder:text-dark-outline focus:border-dark-primary focus:ring-1 focus:ring-dark-primary focus:outline-none"
                    />
                  </label>

                  <AnimatePresence>
                    {dispatchFeedback && (
                      <motion.p
                        key={dispatchFeedback}
                        role="status"
                        {...LIST_ITEM_ANIMATE}
                        className="font-mono text-mono-sm text-dark-primary bg-dark-surface-container border border-dark-outline-variant rounded px-gutter-md py-gutter-sm"
                      >
                        {dispatchFeedback}
                      </motion.p>
                    )}
                  </AnimatePresence>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                    <SpecularButton
                      size="sm"
                      radius={8}
                      tint="#ffffff"
                      tintOpacity={0.06}
                      textColor="#f5f5f5"
                      lineColor="#ffffff"
                      baseColor="#525252"
                      intensity={1}
                      idleIntensity={0.35}
                      shineSize={10}
                      shineFade={34}
                      thickness={1.2}
                      glow={1}
                      followMouse
                      proximity={250}
                      onClick={() => onNavigatePortal('victim', selected.id)}
                      className="px-gutter-md py-2.5 min-h-[44px] sm:min-h-10"
                    >
                      Inspect Evidence ({selected.evidence.length})
                    </SpecularButton>
                    <button
                      type="submit"
                      className="cs-btn-tactile inline-flex items-center justify-center px-gutter-md py-2.5 min-h-[44px] sm:min-h-10 rounded bg-dark-primary text-dark-on-primary font-label text-label-lg hover:bg-dark-primary-container hover:text-dark-on-primary-container cursor-pointer"
                    >
                      Send Bank Directive
                    </button>
                  </div>
                </form>
              </motion.section>
            </AnimatePresence>
          </aside>
        </div>
      </main>

      <footer className="relative z-10 border-t border-dark-outline-variant bg-dark-surface-container-lowest/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-gutter-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <span
              className="material-symbols-outlined text-dark-primary"
              aria-hidden="true"
            >
              shield_lock
            </span>
            <span className="font-label text-label-lg text-dark-on-surface">
              GOATRAIL
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-lg">
            <button
              type="button"
              onClick={() => onNavigatePortal('landing')}
              className="font-label text-label-sm text-dark-on-surface-variant hover:text-dark-on-surface cursor-pointer"
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => onNavigatePortal('victim', selected.id)}
              className="font-label text-label-sm text-dark-on-surface-variant hover:text-dark-on-surface cursor-pointer"
            >
              Victim Portal
            </button>
            <button
              type="button"
              onClick={() => onNavigatePortal('bank')}
              className="font-label text-label-sm text-dark-on-surface-variant hover:text-dark-on-surface cursor-pointer"
            >
              Bank Portal
            </button>
            <button
              type="button"
              onClick={() => onNavigatePortal('admin')}
              className="font-label text-label-sm text-dark-on-surface-variant hover:text-dark-on-surface cursor-pointer"
            >
              Admin Portal
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
