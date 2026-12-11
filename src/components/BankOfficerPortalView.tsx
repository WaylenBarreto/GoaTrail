import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BankComplianceEntry,
  ComplaintRecord,
  PortalView,
} from '../types/cybershield';
import {
  computeFileSha256,
  currentISTTimestamp,
  formatINR,
  parseINRInput,
} from '../utils/crypto';
import {
  EASE_EXIT,
  EASE_SETTLE,
  LIST_ITEM_ANIMATE,
  SPRING_INDICATOR,
} from '../utils/motion';
import { SilkShaderCanvas } from './SilkShaderCanvas';
import { SpecularButton } from './SpecularButton';

interface BankOfficerPortalViewProps {
  complaints: ComplaintRecord[];
  bankLogs: BankComplianceEntry[];
  onNavigatePortal: (portal: PortalView) => void;
  onOpenLogin: () => void;
  onOpenRequestHistory: () => void;
  onAcknowledgeRequest: (caseId: string) => void;
  onSubmitBankResponse: (payload: {
    caseId: string;
    freezeOption: string;
    frozenAmount: number;
    lienReference: string;
    attachmentName?: string;
    attachmentHash?: string;
  }) => void;
}

export function BankOfficerPortalView({
  complaints,
  bankLogs,
  onNavigatePortal,
  onOpenLogin,
  onOpenRequestHistory,
  onAcknowledgeRequest,
  onSubmitBankResponse,
}: BankOfficerPortalViewProps) {
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    complaints[0]?.id ?? 'CS-2026-00142'
  );
  const selected =
    complaints.find((c) => c.id === selectedCaseId) ?? complaints[0];

  const [activeNav, setActiveNav] = useState<'requests' | 'freeze' | 'log'>(
    'requests'
  );
  const [freezeOption, setFreezeOption] = useState(selected.freezeFormOption);
  const [frozenInput, setFrozenInput] = useState(
    formatINR(selected.frozenAmount)
  );
  const [lienInput, setLienInput] = useState(selected.lienReference);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const freezeSelectRef = useRef<HTMLSelectElement | null>(null);

  useEffect(() => {
    setFreezeOption(selected.freezeFormOption);
    setFrozenInput(formatINR(selected.frozenAmount));
    setLienInput(selected.lienReference);
    setAttachmentFile(null);
    setFeedback(null);
  }, [
    selected.id,
    selected.freezeFormOption,
    selected.frozenAmount,
    selected.lienReference,
  ]);

  const pendingAckCount = complaints.filter((c) => !c.acknowledged).length;
  const totalReported = complaints.reduce(
    (sum, c) => sum + c.reportedAmount,
    0
  );
  const totalFrozen = complaints.reduce((sum, c) => sum + c.frozenAmount, 0);
  const totalRecovered = complaints.reduce(
    (sum, c) => sum + c.recoveredAmount,
    0
  );
  const recoveredCase = complaints.find((c) => c.recoveredAmount > 0);

  const scrollToSection = (
    tab: 'requests' | 'freeze' | 'log',
    elementId: string,
    focusForm = false
  ) => {
    setActiveNav(tab);
    const el = document.getElementById(elementId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (focusForm) {
      setTimeout(() => freezeSelectRef.current?.focus(), 200);
    }
  };

  const handleAcknowledge = () => {
    onAcknowledgeRequest(selected.id);
    setFeedback(
      `Acknowledged ${selected.bankRequestId} (${selected.id}) at ${currentISTTimestamp()}.`
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFeedback(null);

    try {
      const parsedAmount = parseINRInput(frozenInput);
      const attachmentHash = attachmentFile
        ? await computeFileSha256(attachmentFile)
        : undefined;

      onSubmitBankResponse({
        caseId: selected.id,
        freezeOption,
        frozenAmount: parsedAmount,
        lienReference: lienInput.trim() || selected.lienReference,
        attachmentName: attachmentFile?.name,
        attachmentHash,
      });

      setAttachmentFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setFeedback(
        `Submitted bank response for ${selected.id}: ${freezeOption} (${formatINR(parsedAmount)}).`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen relative flex flex-col bg-dark-surface text-dark-on-surface">
      {/* Full-page WebGL Silk Shader Backdrop */}
      <SilkShaderCanvas variant="fixed" />
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-dark-surface/60 pointer-events-none z-0"
      />

      {/* Portal App Shell Header */}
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
            aria-label="Bank portal navigation"
            className="hidden lg:flex items-center gap-3 xl:gap-5 shrink-0"
          >
            <button
              type="button"
              onClick={() => scrollToSection('requests', 'incoming-requests')}
              className={`relative font-label text-label-lg py-5 transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
                activeNav === 'requests'
                  ? 'text-dark-primary'
                  : 'text-dark-on-surface-variant hover:text-dark-on-surface'
              }`}
            >
              Incoming
              {activeNav === 'requests' && (
                <motion.span
                  layoutId="bank-active-tab"
                  transition={SPRING_INDICATOR}
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-dark-primary rounded-full"
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('freeze', 'freeze-coordination')}
              className={`relative font-label text-label-lg py-5 transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
                activeNav === 'freeze'
                  ? 'text-dark-primary'
                  : 'text-dark-on-surface-variant hover:text-dark-on-surface'
              }`}
            >
              Freeze Status
              {activeNav === 'freeze' && (
                <motion.span
                  layoutId="bank-active-tab"
                  transition={SPRING_INDICATOR}
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-dark-primary rounded-full"
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('log', 'recovery-log')}
              className={`relative font-label text-label-lg py-5 transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
                activeNav === 'log'
                  ? 'text-dark-primary'
                  : 'text-dark-on-surface-variant hover:text-dark-on-surface'
              }`}
            >
              Recovery Log
              {activeNav === 'log' && (
                <motion.span
                  layoutId="bank-active-tab"
                  transition={SPRING_INDICATOR}
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-dark-primary rounded-full"
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => onNavigatePortal('victim')}
              className="font-label text-label-lg py-5 text-dark-on-surface-variant hover:text-dark-on-surface transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              Victim
            </button>
            <button
              type="button"
              onClick={() => onNavigatePortal('investigator')}
              className="font-label text-label-lg py-5 text-dark-on-surface-variant hover:text-dark-on-surface transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              Investigator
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
            <div className="hidden xl:flex flex-col items-end mr-gutter-xs max-w-[160px] shrink-0">
              <span className="font-label text-label-lg text-dark-on-surface whitespace-nowrap truncate w-full text-right">
                S. Deshmukh
              </span>
              <span className="font-label text-label-sm text-dark-on-surface-variant whitespace-nowrap truncate w-full text-right">
                Nodal Desk · Goa Region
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
              className="px-2.5 sm:px-gutter-sm py-2 min-h-[44px] min-w-[44px] sm:min-h-10 sm:min-w-10 whitespace-nowrap shrink-0"
            >
              <span
                className="material-symbols-outlined text-title-md"
                aria-hidden="true"
              >
                swap_horiz
              </span>
              <span className="sr-only">Switch Portal</span>
            </SpecularButton>

            <button
              type="button"
              onClick={() =>
                scrollToSection('freeze', 'freeze-coordination', true)
              }
              className="cs-btn-tactile inline-flex items-center justify-center gap-1.5 sm:gap-gutter-sm px-3 sm:px-gutter-md py-2 min-h-[44px] sm:min-h-10 rounded bg-dark-primary text-dark-on-primary font-label text-label-lg hover:bg-dark-primary-container hover:text-dark-on-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dark-primary whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span
                className="material-symbols-outlined text-title-md"
                aria-hidden="true"
              >
                upload_file
              </span>
              <span className="sm:hidden">Respond</span>
              <span className="hidden sm:inline">Upload Response</span>
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-gutter-lg sm:py-gutter-xl flex flex-col gap-gutter-lg sm:gap-gutter-xl">
        {/* Page Title & Role Isolation Notice */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md border-b border-dark-outline-variant pb-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-mono text-mono-sm text-dark-on-surface-variant">
              BANK COORDINATION DESK
            </span>
            <h1 className="font-headline text-headline-md sm:text-headline-lg text-dark-on-surface">
              Incoming Freeze Requests &amp; Recovery Coordination
            </h1>
            <p className="font-body text-body-md text-dark-on-surface-variant max-w-prose">
              Acknowledge police investigation directives, submit transaction
              hold metadata, update fund freeze statuses, and upload compliance
              documents.
            </p>
          </div>
          <div className="flex items-center gap-gutter-sm shrink-0 w-full md:w-auto">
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
              onClick={onOpenRequestHistory}
              className="w-full md:w-auto px-gutter-md py-2 min-h-[44px] sm:min-h-10 whitespace-nowrap shrink-0"
            >
              <span
                className="material-symbols-outlined text-title-md"
                aria-hidden="true"
              >
                history
              </span>
              <span>Request History</span>
            </SpecularButton>
          </div>
        </section>

        {/* Bank Overview Telemetry Strip */}
        <section
          aria-label="Bank coordination summary"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-gutter-md"
        >
          <article className="cs-interactive-card rounded-md bg-dark-surface-container-low/90 border border-dark-outline-variant hover:border-dark-outline p-3.5 sm:p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              Incoming Requests
            </span>
            <span className="font-headline text-title-lg sm:text-headline-md text-dark-on-surface tabular-nums">
              {complaints.length}
            </span>
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              {pendingAckCount} pending acknowledgment
            </span>
          </article>

          <article className="cs-interactive-card rounded-md bg-dark-surface-container-low/90 border border-dark-outline-variant hover:border-dark-outline p-3.5 sm:p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              Total Reported Exposure
            </span>
            <span className="font-headline text-title-lg sm:text-headline-md text-dark-on-surface tabular-nums">
              {formatINR(totalReported)}
            </span>
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              Across {complaints.length} Goa cases
            </span>
          </article>

          <article className="cs-interactive-card rounded-md bg-dark-surface-container-low/90 border border-dark-outline-variant hover:border-dark-outline p-3.5 sm:p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              Confirmed Frozen Funds
            </span>
            <span className="font-headline text-title-lg sm:text-headline-md text-dark-primary tabular-nums">
              {formatINR(totalFrozen)}
            </span>
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              Lien recorded in core banking
            </span>
          </article>

          <article className="cs-interactive-card rounded-md bg-dark-surface-container-low/90 border border-dark-outline-variant hover:border-dark-outline p-3.5 sm:p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              Returned / Recovered
            </span>
            <span className="font-headline text-title-lg sm:text-headline-md text-dark-on-surface tabular-nums">
              {formatINR(totalRecovered)}
            </span>
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              {recoveredCase
                ? `${recoveredCase.id} · ${recoveredCase.bankShort} ${recoveredCase.maskedAccount}`
                : 'Awaiting release confirmations'}
            </span>
          </article>
        </section>

        {/* Main 12-Column Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          {/* Left 7 Columns: Incoming Requests Queue & Selected Request Detail */}
          <section
            id="incoming-requests"
            className="lg:col-span-7 flex flex-col gap-gutter-lg"
          >
            {/* Incoming Requests Queue */}
            <div className="rounded-md bg-dark-surface-container-low/90 border border-dark-outline-variant overflow-hidden">
              <div className="px-4 sm:px-gutter-lg py-gutter-md border-b border-dark-outline-variant flex items-center justify-between gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <h2 className="font-title text-title-lg text-dark-on-surface">
                    Active Investigation Requests
                  </h2>
                  <span className="font-label text-label-sm text-dark-on-surface-variant">
                    Victim PII masked per Role-Based Access policy
                  </span>
                </div>
                <span className="font-mono text-mono-sm text-dark-on-surface-variant shrink-0">
                  {complaints.length} RECORDS
                </span>
              </div>

              {/* Mobile Tap Cards */}
              <div className="md:hidden divide-y divide-dark-outline-variant">
                {complaints.map((item) => {
                  const isSelected = item.id === selected.id;
                  return (
                    <button
                      key={`mob-bank-${item.id}`}
                      type="button"
                      onClick={() => setSelectedCaseId(item.id)}
                      className={`w-full text-left p-4 min-h-[68px] flex flex-col gap-1.5 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-dark-surface-container-high/70 border-l-2 border-l-dark-primary'
                          : 'hover:bg-dark-surface-container/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-mono text-mono-md tabular-nums ${
                            isSelected ? 'text-dark-primary' : 'text-dark-on-surface'
                          }`}
                        >
                          {item.id} · {item.bankShort}
                        </span>
                        <span className="font-mono text-mono-md text-dark-on-surface tabular-nums">
                          {formatINR(item.reportedAmount)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-label-sm text-dark-on-surface-variant truncate">
                          {item.maskedAccount} · {item.freezeStatus}
                        </span>
                        <span className="font-mono text-mono-sm text-dark-primary tabular-nums shrink-0">
                          Frozen {formatINR(item.frozenAmount)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-dark-outline-variant bg-dark-surface-container">
                      <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-dark-on-surface-variant">
                        Request / Case
                      </th>
                      <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-dark-on-surface-variant">
                        Bank &amp; Account
                      </th>
                      <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-dark-on-surface-variant text-right">
                        Reported
                      </th>
                      <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-dark-on-surface-variant text-right">
                        Frozen
                      </th>
                      <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-dark-on-surface-variant">
                        Freeze Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-dark-outline-variant">
                    {complaints.map((item) => {
                      const isSelected = item.id === selected.id;
                      return (
                        <tr
                          key={item.id}
                          onClick={() => setSelectedCaseId(item.id)}
                          className={`transition-colors duration-state-change cursor-pointer ${
                            isSelected
                              ? 'bg-dark-surface-container-high/60'
                              : 'hover:bg-dark-surface-container/60'
                          }`}
                        >
                          <td className="px-gutter-md py-gutter-md">
                            <div
                              className={`font-mono text-mono-md tabular-nums ${
                                isSelected
                                  ? 'text-dark-primary'
                                  : 'text-dark-on-surface'
                              }`}
                            >
                              {item.id}
                            </div>
                            <div className="font-label text-label-sm text-dark-on-surface-variant">
                              {item.stationShort}
                            </div>
                          </td>
                          <td className="px-gutter-md py-gutter-md font-mono text-mono-sm text-dark-on-surface whitespace-nowrap">
                            {item.bankShort} · {item.maskedAccount}
                          </td>
                          <td className="px-gutter-md py-gutter-md font-mono text-mono-md text-dark-on-surface text-right tabular-nums whitespace-nowrap">
                            {formatINR(item.reportedAmount)}
                          </td>
                          <td
                            className={`px-gutter-md py-gutter-md font-mono text-mono-md text-right tabular-nums whitespace-nowrap ${
                              isSelected
                                ? 'text-dark-primary'
                                : 'text-dark-on-surface-variant'
                            }`}
                          >
                            {formatINR(item.frozenAmount)}
                          </td>
                          <td className="px-gutter-md py-gutter-md whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${
                                isSelected
                                  ? 'bg-dark-surface-container border border-dark-primary/40 text-dark-on-surface'
                                  : item.freezeStatus === 'Info Submitted'
                                    ? 'bg-dark-surface-container-high border border-dark-outline-variant text-dark-on-surface-variant'
                                    : 'bg-dark-surface-container-high border border-dark-outline-variant text-dark-on-surface'
                              }`}
                            >
                              {item.freezeStatus}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Selected Request Details & Transaction Information */}
            <AnimatePresence mode="wait">
              <motion.article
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
                className="rounded-md bg-dark-surface-container-low/90 border border-dark-outline-variant p-4 sm:p-gutter-lg flex flex-col gap-gutter-lg"
              >
                <header className="flex flex-wrap items-start justify-between gap-gutter-md pb-gutter-md border-b border-dark-outline-variant">
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <span className="font-mono text-mono-md text-dark-primary tabular-nums">
                      {selected.bankRequestId}
                    </span>
                    <span className="px-gutter-sm py-gutter-xs rounded-full bg-dark-surface-container-high border border-dark-outline-variant font-label text-label-sm text-dark-on-surface">
                      Complaint {selected.id}
                    </span>
                  </div>
                  <h2 className="font-title text-title-lg text-dark-on-surface">
                    Transaction Hold &amp; Trail Verification
                  </h2>
                </div>
                <span className="font-mono text-mono-sm text-dark-on-surface-variant">
                  {selected.bankRequestTimestamp}
                </span>
              </header>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <div className="rounded bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-dark-on-surface-variant">
                    Requesting Authority
                  </span>
                  <span className="font-body text-body-md text-dark-on-surface">
                    {selected.assignedStation}
                  </span>
                </div>
                <div className="rounded bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-dark-on-surface-variant">
                    Target Beneficiary Account
                  </span>
                  <span className="font-mono text-mono-md text-dark-on-surface">
                    {selected.bankName} · {selected.maskedAccount}
                  </span>
                </div>
                <div className="rounded bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-dark-on-surface-variant">
                    Inbound UTR &amp; Channel
                  </span>
                  <span className="font-mono text-mono-md text-dark-on-surface tabular-nums">
                    {selected.inboundChannel}
                  </span>
                </div>
                <div className="rounded bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-dark-on-surface-variant">
                    Outbound Hop Identified
                  </span>
                  <span className="font-mono text-mono-md text-dark-on-surface">
                    {selected.outboundHop}
                  </span>
                </div>
              </div>

              <div className="rounded bg-dark-surface-container border border-dark-outline-variant p-gutter-md grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
                <div>
                  <span className="block font-label text-label-sm text-dark-on-surface-variant">
                    Requested Freeze
                  </span>
                  <span className="font-mono text-mono-md text-dark-on-surface tabular-nums">
                    {formatINR(selected.reportedAmount)}
                  </span>
                </div>
                <div>
                  <span className="block font-label text-label-sm text-dark-on-surface-variant">
                    Confirmed Frozen
                  </span>
                  <span className="font-mono text-mono-md text-dark-primary tabular-nums">
                    {formatINR(selected.frozenAmount)}
                  </span>
                </div>
                <div>
                  <span className="block font-label text-label-sm text-dark-on-surface-variant">
                    Lien Reference
                  </span>
                  <span className="font-mono text-mono-md text-dark-on-surface">
                    {selected.lienReference}
                  </span>
                </div>
              </div>
              </motion.article>
            </AnimatePresence>
          </section>

          {/* Right 5 Columns: Update Freeze Status & Recovery Log */}
          <aside className="lg:col-span-5 flex flex-col gap-gutter-lg">
            {/* Update Freeze Status & Upload Response Form */}
            <section
              id="freeze-coordination"
              className="rounded-md bg-dark-surface-container-low/90 border border-dark-outline-variant p-4 sm:p-gutter-lg flex flex-col gap-gutter-md"
            >
              <header className="flex items-start justify-between gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <h2 className="font-title text-title-lg text-dark-on-surface">
                    Update Fund Freeze Status
                  </h2>
                  <p className="font-body text-body-md text-dark-on-surface-variant">
                    Record verified lien amounts and upload signed bank response
                    documents for {selected.id}.
                  </p>
                </div>
                <span
                  className="material-symbols-outlined text-dark-primary"
                  aria-hidden="true"
                >
                  gavel
                </span>
              </header>

              <form
                onSubmit={handleSubmit}
                className="flex flex-col gap-gutter-md"
              >
                <label className="w-full flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-lg text-dark-on-surface">
                    Freeze Status
                  </span>
                  <select
                    ref={freezeSelectRef}
                    value={freezeOption}
                    onChange={(e) => setFreezeOption(e.target.value)}
                    className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-md py-2.5 min-h-[44px] font-body text-body-md text-dark-on-surface focus:border-dark-primary focus:ring-1 focus:ring-dark-primary focus:outline-none"
                  >
                    <option>Partial Fund Freeze Recorded</option>
                    <option>Acknowledged — Under Review</option>
                    <option>Full Fund Freeze Recorded</option>
                    <option>No Balance Available</option>
                    <option>Recovery Released</option>
                  </select>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <label className="w-full flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-lg text-dark-on-surface">
                      Frozen Amount (INR)
                    </span>
                    <input
                      type="text"
                      value={frozenInput}
                      onChange={(e) => setFrozenInput(e.target.value)}
                      className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-md py-2.5 min-h-[44px] font-mono text-mono-md text-dark-on-surface focus:border-dark-primary focus:ring-1 focus:ring-dark-primary focus:outline-none"
                    />
                  </label>

                  <label className="w-full flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-lg text-dark-on-surface">
                      Bank Lien Reference
                    </span>
                    <input
                      type="text"
                      value={lienInput}
                      onChange={(e) => setLienInput(e.target.value)}
                      className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-md py-2.5 min-h-[44px] font-mono text-mono-md text-dark-on-surface focus:border-dark-primary focus:ring-1 focus:ring-dark-primary focus:outline-none"
                    />
                  </label>
                </div>

                <label className="rounded-md border border-dashed border-dark-outline bg-dark-surface-container-lowest p-4 min-h-[56px] flex items-center justify-between gap-gutter-md cursor-pointer hover:border-dark-primary transition-colors duration-state-change">
                  <div className="flex items-center gap-gutter-sm min-w-0">
                    <span
                      className="material-symbols-outlined text-dark-primary shrink-0"
                      aria-hidden="true"
                    >
                      description
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="font-label text-label-lg text-dark-on-surface truncate">
                        {attachmentFile
                          ? attachmentFile.name
                          : 'Attach Response Document'}
                      </span>
                      <span className="font-label text-label-sm text-dark-on-surface-variant">
                        PDF statement or lien confirmation (SHA-256 sealed)
                      </span>
                    </div>
                  </div>
                  <span className="font-mono text-mono-sm text-dark-primary shrink-0">
                    BROWSE
                  </span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="sr-only"
                    accept=".pdf,.csv,.png,.jpg"
                    onChange={(e) =>
                      setAttachmentFile(
                        e.target.files && e.target.files[0]
                          ? e.target.files[0]
                          : null
                      )
                    }
                  />
                </label>

                <AnimatePresence>
                  {feedback && (
                    <motion.p
                      key={feedback}
                      role="status"
                      {...LIST_ITEM_ANIMATE}
                      className="font-mono text-mono-sm text-dark-primary bg-dark-surface-container border border-dark-outline-variant rounded px-gutter-md py-gutter-sm"
                    >
                      {feedback}
                    </motion.p>
                  )}
                </AnimatePresence>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm pt-gutter-xs">
                  <button
                    type="button"
                    onClick={handleAcknowledge}
                    className="cs-btn-tactile inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 min-h-[44px] sm:min-h-10 rounded bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant font-label text-label-lg hover:bg-dark-surface-container-highest focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dark-primary whitespace-nowrap cursor-pointer"
                  >
                    Acknowledge Request
                  </button>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="cs-btn-tactile inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 min-h-[44px] sm:min-h-10 rounded bg-dark-primary text-dark-on-primary font-label text-label-lg hover:bg-dark-primary-container hover:text-dark-on-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dark-primary disabled:opacity-60 whitespace-nowrap cursor-pointer"
                  >
                    {isSubmitting ? 'Submitting...' : 'Submit Bank Response'}
                  </button>
                </div>
              </form>
            </section>

            {/* Recovery & Compliance Updates */}
            <section
              id="recovery-log"
              className="rounded-md bg-dark-surface-container-low/90 border border-dark-outline-variant p-4 sm:p-gutter-lg flex flex-col gap-gutter-md"
            >
              <header className="flex items-center justify-between gap-gutter-md">
                <h2 className="font-title text-title-lg text-dark-on-surface">
                  Recovery &amp; Compliance Log
                </h2>
                <span className="font-mono text-mono-sm text-dark-on-surface-variant">
                  AUDIT TRAIL
                </span>
              </header>

              <ul className="flex flex-col gap-gutter-sm">
                <AnimatePresence initial={false}>
                  {bankLogs.slice(0, 4).map((entry) => (
                    <motion.li
                      key={entry.id}
                      {...LIST_ITEM_ANIMATE}
                      className="rounded bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs"
                    >
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <span
                          className={`font-mono text-mono-sm ${
                            entry.caseId === selected.id
                              ? 'text-dark-primary'
                              : 'text-dark-on-surface'
                          }`}
                        >
                          {entry.caseId} · {entry.bankAccount}
                        </span>
                        <span className="font-mono text-mono-sm text-dark-on-surface-variant shrink-0">
                          {entry.timestamp}
                        </span>
                      </div>
                      <p className="font-body text-body-md text-dark-on-surface-variant">
                        {entry.summary}
                      </p>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </section>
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
              onClick={() => onNavigatePortal('victim')}
              className="font-label text-label-sm text-dark-on-surface-variant hover:text-dark-on-surface cursor-pointer"
            >
              Victim Portal
            </button>
            <button
              type="button"
              onClick={() => onNavigatePortal('investigator')}
              className="font-label text-label-sm text-dark-on-surface-variant hover:text-dark-on-surface cursor-pointer"
            >
              Investigator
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
