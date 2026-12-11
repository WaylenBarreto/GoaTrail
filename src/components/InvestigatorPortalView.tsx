import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { getSpecularColors, useTheme } from '../context/ThemeContext';
import {
  CampaignLinkerResponse,
  CampaignPattern,
  ComplaintRecord,
  FraudNetworkCluster,
  Neo4jGraphData,
  PortalView,
  RagQueryResult,
  RepeatOffenderAlert,
  UrlAnalysisResult,
} from '../types/cybershield';
import { formatINR } from '../utils/crypto';
import {
  EASE_EXIT,
  EASE_SETTLE,
  LIST_ITEM_ANIMATE,
  SPRING_INDICATOR,
} from '../utils/motion';
import { BrandLogo } from './BrandLogo';
import { FraudGraphCanvas } from './FraudGraphCanvas';
import { SilkShaderCanvas } from './SilkShaderCanvas';
import { SpecularButton } from './SpecularButton';

interface InvestigatorPortalViewProps {
  complaints: ComplaintRecord[];
  onNavigatePortal: (portal: PortalView, caseId?: string) => void;
  onUpdatePriority: (
    caseId: string,
    priority: 'High' | 'Medium' | 'Standard'
  ) => void | Promise<void>;
  onDispatchBankDirective: (caseId: string, note: string) => void | Promise<void>;
  onAnalyzeWithGroq?: (
    narrative: string,
    caseId?: string
  ) => Promise<Record<string, unknown>>;
  onQueryRag?: (question: string, caseId?: string) => Promise<RagQueryResult>;
  onFetchNeo4jGraph?: (
    caseId?: string,
    syncFirst?: boolean
  ) => Promise<Neo4jGraphData>;
  onRunCampaignLinker?: (withAiBrief?: boolean) => Promise<CampaignLinkerResponse>;
  alerts?: RepeatOffenderAlert[];
  onAnalyzeSuspectUrl?: (url: string, caseId?: string) => Promise<UrlAnalysisResult>;
  onEscalateSla?: (caseId: string) => void | Promise<void>;
}

type PriorityFilter = 'All' | 'High' | 'Medium' | 'Standard';

