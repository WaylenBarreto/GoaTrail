import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { getSpecularColors, useTheme } from '../context/ThemeContext';
import {
  CaseNotification,
  ComplaintRecord,
  EvidenceItem,
  PortalView,
  RagQueryResult,
} from '../types/cybershield';
import { BrandLogo } from './BrandLogo';
import {
  computeFileSha256,
  computeStringSha256,
  currentISTTimestamp,
  formatFileSize,
  formatINR,
} from '../utils/crypto';
import { validateUploadedFile } from '../utils/fileValidation';
import {
  EASE_EXIT,
  EASE_SETTLE,
  LIST_ITEM_ANIMATE,
  SPRING_INDICATOR,
} from '../utils/motion';
import { SilkShaderCanvas } from './SilkShaderCanvas';
import { SpecularButton } from './SpecularButton';

interface VictimPortalViewProps {
  complaints: ComplaintRecord[];
  activeCaseId: string;
  onSelectCase: (caseId: string) => void;
  onNavigatePortal: (portal: PortalView) => void;
  onOpenAdditionalInfo: (caseId: string) => void;
  onAddEvidence: (
    caseId: string,
    evidence: EvidenceItem,
    fileBase64?: string
  ) => void | Promise<void>;
  onMarkUpdatesRead: (caseId: string) => void | Promise<void>;
  onOpenReportModal?: () => void;
  onQueryRag?: (question: string, caseId?: string) => Promise<RagQueryResult>;
  notifications?: CaseNotification[];
}