export function InvestigatorPortalView({
  complaints,
  onNavigatePortal,
  onUpdatePriority,
  onDispatchBankDirective,
  onAnalyzeWithGroq,
  onQueryRag,
  onFetchNeo4jGraph,
  onRunCampaignLinker,
  alerts = [],
  onAnalyzeSuspectUrl,
  onEscalateSla,
}: InvestigatorPortalViewProps) {
  const { isDark } = useTheme();
  const specular = getSpecularColors(isDark, 0.06);

  const [selectedId, setSelectedId] = useState(complaints[0]?.id ?? '');
  const selected =
    complaints.find((c) => c.id === selectedId) ?? complaints[0];

  const [activeNav, setActiveNav] = useState<'queue' | 'graph'>('queue');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('All');
  const [activeClusterId, setActiveClusterId] = useState<string | null>(null);
  const [directiveNote, setDirectiveNote] = useState('');
  const [dispatchFeedback, setDispatchFeedback] = useState<string | null>(null);
  const [groqBusy, setGroqBusy] = useState(false);
  const [groqError, setGroqError] = useState<string | null>(null);
  const [neoGraph, setNeoGraph] = useState<Neo4jGraphData | null>(null);
  const [neoBusy, setNeoBusy] = useState(false);
  const [neoError, setNeoError] = useState<string | null>(null);
  const [campaignRes, setCampaignRes] = useState<CampaignLinkerResponse | null>(null);
  const [activeCampaignId, setActiveCampaignId] = useState<string | null>(null);
  const [campaignBusy, setCampaignBusy] = useState(false);
  const [campaignError, setCampaignError] = useState<string | null>(null);
  const [ragQuestion, setRagQuestion] = useState('');
  const [ragAllCases, setRagAllCases] = useState(false);
  const [ragBusy, setRagBusy] = useState(false);
  const [ragResult, setRagResult] = useState<RagQueryResult | null>(null);
  const [ragError, setRagError] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [urlBusy, setUrlBusy] = useState(false);
  const [urlResult, setUrlResult] = useState<UrlAnalysisResult | null>(null);

  useEffect(() => {
    if (!onFetchNeo4jGraph) return;
    let active = true;
    setNeoBusy(true);
    setNeoError(null);
    onFetchNeo4jGraph('', false)
      .then((data) => {
        if (active) setNeoGraph(data);
      })
      .catch((err) => {
        if (active)
          setNeoError(
            err instanceof Error ? err.message : 'Neo4j graph fetch failed.'
          );
      })
      .finally(() => {
        if (active) setNeoBusy(false);
      });
    const handleAnalyzeUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAnalyzeSuspectUrl || !urlInput.trim() || urlBusy) return;
    setUrlBusy(true);
    try {
      const res = await onAnalyzeSuspectUrl(urlInput.trim(), selected.id);
      setUrlResult(res);
    } finally {
      setUrlBusy(false);
    }
  };

  const handleDownloadDossier = () => {
    const dossier = {
      generatedAt: new Date().toISOString(),
      platform: 'GoaTrail Cyber Crime Investigation Command',
      caseId: selected.id,
      title: selected.title,
      complainant: { name: selected.victimName, location: selected.location, phone: selected.maskedPhone },
      station: selected.assignedStation,
      investigator: selected.investigatorName,
      financials: {
        reportedAmountInr: selected.reportedAmount,
        frozenAmountInr: selected.frozenAmount,
        recoveredAmountInr: selected.recoveredAmount,
        bank: selected.bankName,
        utrReference: selected.utrReference,
        suspectIdentifier: selected.suspectIdentifier,
        outboundHop: selected.outboundHop,
        lienReference: selected.lienReference || 'Pending',
      },
      evidenceChainOfCustody: selected.evidence.map((e) => ({
        fileName: e.fileName,
        category: e.category,
        sha256: e.sha256,
        uploadedAt: e.uploadedAt,
        extractedIdentifiers: e.extractedIdentifiers || [],
      })),
      timeline: selected.timeline,
      aiTriage: selected.groqAnalysis || null,
      urlAnalysis: selected.urlAnalysis || urlResult || null,
    };
    const blob = new Blob([JSON.stringify(dossier, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selected.id}-court-dossier.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return () => {
      active = false;
    };
  }, [complaints.length, onFetchNeo4jGraph]);

  // Build live fraud network clusters directly from Firestore complaints (no dummy clusters).
  const clusters = useMemo<FraudNetworkCluster[]>(() => {
    if (neoGraph?.connected && neoGraph.clusters.length > 0) {
      return neoGraph.clusters;
    }
    const groups = new Map<string, ComplaintRecord[]>();
    for (const c of complaints) {
      const key = c.suspectIdentifier?.trim().toLowerCase();
      if (!key) continue;
      groups.set(key, [...(groups.get(key) || []), c]);
    }
    let idx = 1;
    return Array.from(groups.entries()).map(([, items]) => {
      const first = items[0];
      const idText = first.suspectIdentifier;
      const identifierType: FraudNetworkCluster['identifierType'] =
        idText.includes('@')
          ? 'UPI Handle'
          : /^[6-9]\d{9}$/.test(idText)
            ? 'Phone Number'
            : 'Beneficiary Account';
      return {
        id: `NET-GOA-${String(idx++).padStart(2, '0')}`,
        identifier: idText,
        identifierType,
        linkedCaseIds: items.map((i) => i.id),
        totalExposure: items.reduce((sum, i) => sum + i.reportedAmount, 0),
        primaryBank: first.bankShort,
        stationLead: first.stationShort,
      };
    });
  }, [complaints]);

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

  if (!selected) {
    return (
      <div className="min-h-screen relative flex flex-col bg-dark-surface text-dark-on-surface">
        <SilkShaderCanvas variant="fixed" />
        <div
          aria-hidden="true"
          className="fixed inset-0 bg-dark-surface/60 pointer-events-none z-0"
        />
        <main className="relative z-10 flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-gutter-xl flex flex-col items-center justify-center text-center">
          <div className="rounded-md bg-dark-surface-container border border-dark-outline-variant p-gutter-xl flex flex-col items-center gap-gutter-md max-w-lg w-full">
            <span className="material-symbols-outlined text-4xl text-dark-primary">
              policy
            </span>
            <h1 className="font-headline text-headline-md text-dark-on-surface">
              Investigator Queue Empty
            </h1>
            <p className="font-body text-body-md text-dark-on-surface-variant">
              No active complaints have been filed yet. New victim submissions
              appear here in real time for triage, money-mule tracing, and bank
              freeze coordination.
            </p>
          </div>
        </main>
      </div>
    );
  }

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
    const cl = clusters.find((item) => item.id === clusterId);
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

  const handleSyncNeo4j = async () => {
    if (!onFetchNeo4jGraph || neoBusy) return;
    setNeoBusy(true);
    setNeoError(null);
    try {
      const data = await onFetchNeo4jGraph('', true);
      setNeoGraph(data);
    } catch (err) {
      setNeoError(
        err instanceof Error ? err.message : 'Network graph sync failed.'
      );
    } finally {
      setNeoBusy(false);
    }
  };

  const handleRunCampaignLinker = async () => {
    if (!onRunCampaignLinker || campaignBusy) return;
    setCampaignBusy(true);
    setCampaignError(null);
    try {
      const res = await onRunCampaignLinker(true);
      setCampaignRes(res);
    } catch (err) {
      setCampaignError(
        err instanceof Error ? err.message : 'Campaign pattern linking failed.'
      );
    } finally {
      setCampaignBusy(false);
    }
  };

  const campaigns: CampaignPattern[] = useMemo(() => {
    if (campaignRes?.campaigns && campaignRes.campaigns.length > 0) {
      return campaignRes.campaigns;
    }
    if (neoGraph?.campaigns && neoGraph.campaigns.length > 0) {
      return neoGraph.campaigns;
    }
    return [];
  }, [campaignRes?.campaigns, neoGraph?.campaigns]);

  const handleRunRag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onQueryRag || !ragQuestion.trim() || ragBusy) return;
    setRagBusy(true);
    setRagError(null);
    try {
      const res = await onQueryRag(
        ragQuestion.trim(),
        ragAllCases ? '' : selected.id
      );
      setRagResult(res);
    } catch (err) {
      setRagError(err instanceof Error ? err.message : 'RAG query failed.');
    } finally {
      setRagBusy(false);
    }
  };

  const handleRunGroq = async () => {
    if (!onAnalyzeWithGroq || groqBusy) return;
    setGroqBusy(true);
    setGroqError(null);
    try {
      const narrative = `Case ${selected.id} | Fraud Type: ${selected.fraudType} | Bank: ${selected.bankName} | UTR: ${selected.utrReference} | Suspect: ${selected.suspectIdentifier} | Amount: INR ${selected.reportedAmount} | Description: ${selected.title}`;
      await onAnalyzeWithGroq(narrative, selected.id);
    } catch (err) {
      setGroqError(
        err instanceof Error ? err.message : 'Groq AI analysis failed.'
      );
    } finally {
      setGroqBusy(false);
    }
  };

  const handleAnalyzeUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAnalyzeSuspectUrl || !urlInput.trim() || urlBusy) return;
    setUrlBusy(true);
    try {
      const res = await onAnalyzeSuspectUrl(urlInput.trim(), selected.id);
      setUrlResult(res);
    } finally {
      setUrlBusy(false);
    }
  };

  const handleDownloadDossier = () => {
    const dossier = {
      generatedAt: new Date().toISOString(),
      platform: 'GoaTrail Cyber Crime Investigation Command',
      caseId: selected.id,
      title: selected.title,
      complainant: { name: selected.victimName, location: selected.location, phone: selected.maskedPhone },
      station: selected.assignedStation,
      investigator: selected.investigatorName,
      financials: {
        reportedAmountInr: selected.reportedAmount,
        frozenAmountInr: selected.frozenAmount,
        recoveredAmountInr: selected.recoveredAmount,
        bank: selected.bankName,
        utrReference: selected.utrReference,
        suspectIdentifier: selected.suspectIdentifier,
        outboundHop: selected.outboundHop,
        lienReference: selected.lienReference || 'Pending',
      },
      evidenceChainOfCustody: selected.evidence.map((e) => ({
        fileName: e.fileName,
        category: e.category,
        sha256: e.sha256,
        uploadedAt: e.uploadedAt,
        extractedIdentifiers: e.extractedIdentifiers || [],
      })),
      timeline: selected.timeline,
      aiTriage: selected.groqAnalysis || null,
      urlAnalysis: selected.urlAnalysis || urlResult || null,
    };
    const blob = new Blob([JSON.stringify(dossier, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selected.id}-court-dossier.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen relative flex flex-col bg-dark-surface text-dark-on-surface">
      <SilkShaderCanvas variant="fixed" />
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-dark-surface/60 pointer-events-none z-0"
      />

      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-gutter-lg sm:py-gutter-xl flex flex-col gap-gutter-lg sm:gap-gutter-xl">
        {/* In-page Workspace Section Tabs */}
        <nav
          aria-label="Investigator workspace sections"
          className="flex items-center gap-5 border-b border-dark-outline-variant overflow-x-auto"
        >
          <button
            type="button"
            onClick={() => scrollToSection('queue', 'case-queue')}
            className={`relative font-label text-label-lg py-2.5 transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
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
            className={`relative font-label text-label-lg py-2.5 transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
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
        </nav>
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
              {clusters.length}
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

        {/* Real-Time Repeat-Offender Alert Banner */}
        {alerts.length > 0 && (
          <div
            role="alert"
            className="rounded-md bg-red-500/10 border border-red-500/40 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-red-600 text-white font-mono text-[10px] font-bold">
                REPEAT OFFENDER ALERT
              </span>
              <span className="font-body text-dark-on-surface">
                {alerts[0].message}
              </span>
            </div>
            <span className="font-mono text-dark-on-surface-variant">
              {alerts.length} active alert{alerts.length === 1 ? '' : 's'}
            </span>
          </div>
        )}

        {/* Full-Width Interactive Fraud Network Graph + Details & Workflow */}
        <article
          id="network-graph"
          className="rounded-md bg-dark-surface-container-low/90 border border-dark-outline-variant p-4 sm:p-gutter-lg flex flex-col gap-gutter-md"
        >
          <header className="flex flex-wrap items-start justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-title text-title-lg text-dark-on-surface">
                  Money-Mule Network Graph
                </h2>
                <span className="px-2 py-0.5 rounded-full text-xs font-mono border border-dark-outline-variant text-dark-primary">
                  {neoGraph?.connected
                    ? `${neoGraph.stats.nodeCount} entities · ${neoGraph.stats.edgeCount} links`
                    : `${complaints.length} active cases`}
                </span>
              </div>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                Full-width interactive map of connected bank accounts, citizens, UPI handles, and onward transfer trails. Filter links or amount ranges on the right.
              </p>
              {neoError && (
                <p className="font-mono text-xs text-red-400" role="alert">
                  {neoError}
                </p>
              )}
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
              {clusters.map((cl) => (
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

          <FraudGraphCanvas
            graph={neoGraph}
            complaints={complaints}
            selectedCaseId={selected.id}
            onSelectCase={handleSelectCase}
            onRefreshGraph={onFetchNeo4jGraph ? handleSyncNeo4j : undefined}
            isSyncing={neoBusy}
            campaigns={campaigns}
            activeCampaignId={activeCampaignId}
            onSelectCampaign={(cid) => {
              setActiveCampaignId(cid);
              const found = campaigns.find((cp) => cp.id === cid);
              if (found?.caseIds[0]) {
                handleSelectCase(found.caseIds[0]);
              }
            }}
          />

          {/* Campaign Linker · Pattern Recognition Strip */}
          <div className="rounded bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-2">
                  <h3 className="font-title text-title-sm text-dark-on-surface">
                    Campaign Linker · Pattern Recognition
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono border border-dark-outline-variant text-dark-primary">
                    {campaigns.length} linked pattern{campaigns.length === 1 ? '' : 's'}
                  </span>
                </div>
                <p className="font-body text-xs text-dark-on-surface-variant">
                  Detects shared mule beneficiaries, multi-hop cascades, and circular bank sweeps across complaints. Switch graph zoom to <span className="font-mono text-dark-on-surface">Patterns</span> (zoom out) to view aggregated campaigns or <span className="font-mono text-dark-on-surface">Forensic</span> (zoom in) for UTR &amp; edge details.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {activeCampaignId && (
                  <button
                    type="button"
                    onClick={() => setActiveCampaignId(null)}
                    className="px-2.5 py-1.5 rounded border border-dark-outline-variant text-xs font-label text-dark-on-surface-variant hover:text-dark-on-surface cursor-pointer"
                  >
                    Clear Selection
                  </button>
                )}
                {onRunCampaignLinker && (
                  <button
                    type="button"
                    disabled={campaignBusy}
                    onClick={handleRunCampaignLinker}
                    className="px-3 py-1.5 rounded bg-dark-primary text-dark-on-primary font-label text-xs disabled:opacity-50 cursor-pointer"
                  >
                    {campaignBusy ? 'Linking Patterns…' : 'Run Campaign Linker'}
                  </button>
                )}
              </div>
            </div>

            {campaignError && (
              <p className="text-xs font-mono text-red-400" role="alert">
                {campaignError}
              </p>
            )}

            {campaignRes?.tacticalBrief && (
              <div className="rounded bg-dark-surface-container-low border border-dark-primary/30 px-3 py-2 text-xs font-body text-dark-on-surface">
                <span className="font-mono text-[11px] text-dark-primary mr-2">
                  CAMPAIGN BRIEF ({campaignRes.analyzedAt}):
                </span>
                {campaignRes.tacticalBrief}
              </div>
            )}

            {campaigns.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-sm">
                {campaigns.map((camp) => {
                  const isActiveCamp = activeCampaignId === camp.id;
                  const handleAnalyzeUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAnalyzeSuspectUrl || !urlInput.trim() || urlBusy) return;
    setUrlBusy(true);
    try {
      const res = await onAnalyzeSuspectUrl(urlInput.trim(), selected.id);
      setUrlResult(res);
    } finally {
      setUrlBusy(false);
    }
  };

  const handleDownloadDossier = () => {
    const dossier = {
      generatedAt: new Date().toISOString(),
      platform: 'GoaTrail Cyber Crime Investigation Command',
      caseId: selected.id,
      title: selected.title,
      complainant: { name: selected.victimName, location: selected.location, phone: selected.maskedPhone },
      station: selected.assignedStation,
      investigator: selected.investigatorName,
      financials: {
        reportedAmountInr: selected.reportedAmount,
        frozenAmountInr: selected.frozenAmount,
        recoveredAmountInr: selected.recoveredAmount,
        bank: selected.bankName,
        utrReference: selected.utrReference,
        suspectIdentifier: selected.suspectIdentifier,
        outboundHop: selected.outboundHop,
        lienReference: selected.lienReference || 'Pending',
      },
      evidenceChainOfCustody: selected.evidence.map((e) => ({
        fileName: e.fileName,
        category: e.category,
        sha256: e.sha256,
        uploadedAt: e.uploadedAt,
        extractedIdentifiers: e.extractedIdentifiers || [],
      })),
      timeline: selected.timeline,
      aiTriage: selected.groqAnalysis || null,
      urlAnalysis: selected.urlAnalysis || urlResult || null,
    };
    const blob = new Blob([JSON.stringify(dossier, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selected.id}-court-dossier.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
                    <button
                      key={camp.id}
                      type="button"
                      onClick={() => {
                        const next = isActiveCamp ? null : camp.id;
                        setActiveCampaignId(next);
                        if (next && camp.caseIds[0]) {
                          handleSelectCase(camp.caseIds[0]);
                        }
                      }}
                      className={`cs-interactive-card text-left rounded border p-3 flex flex-col gap-1.5 cursor-pointer ${
                        isActiveCamp
                          ? 'bg-dark-surface-container-high border-dark-primary'
                          : 'bg-dark-surface-container-low border-dark-outline-variant hover:border-dark-outline'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="font-mono text-[11px] font-semibold text-dark-primary">
                          {camp.patternLabel}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                            camp.severity === 'Critical'
                              ? 'bg-red-500/15 text-red-400 border border-red-500/30'
                              : camp.severity === 'High'
                                ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                                : 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                          }`}
                        >
                          {camp.severity} · {camp.confidenceScore}%
                        </span>
                      </div>
                      <span className="font-title text-sm text-dark-on-surface truncate w-full">
                        {camp.title}
                      </span>
                      <span className="font-body text-[11px] text-dark-on-surface-variant line-clamp-2">
                        {camp.summary}
                      </span>
                      <div className="flex items-center justify-between gap-2 pt-1 mt-auto border-t border-dark-outline-variant/60 text-[11px] font-mono text-dark-on-surface-variant w-full">
                        <span>{camp.caseCount} cases · {camp.victimCount} victims</span>
                        <span className="text-dark-on-surface font-semibold">
                          {formatINR(camp.totalExposure)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Cluster Filter Cards */}
          {clusters.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
              {clusters.map((cluster) => {
                const isActiveCluster = activeClusterId === cluster.id;
                const handleAnalyzeUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAnalyzeSuspectUrl || !urlInput.trim() || urlBusy) return;
    setUrlBusy(true);
    try {
      const res = await onAnalyzeSuspectUrl(urlInput.trim(), selected.id);
      setUrlResult(res);
    } finally {
      setUrlBusy(false);
    }
  };

  const handleDownloadDossier = () => {
    const dossier = {
      generatedAt: new Date().toISOString(),
      platform: 'GoaTrail Cyber Crime Investigation Command',
      caseId: selected.id,
      title: selected.title,
      complainant: { name: selected.victimName, location: selected.location, phone: selected.maskedPhone },
      station: selected.assignedStation,
      investigator: selected.investigatorName,
      financials: {
        reportedAmountInr: selected.reportedAmount,
        frozenAmountInr: selected.frozenAmount,
        recoveredAmountInr: selected.recoveredAmount,
        bank: selected.bankName,
        utrReference: selected.utrReference,
        suspectIdentifier: selected.suspectIdentifier,
        outboundHop: selected.outboundHop,
        lienReference: selected.lienReference || 'Pending',
      },
      evidenceChainOfCustody: selected.evidence.map((e) => ({
        fileName: e.fileName,
        category: e.category,
        sha256: e.sha256,
        uploadedAt: e.uploadedAt,
        extractedIdentifiers: e.extractedIdentifiers || [],
      })),
      timeline: selected.timeline,
      aiTriage: selected.groqAnalysis || null,
      urlAnalysis: selected.urlAnalysis || urlResult || null,
    };
    const blob = new Blob([JSON.stringify(dossier, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selected.id}-court-dossier.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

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
          )}

          {/* Graph Details, Legend & Current Investigation Workflow (below trail clusters) */}
          <section
            aria-label="Graph details and investigation workflow"
            className="pt-gutter-md border-t border-dark-outline-variant grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg"
          >
            {/* Graph Details & Entity Legend */}
            <div className="lg:col-span-5 rounded bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-title text-title-sm text-dark-on-surface">
                  Graph Details · Active Trail ({selected.id})
                </h3>
                <span className="font-mono text-xs text-dark-primary">
                  {selected.priority} Priority
                </span>
              </div>
              <p className="font-body text-xs text-dark-on-surface-variant leading-relaxed">
                Each node tracks a real-time investigation entity. Hover any center dot to inspect UTR references or document links, or click a Bank/Victim node to focus its case below.
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-[#991b1b] border border-white shrink-0" />
                  <span className="text-dark-on-surface">Bank Hub (degree count)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-[#84a91c] border border-white shrink-0" />
                  <span className="text-dark-on-surface">Person / Victim</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-[#ea580c] shrink-0" />
                  <span className="text-dark-on-surface">Mule UPI / Phone</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-[#0284c7] shrink-0" />
                  <span className="text-dark-on-surface">Sealed Evidence Doc</span>
                </div>
              </div>
              <div className="pt-2 border-t border-dark-outline-variant/60 flex flex-col gap-1 text-xs font-mono">
                <div className="flex justify-between gap-2">
                  <span className="text-dark-on-surface-variant">Complainant</span>
                  <span className="text-dark-on-surface truncate">{selected.victimName} ({selected.location})</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-dark-on-surface-variant">Suspect Identifier</span>
                  <span className="text-dark-primary truncate">{selected.suspectIdentifier || 'Pending extraction'}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-dark-on-surface-variant">Money Trail Hop</span>
                  <span className="text-dark-on-surface truncate">{selected.bankName} → {selected.outboundHop}</span>
                </div>
              </div>
            </div>

            {/* Current Investigation Workflow */}
            <div className="lg:col-span-7 rounded bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-title text-title-sm text-dark-on-surface">
                  Current Investigation Workflow
                </h3>
                <span className="font-mono text-xs text-dark-on-surface-variant">
                  {selected.statusLabel}
                </span>
              </div>
              <ol className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                {[
                  {
                    step: '01',
                    title: 'Citizen Intake',
                    detail: 'Complaint & UTR logged; receipts SHA-256 sealed.',
                    done: true,
                  },
                  {
                    step: '02',
                    title: 'Graph Link',
                    detail: 'Shared UPI & bank hops matched across cases.',
                    done: Boolean(selected.suspectIdentifier || selected.outboundHop),
                  },
                  {
                    step: '03',
                    title: 'AI Triage',
                    detail: 'Priority scored & evidence Q&A extracted.',
                    done: selected.priority !== 'Standard' || selected.evidence.length > 0 || Boolean(selected.groqAnalysis),
                  },
                  {
                    step: '04',
                    title: 'Bank Hold',
                    detail: 'Nodal desk directive issued for debit lien.',
                    done: selected.frozenAmount > 0 || selected.acknowledged || selected.freezeStatus !== 'Pending Ack',
                  },
                  {
                    step: '05',
                    title: 'Recovery',
                    detail: 'Court escrow release back to victim account.',
                    done: selected.recoveredAmount > 0,
                  },
                ].map((stage) => (
                  <li
                    key={stage.step}
                    className={`rounded border p-2.5 flex flex-col gap-1 ${
                      stage.done
                        ? 'bg-dark-surface-container-high border-dark-primary/50'
                        : 'bg-dark-surface-container-low border-dark-outline-variant'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-xs font-semibold text-dark-primary">
                        STEP {stage.step}
                      </span>
                      <span
                        className={`w-2 h-2 rounded-full ${
                          stage.done ? 'bg-emerald-500' : 'bg-amber-500/70'
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                    <span className="font-label text-xs font-semibold text-dark-on-surface">
                      {stage.title}
                    </span>
                    <span className="font-body text-[11px] text-dark-on-surface-variant leading-snug">
                      {stage.detail}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        </article>

        {/* Main 12-Column Case Queue & Triage Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          {/* Left 7 Columns: Case Triage Table */}
          <section className="lg:col-span-7 flex flex-col gap-gutter-lg">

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
                    const handleAnalyzeUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAnalyzeSuspectUrl || !urlInput.trim() || urlBusy) return;
    setUrlBusy(true);
    try {
      const res = await onAnalyzeSuspectUrl(urlInput.trim(), selected.id);
      setUrlResult(res);
    } finally {
      setUrlBusy(false);
    }
  };

  const handleDownloadDossier = () => {
    const dossier = {
      generatedAt: new Date().toISOString(),
      platform: 'GoaTrail Cyber Crime Investigation Command',
      caseId: selected.id,
      title: selected.title,
      complainant: { name: selected.victimName, location: selected.location, phone: selected.maskedPhone },
      station: selected.assignedStation,
      investigator: selected.investigatorName,
      financials: {
        reportedAmountInr: selected.reportedAmount,
        frozenAmountInr: selected.frozenAmount,
        recoveredAmountInr: selected.recoveredAmount,
        bank: selected.bankName,
        utrReference: selected.utrReference,
        suspectIdentifier: selected.suspectIdentifier,
        outboundHop: selected.outboundHop,
        lienReference: selected.lienReference || 'Pending',
      },
      evidenceChainOfCustody: selected.evidence.map((e) => ({
        fileName: e.fileName,
        category: e.category,
        sha256: e.sha256,
        uploadedAt: e.uploadedAt,
        extractedIdentifiers: e.extractedIdentifiers || [],
      })),
      timeline: selected.timeline,
      aiTriage: selected.groqAnalysis || null,
      urlAnalysis: selected.urlAnalysis || urlResult || null,
    };
    const blob = new Blob([JSON.stringify(dossier, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selected.id}-court-dossier.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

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
                        const handleAnalyzeUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAnalyzeSuspectUrl || !urlInput.trim() || urlBusy) return;
    setUrlBusy(true);
    try {
      const res = await onAnalyzeSuspectUrl(urlInput.trim(), selected.id);
      setUrlResult(res);
    } finally {
      setUrlBusy(false);
    }
  };

  const handleDownloadDossier = () => {
    const dossier = {
      generatedAt: new Date().toISOString(),
      platform: 'GoaTrail Cyber Crime Investigation Command',
      caseId: selected.id,
      title: selected.title,
      complainant: { name: selected.victimName, location: selected.location, phone: selected.maskedPhone },
      station: selected.assignedStation,
      investigator: selected.investigatorName,
      financials: {
        reportedAmountInr: selected.reportedAmount,
        frozenAmountInr: selected.frozenAmount,
        recoveredAmountInr: selected.recoveredAmount,
        bank: selected.bankName,
        utrReference: selected.utrReference,
        suspectIdentifier: selected.suspectIdentifier,
        outboundHop: selected.outboundHop,
        lienReference: selected.lienReference || 'Pending',
      },
      evidenceChainOfCustody: selected.evidence.map((e) => ({
        fileName: e.fileName,
        category: e.category,
        sha256: e.sha256,
        uploadedAt: e.uploadedAt,
        extractedIdentifiers: e.extractedIdentifiers || [],
      })),
      timeline: selected.timeline,
      aiTriage: selected.groqAnalysis || null,
      urlAnalysis: selected.urlAnalysis || urlResult || null,
    };
    const blob = new Blob([JSON.stringify(dossier, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selected.id}-court-dossier.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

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

                {/* AI Triage & Intelligence */}
                <div className="flex flex-col gap-gutter-xs rounded bg-dark-surface-container border border-dark-outline-variant p-gutter-md">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-sm text-dark-on-surface-variant">
                      Automated Case Triage
                    </span>
                    {onAnalyzeWithGroq && (
                      <button
                        type="button"
                        disabled={groqBusy}
                        onClick={handleRunGroq}
                        className="px-2.5 py-1 rounded bg-dark-primary text-dark-on-primary font-label text-label-sm disabled:opacity-50 cursor-pointer"
                      >
                        {groqBusy ? 'Analyzing…' : 'Run AI Triage'}
                      </button>
                    )}
                  </div>
                  {selected.groqAnalysis ? (
                    <div className="flex flex-col gap-1 text-xs">
                      <p className="font-body text-dark-on-surface">
                        {selected.groqAnalysis.summary}
                      </p>
                      <p className="font-mono text-dark-primary">
                        Action: {selected.groqAnalysis.recommendedAction}
                      </p>
                      <span className="text-dark-on-surface-variant">
                        Updated {selected.groqAnalysis.analyzedAt}
                      </span>
                    </div>
                  ) : (
                    <p className="font-body text-xs text-dark-on-surface-variant">
                      Extract suspect identifiers, priority level, and
                      recommended bank freeze action from the complaint narrative.
                    </p>
                  )}
                  {groqError && (
                    <p className="font-mono text-xs text-red-400" role="alert">
                      {groqError}
                    </p>
                  )}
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
                      {...specular}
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

                  {/* Golden Hour SLA + Court-Ready Case Dossier */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-dark-outline-variant/60 text-xs">
                    <button
                      type="button"
                      onClick={handleDownloadDossier}
                      className="px-3 py-1.5 rounded border border-dark-outline-variant bg-dark-surface-container text-dark-on-surface hover:border-dark-primary font-label cursor-pointer"
                    >
                      Export Court Dossier
                    </button>
                    {onEscalateSla && !selected.acknowledged && (
                      <button
                        type="button"
                        onClick={() => void onEscalateSla(selected.id)}
                        className="px-3 py-1.5 rounded border border-amber-500/40 bg-amber-500/10 text-amber-400 font-label cursor-pointer"
                      >
                        {selected.slaEscalated ? 'SLA Escalated' : 'Escalate Golden Hour SLA'}
                      </button>
                    )}
                  </div>
                </form>

                {/* Suspect URL / Phishing Domain & APK Analyzer */}
                {onAnalyzeSuspectUrl && (
                  <form
                    onSubmit={handleAnalyzeUrl}
                    className="flex flex-col gap-2 pt-gutter-md border-t border-dark-outline-variant"
                  >
                    <span className="font-label text-label-lg text-dark-on-surface">
                      Suspect URL / APK Analyzer
                    </span>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={urlInput}
                        onChange={(e) => setUrlInput(e.target.value)}
                        placeholder="https://goa-villa-kyc.xyz or app-update.apk"
                        className="flex-1 rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-3 py-2 text-xs text-dark-on-surface focus:border-dark-primary focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={urlBusy || !urlInput.trim()}
                        className="px-3 py-2 rounded bg-dark-surface-container-high border border-dark-outline-variant text-xs font-label text-dark-on-surface disabled:opacity-50 cursor-pointer shrink-0"
                      >
                        {urlBusy ? 'Scanning…' : 'Scan'}
                      </button>
                    </div>
                    {(urlResult || selected.urlAnalysis) && (
                      <div className="rounded bg-dark-surface-container border border-dark-outline-variant p-2.5 text-xs flex flex-col gap-1">
                        <div className="flex items-center justify-between font-mono">
                          <span className="text-dark-primary">
                            {(urlResult || selected.urlAnalysis)?.domain}
                          </span>
                          <span className="text-red-400 font-semibold">
                            {(urlResult || selected.urlAnalysis)?.riskLabel} ({(urlResult || selected.urlAnalysis)?.riskScore}/100)
                          </span>
                        </div>
                        {((urlResult || selected.urlAnalysis)?.indicators || []).length > 0 && (
                          <span className="text-dark-on-surface-variant">
                            Signals: {(urlResult || selected.urlAnalysis)?.indicators.join(' · ')}
                          </span>
                        )}
                      </div>
                    )}
                  </form>
                )}

                {onQueryRag && (
                  <form
                    onSubmit={handleRunRag}
                    className="flex flex-col gap-gutter-sm pt-gutter-md border-t border-dark-outline-variant"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label text-label-lg text-dark-on-surface">
                        Evidence Document Assistant
                      </span>
                      <label className="flex items-center gap-1.5 text-xs text-dark-on-surface-variant cursor-pointer">
                        <input
                          type="checkbox"
                          checked={ragAllCases}
                          onChange={(e) => setRagAllCases(e.target.checked)}
                        />
                        All cases
                      </label>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={ragQuestion}
                        onChange={(e) => setRagQuestion(e.target.value)}
                        placeholder="Ask about UTRs, UPI IDs, or amounts in uploaded files..."
                        className="flex-1 rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-3 py-2 text-sm text-dark-on-surface focus:border-dark-primary focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={ragBusy || !ragQuestion.trim()}
                        className="px-3 py-2 rounded bg-dark-primary text-dark-on-primary font-label text-label-sm disabled:opacity-50 cursor-pointer shrink-0"
                      >
                        {ragBusy ? 'Searching…' : 'Ask'}
                      </button>
                    </div>
                    {ragError && (
                      <p className="text-xs font-mono text-red-400" role="alert">
                        {ragError}
                      </p>
                    )}
                    {ragResult && (
                      <div className="rounded bg-dark-surface-container border border-dark-outline-variant p-3 flex flex-col gap-1.5 text-xs">
                        <p className="font-body text-dark-on-surface whitespace-pre-wrap">
                          {ragResult.answer.replace(/\*\*(.*?)\*\*/g, '$1').replace(/`([^`]*)`/g, '$1')}
                        </p>
                        {ragResult.citations.length > 0 && (
                          <div className="font-mono text-dark-primary">
                            Sources ({ragResult.retrievedChunks}):{' '}
                            {ragResult.citations
                              .map((c) => `${c.fileName} (${c.caseId})`)
                              .join(', ')}
                          </div>
                        )}
                      </div>
                    )}
                  </form>
                )}
              </motion.section>
            </AnimatePresence>
          </aside>
        </div>
      </main>

      <footer className="relative z-10 border-t border-dark-outline-variant bg-dark-surface-container-lowest/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-gutter-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <BrandLogo className="w-8 h-8" />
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