export function VictimPortalView({
  complaints,
  activeCaseId,
  onSelectCase,
  onNavigatePortal,
  onOpenAdditionalInfo,
  onAddEvidence,
  onMarkUpdatesRead,
  onOpenReportModal,
  onQueryRag,
  notifications = [],
}: VictimPortalViewProps) {
  const { isDark } = useTheme();
  const specular = getSpecularColors(isDark, 0.06);

  const complaint =
    complaints.find((c) => c.id === activeCaseId) ?? complaints[0];

  const [activeNav, setActiveNav] = useState<
    'complaints' | 'evidence' | 'updates'
  >('complaints');
  const [category, setCategory] = useState('UPI Transaction Receipt');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [evidenceNote, setEvidenceNote] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isSealing, setIsSealing] = useState(false);
  const [uploadFeedback, setUploadFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [ragQuestion, setRagQuestion] = useState('');
  const [ragBusy, setRagBusy] = useState(false);
  const [ragAnswer, setRagAnswer] = useState<RagQueryResult | null>(null);
  const [ragError, setRagError] = useState<string | null>(null);

  if (!complaint) {
    return (
      <div className="min-h-screen relative flex flex-col bg-dark-surface text-dark-on-surface">
        <SilkShaderCanvas variant="fixed" />
        <div
          aria-hidden="true"
          className="fixed inset-0 bg-dark-surface/60 pointer-events-none z-0"
        />
        <main className="relative z-10 flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-gutter-xl flex flex-col items-center justify-center text-center gap-gutter-md">
          <div className="rounded-md bg-dark-surface-container border border-dark-outline-variant p-gutter-xl flex flex-col items-center gap-gutter-md max-w-lg w-full">
            <span className="material-symbols-outlined text-4xl text-dark-primary">
              folder_open
            </span>
            <h1 className="font-headline text-headline-md text-dark-on-surface">
              No Complaints Filed Yet
            </h1>
            <p className="font-body text-body-md text-dark-on-surface-variant">
              File a complaint to track investigation progress, seal SHA-256
              evidence documents, and follow bank freeze updates in real time.
            </p>
            {onOpenReportModal && (
              <button
                type="button"
                onClick={onOpenReportModal}
                className="cs-btn-tactile px-gutter-lg py-gutter-sm rounded bg-dark-primary text-dark-on-primary font-label text-label-lg cursor-pointer"
              >
                Report Cyber Fraud
              </button>
            )}
          </div>
        </main>
      </div>
    );
  }

  const unrecoveredAmount = Math.max(
    0,
    complaint.reportedAmount -
      Math.max(complaint.frozenAmount, complaint.recoveredAmount)
  );
  const newUpdatesCount = complaint.updates.filter((u) => u.isNew).length;

  const handleFileChange = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const candidate = files[0];
    const checkRes = await validateUploadedFile(candidate);
    if (!checkRes.valid) {
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setUploadFeedback(checkRes.error || 'Unsupported or invalid file.');
      return;
    }
    setSelectedFile(candidate);
    setUploadFeedback(`Verified ${checkRes.kind?.toUpperCase()} document: ${candidate.name}`);
  };

  const handleDrop = async (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (!e.dataTransfer.files || e.dataTransfer.files.length === 0) return;
    const candidate = e.dataTransfer.files[0];
    const checkRes = await validateUploadedFile(candidate);
    if (!checkRes.valid) {
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setUploadFeedback(checkRes.error || 'Unsupported or invalid file.');
      return;
    }
    setSelectedFile(candidate);
    setUploadFeedback(`Verified ${checkRes.kind?.toUpperCase()} document: ${candidate.name}`);
  };

  const handleSubmitEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile && !evidenceNote.trim()) {
      setUploadFeedback('Select a file or enter an evidence note before sealing.');
      return;
    }

    setIsSealing(true);
    setUploadFeedback(null);

    try {
      let fileBase64: string | undefined;
      if (selectedFile) {
        const checkRes = await validateUploadedFile(selectedFile);
        if (!checkRes.valid) {
          setUploadFeedback(checkRes.error || 'Invalid file blocked.');
          setIsSealing(false);
          return;
        }
        const bytes = new Uint8Array(await selectedFile.arrayBuffer());
        let binary = '';
        for (const byte of bytes) binary += String.fromCharCode(byte);
        fileBase64 = btoa(binary);
      }

      const fileName = selectedFile
        ? selectedFile.name
        : `Evidence_Note_${complaint.id}_${complaint.evidence.length + 1}.txt`;
      const fileSize = selectedFile
        ? formatFileSize(selectedFile.size)
        : `${Math.max(1, Math.ceil(evidenceNote.trim().length / 1024))} KB`;
      const sha256 = selectedFile
        ? await computeFileSha256(selectedFile)
        : await computeStringSha256(`${fileName}:${evidenceNote.trim()}`);

      const newEvidence: EvidenceItem = {
        id: `ev-${Date.now()}`,
        fileName,
        fileSize,
        sha256,
        category,
        note: evidenceNote.trim() || undefined,
        uploadedAt: currentISTTimestamp(),
      };

      await onAddEvidence(complaint.id, newEvidence, fileBase64);
      setSelectedFile(null);
      setEvidenceNote('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setUploadFeedback(`Sealed SHA-256 & indexed ${fileName} to case vault.`);
    } catch (err) {
      setUploadFeedback(
        err instanceof Error
          ? err.message
          : 'Could not compute SHA-256 or run OCR. The evidence was not recorded.'
      );
    } finally {
      setIsSealing(false);
    }
  };

  const handleAskRag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onQueryRag || !ragQuestion.trim() || ragBusy) return;
    setRagBusy(true);
    setRagError(null);
    try {
      const res = await onQueryRag(ragQuestion.trim(), complaint.id);
      setRagAnswer(res);
    } catch (err) {
      setRagError(err instanceof Error ? err.message : 'Evidence RAG query failed.');
    } finally {
      setRagBusy(false);
    }
  };

  const scrollToSection = (
    tab: 'complaints' | 'evidence' | 'updates',
    elementId: string
  ) => {
    setActiveNav(tab);
    const el = document.getElementById(elementId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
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

      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-gutter-lg sm:py-gutter-xl flex flex-col gap-gutter-lg sm:gap-gutter-xl">
        {/* In-page Workspace Section Tabs */}
        <nav
          aria-label="Victim workspace sections"
          className="flex items-center gap-5 border-b border-dark-outline-variant overflow-x-auto"
        >
          <button
            type="button"
            onClick={() => scrollToSection('complaints', 'complaints')}
            className={`relative font-label text-label-lg py-2.5 transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
              activeNav === 'complaints'
                ? 'text-dark-primary'
                : 'text-dark-on-surface-variant hover:text-dark-on-surface'
            }`}
          >
            Complaints
            {activeNav === 'complaints' && (
              <motion.span
                layoutId="victim-active-tab"
                transition={SPRING_INDICATOR}
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-dark-primary rounded-full"
              />
            )}
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('evidence', 'evidence-upload')}
            className={`relative font-label text-label-lg py-2.5 transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
              activeNav === 'evidence'
                ? 'text-dark-primary'
                : 'text-dark-on-surface-variant hover:text-dark-on-surface'
            }`}
          >
            Evidence
            {activeNav === 'evidence' && (
              <motion.span
                layoutId="victim-active-tab"
                transition={SPRING_INDICATOR}
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-dark-primary rounded-full"
              />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              scrollToSection('updates', 'updates');
              onMarkUpdatesRead(complaint.id);
            }}
            className={`relative font-label text-label-lg py-2.5 transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
              activeNav === 'updates'
                ? 'text-dark-primary'
                : 'text-dark-on-surface-variant hover:text-dark-on-surface'
            }`}
          >
            Updates
            {activeNav === 'updates' && (
              <motion.span
                layoutId="victim-active-tab"
                transition={SPRING_INDICATOR}
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-dark-primary rounded-full"
              />
            )}
          </button>
        </nav>
        {/* Page Title */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md border-b border-dark-outline-variant pb-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-mono text-mono-sm text-dark-on-surface-variant">
              VICTIM DASHBOARD
            </span>
            <h1 className="font-headline text-headline-md sm:text-headline-lg text-dark-on-surface">
              Complaint Tracking &amp; Evidence Vault
            </h1>
            <p className="font-body text-body-md text-dark-on-surface-variant max-w-prose">
              Monitor investigation status, review bank coordination updates,
              and upload SHA-256 sealed supporting evidence for your complaint.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-gutter-sm shrink-0 w-full md:w-auto">
            <label className="w-full sm:w-auto">
              <span className="sr-only">Active Complaint Record</span>
              <select
                aria-label="Active Complaint Record"
                value={complaint.id}
                onChange={(e) => onSelectCase(e.target.value)}
                className="w-full sm:w-auto rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-md py-2 min-h-[44px] sm:min-h-10 font-mono text-mono-md text-dark-on-surface focus:border-dark-primary focus:ring-1 focus:ring-dark-primary focus:outline-none"
              >
                {complaints.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id} · {c.victimName}
                  </option>
                ))}
              </select>
            </label>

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
              onClick={() => onOpenAdditionalInfo(complaint.id)}
              className="w-full sm:w-auto px-gutter-md py-2 min-h-[44px] sm:min-h-10 whitespace-nowrap shrink-0"
            >
              <span
                className="material-symbols-outlined text-title-md"
                aria-hidden="true"
              >
                description
              </span>
              <span>Submit Additional Info</span>
            </SpecularButton>
          </div>
        </section>

        {/* Financial & Case Summary Strip (Reported vs Frozen vs Recovered) */}
        <AnimatePresence mode="wait">
          <motion.section
            key={`summary-${complaint.id}`}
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
            aria-label="Complaint financial summary"
            className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-gutter-md"
          >
            <article className="cs-interactive-card rounded-md bg-dark-surface-container-low border border-dark-outline-variant hover:border-dark-outline p-3.5 sm:p-gutter-md flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-dark-on-surface-variant">
                Reported Loss ({complaint.id})
              </span>
              <span className="font-headline text-title-lg sm:text-headline-md text-dark-on-surface tabular-nums">
                {formatINR(complaint.reportedAmount)}
              </span>
              <span className="font-label text-label-sm text-dark-on-surface-variant">
                {complaint.fraudType} · {complaint.location}
              </span>
            </article>

            <article className="cs-interactive-card rounded-md bg-dark-surface-container-low border border-dark-outline-variant hover:border-dark-outline p-3.5 sm:p-gutter-md flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-dark-on-surface-variant">
                Confirmed Frozen Funds
              </span>
              <span className="font-headline text-title-lg sm:text-headline-md text-dark-primary tabular-nums">
                {formatINR(complaint.frozenAmount)}
              </span>
              <span className="font-label text-label-sm text-dark-on-surface-variant">
                {complaint.bankName} · {complaint.maskedAccount}
              </span>
            </article>

            <article className="cs-interactive-card rounded-md bg-dark-surface-container-low border border-dark-outline-variant hover:border-dark-outline p-3.5 sm:p-gutter-md flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-dark-on-surface-variant">
                Returned / Recovered
              </span>
              <span className="font-headline text-title-lg sm:text-headline-md text-dark-on-surface tabular-nums">
                {formatINR(complaint.recoveredAmount)}
              </span>
              <span className="font-label text-label-sm text-dark-on-surface-variant">
                {complaint.recoveredAmount > 0
                  ? 'Released against court authorization'
                  : 'Awaiting bank & legal clearance'}
              </span>
            </article>

            <article className="cs-interactive-card rounded-md bg-dark-surface-container-low border border-dark-outline-variant hover:border-dark-outline p-3.5 sm:p-gutter-md flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-dark-on-surface-variant">
                Unrecovered Balance
              </span>
              <span className="font-headline text-title-lg sm:text-headline-md text-dark-on-surface-variant tabular-nums">
                {formatINR(unrecoveredAmount)}
              </span>
              <span className="font-label text-label-sm text-dark-on-surface-variant">
                Under active trail analysis
              </span>
            </article>
          </motion.section>
        </AnimatePresence>

        {/* Prominent Centerpiece: Upload Supporting Evidence */}
        <section
          id="evidence-upload"
          className="max-w-4xl w-full mx-auto rounded-md bg-dark-surface-container-low border border-dark-outline-variant p-5 sm:p-gutter-xl flex flex-col gap-gutter-md shadow-lg"
        >
          <header className="flex flex-wrap items-center justify-between gap-gutter-md text-left">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-mono text-mono-sm text-dark-primary">
                ACTIVE CASE · {complaint.id}
              </span>
              <h2 className="font-headline text-headline-sm sm:text-headline-md text-dark-on-surface">
                Upload Supporting Evidence
              </h2>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                Submit payment screenshots, bank statements, or chat transcripts. Every file is sealed with SHA-256 and automatically indexed for rapid triage.
              </p>
            </div>
            <div className="w-12 h-12 rounded-md bg-dark-surface-container border border-dark-outline-variant flex items-center justify-center shrink-0">
              <span
                className="material-symbols-outlined text-headline-sm text-dark-primary"
                aria-hidden="true"
              >
                upload_file
              </span>
            </div>
          </header>

          <form
            onSubmit={handleSubmitEvidence}
            className="flex flex-col gap-gutter-md"
          >
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`rounded-md border-2 border-dashed bg-dark-surface-container-lowest p-6 sm:p-10 min-h-[180px] flex flex-col items-center justify-center text-center gap-gutter-sm cursor-pointer transition-[transform,border-color,background-color] duration-200 ${
                isDragging
                  ? 'border-dark-primary bg-dark-surface-container scale-[1.01]'
                  : selectedFile
                    ? 'border-dark-primary'
                    : 'border-dark-outline hover:border-dark-primary'
              }`}
            >
              <span
                className="material-symbols-outlined text-[42px] text-dark-primary"
                aria-hidden="true"
              >
                cloud_upload
              </span>
              <span className="font-title text-title-md text-dark-on-surface">
                {selectedFile
                  ? `${selectedFile.name} (${formatFileSize(selectedFile.size)})`
                  : 'Click to browse or drag & drop evidence file here'}
              </span>
              <span className="font-body text-body-sm text-dark-on-surface-variant">
                Supports PDF, PNG, JPG, TXT, CSV up to 25 MB · Encrypted at rest &amp; SHA-256 verified
              </span>
              <input
                ref={fileInputRef}
                type="file"
                className="sr-only"
                accept=".pdf,.png,.jpg,.jpeg,.txt,.csv"
                onChange={(e) => handleFileChange(e.target.files)}
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="w-full flex flex-col gap-gutter-xs">
                <span className="font-label text-label-lg text-dark-on-surface">
                  Evidence Category
                </span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-md py-2.5 min-h-[44px] font-body text-body-md text-dark-on-surface focus:border-dark-primary focus:ring-1 focus:ring-dark-primary focus:outline-none"
                >
                  <option>UPI Transaction Receipt</option>
                  <option>Bank SMS / Account Statement</option>
                  <option>Suspect Chat or Call Recording</option>
                  <option>Additional Information</option>
                </select>
              </label>

              <label className="w-full flex flex-col gap-gutter-xs">
                <span className="font-label text-label-lg text-dark-on-surface">
                  Evidence Note
                </span>
                <input
                  type="text"
                  value={evidenceNote}
                  onChange={(e) => setEvidenceNote(e.target.value)}
                  placeholder="e.g. Screenshot of second UPI collect prompt at 09:12 IST"
                  className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-md py-2.5 min-h-[44px] font-body text-body-md text-dark-on-surface placeholder:text-dark-outline focus:border-dark-primary focus:ring-1 focus:ring-dark-primary focus:outline-none"
                />
              </label>
            </div>

            <AnimatePresence>
              {uploadFeedback && (
                <motion.p
                  key={uploadFeedback}
                  role="status"
                  {...LIST_ITEM_ANIMATE}
                  className="font-mono text-mono-sm text-dark-primary bg-dark-surface-container border border-dark-outline-variant rounded px-gutter-md py-gutter-sm"
                >
                  {uploadFeedback}
                </motion.p>
              )}
            </AnimatePresence>

            <button
              type="submit"
              disabled={isSealing}
              className="cs-btn-tactile w-full sm:w-auto sm:min-w-[240px] sm:self-center inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-3 min-h-[46px] rounded bg-dark-primary text-dark-on-primary font-label text-label-lg hover:bg-dark-primary-container hover:text-dark-on-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dark-primary disabled:opacity-60 cursor-pointer"
            >
              <span>
                {isSealing
                  ? 'Computing SHA-256 Digest...'
                  : 'Upload & Seal Evidence'}
              </span>
            </button>
          </form>
        </section>

        {/* Main 12-Column Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          {/* Left 7 Columns: Complaint Details & Investigation Timeline */}
          <section
            id="complaints"
            className="lg:col-span-7 flex flex-col gap-gutter-lg"
          >
            {/* Active Complaint Card */}
            <AnimatePresence mode="wait">
              <motion.article
                key={complaint.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  transition: { duration: 0.22, ease: EASE_SETTLE },
                }}
                exit={{
                  opacity: 0,
                  y: -4,
                  transition: { duration: 0.14, ease: EASE_EXIT },
                }}
                className="rounded-md bg-dark-surface-container-low border border-dark-outline-variant p-4 sm:p-gutter-lg flex flex-col gap-gutter-lg"
              >
              <header className="flex flex-wrap items-start justify-between gap-gutter-md pb-gutter-md border-b border-dark-outline-variant">
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <span className="font-mono text-mono-md text-dark-primary tabular-nums">
                      {complaint.id}
                    </span>
                    <span className="px-gutter-sm py-gutter-xs rounded-full bg-dark-surface-container-high border border-dark-outline-variant font-label text-label-sm text-dark-on-surface">
                      {complaint.statusLabel}
                    </span>
                    <span className="px-gutter-sm py-gutter-xs rounded-full bg-dark-surface-container border border-dark-outline-variant font-label text-label-sm text-dark-on-surface-variant">
                      Priority: {complaint.priority}
                    </span>
                  </div>
                  <h2 className="font-title text-title-lg text-dark-on-surface">
                    {complaint.title}
                  </h2>
                </div>
                <span className="font-label text-label-sm text-dark-on-surface-variant">
                  Updated {complaint.lastUpdated}
                </span>
              </header>

              {/* Case Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <div className="rounded bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-dark-on-surface-variant">
                    Assigned Station
                  </span>
                  <span className="font-body text-body-md text-dark-on-surface">
                    {complaint.assignedStation}
                  </span>
                </div>
                <div className="rounded bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-dark-on-surface-variant">
                    Investigating Officer
                  </span>
                  <span className="font-body text-body-md text-dark-on-surface">
                    {complaint.investigatorName}
                  </span>
                </div>
                <div className="rounded bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-dark-on-surface-variant">
                    Reported Transaction Reference
                  </span>
                  <span className="font-mono text-mono-md text-dark-on-surface tabular-nums">
                    {complaint.utrReference}
                  </span>
                </div>
                <div className="rounded bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-dark-on-surface-variant">
                    Suspect Identifier (Masked)
                  </span>
                  <span className="font-mono text-mono-md text-dark-on-surface">
                    {complaint.suspectIdentifier}
                  </span>
                </div>
              </div>

              {/* 5-Step Investigation Timeline */}
              <div className="flex flex-col gap-gutter-md pt-gutter-sm">
                <h3 className="font-title text-title-md text-dark-on-surface">
                  Investigation &amp; Recovery Timeline
                </h3>
                <ol className="flex flex-col gap-gutter-sm">
                  {complaint.timeline.map((step) => {
                    const isCompleted = step.state === 'Completed';
                    const isInProgress = step.state === 'In Progress';
                    return (
                      <li
                        key={step.stepNumber}
                        className={`rounded p-gutter-md flex items-start justify-between gap-gutter-md border ${
                          isInProgress
                            ? 'bg-dark-surface-container-high border-dark-primary/40'
                            : 'bg-dark-surface-container border-dark-outline-variant'
                        }`}
                      >
                        <div className="flex items-start gap-gutter-sm">
                          <span
                            className={`material-symbols-outlined mt-0.5 ${
                              isCompleted || isInProgress
                                ? 'text-dark-primary'
                                : 'text-dark-on-surface-variant'
                            }`}
                            aria-hidden="true"
                          >
                            {isCompleted
                              ? 'check_circle'
                              : isInProgress
                                ? 'pending'
                                : 'schedule'}
                          </span>
                          <div className="flex flex-col gap-gutter-xs">
                            <span
                              className={`font-label text-label-lg ${
                                step.state === 'Awaiting Response'
                                  ? 'text-dark-on-surface-variant'
                                  : 'text-dark-on-surface'
                              }`}
                            >
                              {step.title}
                            </span>
                            <span className="font-body text-body-md text-dark-on-surface-variant">
                              {step.description}
                            </span>
                          </div>
                        </div>
                        <span
                          className={`font-mono text-mono-sm shrink-0 ${
                            isCompleted
                              ? 'text-dark-primary'
                              : isInProgress
                                ? 'text-dark-on-surface'
                                : 'text-dark-on-surface-variant'
                          }`}
                        >
                          {step.state}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>
              </motion.article>
            </AnimatePresence>
          </section>

          {/* Right 5 Columns: Sealed Evidence Vault, Q&A & Authorized Updates */}
          <aside className="lg:col-span-5 flex flex-col gap-gutter-lg">
            {/* Sealed Evidence Vault List & Assistant */}
            <section
              className="rounded-md bg-dark-surface-container-low border border-dark-outline-variant p-4 sm:p-gutter-lg flex flex-col gap-gutter-md"
            >
              {/* Sealed Evidence Vault List */}
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-lg text-dark-on-surface">
                    Submitted Evidence ({complaint.evidence.length})
                  </span>
                  <span className="font-mono text-mono-sm text-dark-on-surface-variant">
                    SHA-256 VERIFIED
                  </span>
                </div>

                <ul className="flex flex-col gap-gutter-xs">
                  <AnimatePresence initial={false}>
                    {complaint.evidence.map((item) => (
                      <motion.li
                        key={item.id}
                        {...LIST_ITEM_ANIMATE}
                        className="rounded bg-dark-surface-container border border-dark-outline-variant p-gutter-sm flex items-center justify-between gap-gutter-sm"
                      >
                        <div className="flex flex-col min-w-0 gap-0.5">
                          <span className="font-mono text-mono-sm text-dark-on-surface truncate">
                            {item.fileName}
                          </span>
                          <span className="font-mono text-mono-sm text-dark-on-surface-variant">
                            {item.fileSize} · <span className="break-all">{item.sha256}</span>
                          </span>
                          {(item.ocrMethod || item.chunkCount) && (
                            <span className="font-mono text-xs text-dark-primary">
                              Document Indexed · Text Extracted
                            </span>
                          )}
                          {item.extractedIdentifiers && item.extractedIdentifiers.length > 0 && (
                            <span className="font-mono text-xs text-dark-on-surface-variant">
                              Signals: {item.extractedIdentifiers.join(', ')}
                            </span>
                          )}
                          {item.extractedTextPreview && (
                            <span className="font-body text-xs text-dark-on-surface-variant line-clamp-2">
                              {item.extractedTextPreview}
                            </span>
                          )}
                        </div>
                        <span
                          className="material-symbols-outlined text-dark-primary shrink-0"
                          aria-hidden="true"
                        >
                          verified
                        </span>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              </div>

              {onQueryRag && (
                <form
                  onSubmit={handleAskRag}
                  className="pt-gutter-md border-t border-dark-outline-variant flex flex-col gap-gutter-sm"
                >
                  <span className="font-label text-label-lg text-dark-on-surface">
                    Ask About Your Evidence
                  </span>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={ragQuestion}
                      onChange={(e) => setRagQuestion(e.target.value)}
                      placeholder="Ask about UTRs, amounts, or details in uploaded documents..."
                      className="flex-1 rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-3 py-2 text-sm text-dark-on-surface focus:border-dark-primary focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={ragBusy || !ragQuestion.trim()}
                      className="px-4 py-2 rounded bg-dark-primary text-dark-on-primary font-label text-label-md disabled:opacity-50 cursor-pointer shrink-0"
                    >
                      {ragBusy ? 'Searching…' : 'Ask Assistant'}
                    </button>
                  </div>
                  {ragError && (
                    <p className="text-xs font-mono text-danger" role="alert">
                      {ragError}
                    </p>
                  )}
                  {ragAnswer && (
                    <div className="rounded bg-dark-surface-container border border-dark-outline-variant p-3 flex flex-col gap-2 text-xs">
                      <p className="font-body text-dark-on-surface whitespace-pre-wrap">
                        {ragAnswer.answer.replace(/\*\*(.*?)\*\*/g, '$1').replace(/`([^`]*)`/g, '$1')}
                      </p>
                      {ragAnswer.citations.length > 0 && (
                        <div className="text-dark-on-surface-variant font-mono">
                          Sources ({ragAnswer.retrievedChunks}):{' '}
                          {ragAnswer.citations
                            .map((c) => `${c.fileName} [${c.sha256.slice(0, 18)}…]`)
                            .join(' · ')}
                        </div>
                      )}
                    </div>
                  )}
                </form>
              )}
            </section>

            {/* Authorized Updates & Notifications */}
            <section
              id="updates"
              className="rounded-md bg-dark-surface-container-low border border-dark-outline-variant p-4 sm:p-gutter-lg flex flex-col gap-gutter-md"
            >
              <header className="flex items-center justify-between gap-gutter-md">
                <h2 className="font-title text-title-lg text-dark-on-surface">
                  Authorized Updates
                </h2>
                {newUpdatesCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => onMarkUpdatesRead(complaint.id)}
                    className="cs-btn-tactile px-3 py-1.5 min-h-[36px] rounded-full bg-dark-surface-container-high border border-dark-outline-variant font-mono text-mono-sm text-dark-on-surface tabular-nums hover:border-dark-primary cursor-pointer"
                  >
                    {newUpdatesCount} NEW
                  </button>
                ) : (
                  <span className="font-mono text-mono-sm text-dark-on-surface-variant">
                    UP TO DATE
                  </span>
                )}
              </header>

              <ul className="flex flex-col gap-gutter-sm">
                <AnimatePresence initial={false}>
                  {complaint.updates.map((upd) => (
                    <motion.li
                      key={upd.id}
                      {...LIST_ITEM_ANIMATE}
                      className="rounded bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs"
                    >
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <span className="font-label text-label-lg text-dark-on-surface">
                          {upd.title}
                        </span>
                        <span className="font-mono text-mono-sm text-dark-on-surface-variant shrink-0">
                          {upd.timestamp}
                        </span>
                      </div>
                      <p className="font-body text-body-md text-dark-on-surface-variant">
                        {upd.message}
                      </p>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>

              {notifications.filter((n) => n.caseId === complaint.id).length > 0 && (
                <div className="pt-3 border-t border-dark-outline-variant flex flex-col gap-2">
                  <span className="font-label text-label-sm text-dark-on-surface-variant">
                    SMS &amp; Email Milestone Notifications
                  </span>
                  <ul className="flex flex-col gap-1.5 text-xs">
                    {notifications
                      .filter((n) => n.caseId === complaint.id)
                      .slice(0, 4)
                      .map((n) => (
                        <li
                          key={n.id}
                          className="rounded bg-dark-surface-container px-3 py-2 border border-dark-outline-variant flex items-center justify-between gap-2"
                        >
                          <span className="text-dark-on-surface">
                            [{n.channel}] {n.title}: {n.message}
                          </span>
                          <span className="font-mono text-dark-primary shrink-0">
                            {n.status}
                          </span>
                        </li>
                      ))}
                  </ul>
                </div>
              )}
            </section>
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
              onClick={() => onNavigatePortal('investigator')}
              className="font-label text-label-sm text-dark-on-surface-variant hover:text-dark-on-surface cursor-pointer"
            >
              Investigator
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
