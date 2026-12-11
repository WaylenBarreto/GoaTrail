import { firebaseEnabled } from '../firebaseMode';
import { AnimatePresence, motion } from 'motion/react';
import { memo, useRef, useState } from 'react';
import { getSpecularColors, useTheme } from '../context/ThemeContext';
import { ComplaintRecord, PortalView } from '../types/cybershield';
import { formatINR } from '../utils/crypto';
import { EASE_SETTLE, SECTION_REVEAL } from '../utils/motion';
import { BrandLogo } from './BrandLogo';
import { GradientWaves } from './GradientWaves';
import { SpecularButton } from './SpecularButton';

interface LandingViewProps {
  complaints: ComplaintRecord[];
  onNavigatePortal: (portal: PortalView, caseId?: string) => void;
  onOpenLogin: () => void;
  onOpenReportModal: () => void;
}

export const LandingView = memo(function LandingView({
  complaints,
  onNavigatePortal,
  onOpenLogin,
  onOpenReportModal,
}: LandingViewProps) {
  const { isDark } = useTheme();
  const specularHero = getSpecularColors(isDark, 0.05);
  const specularCard = getSpecularColors(isDark, 0.08);

  const glassSurface = isDark
    ? 'bg-white/[0.06] backdrop-blur-sm border border-white/15 ring-1 ring-inset ring-white/10 shadow-xl shadow-black/30'
    : 'bg-white/70 backdrop-blur-sm border border-black/12 ring-1 ring-inset ring-white/80 shadow-lg shadow-black/8';
  const glassInfoCard = `${glassSurface} ${
    isDark ? 'hover:border-white/25' : 'hover:border-black/22'
  }`;
  const glassInteractiveCard = `${glassSurface} ${
    isDark
      ? 'hover:bg-white/[0.1] hover:border-white/30'
      : 'hover:bg-white/75 hover:border-black/25'
  }`;
  const glassDivider = isDark ? 'border-white/12' : 'border-black/10';
  const glassDivideY = isDark ? 'divide-white/12' : 'divide-black/10';

  const [trackQuery, setTrackQuery] = useState('');
  const trackInputRef = useRef<HTMLInputElement | null>(null);

  const normalizedQuery = trackQuery.trim().toUpperCase();
  const matchedComplaint = normalizedQuery
    ? complaints.find((c) => c.id.toUpperCase() === normalizedQuery) ?? null
    : null;
  const fallbackComplaint = complaints[0] ?? null;
  const previewComplaint = matchedComplaint ?? fallbackComplaint;

  const totalAnalysed = complaints.length;
  const totalFrozenLive = complaints.reduce((s, c) => s + c.frozenAmount, 0);
  const uniqueIdentifiers = new Set(
    complaints.map((c) => c.suspectIdentifier.trim().toLowerCase()).filter(Boolean)
  ).size;

  const handleTrackFocus = () => {
    trackInputRef.current?.focus();
    trackInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="min-h-screen relative flex flex-col bg-dark-surface text-dark-on-surface">
      {/* Landing-only Interactive WebGL2 Gradient Waves Background */}
      <div aria-hidden="true" className="fixed inset-0 z-0 pointer-events-none">
        <GradientWaves
          horizonColor={isDark ? '#27edff' : '#09090b'}
          waveColor={isDark ? '#FF9FFC' : '#0a0a0c'}
          crestColor={isDark ? '#FFFFFF' : '#3f3f46'}
          backgroundColor={isDark ? undefined : '#FAFAFA'}
          lightMode={!isDark}
          speed={0.4}
          amplitude={2.5}
          relief={1}
          lightAngle={120}
          brightness={isDark ? 0.8 : 0.9}
          opacity={isDark ? 0.72 : 0.72}
          quality="low"
          dpr={1}
          mouseInteraction
          swellOnClick
        />
        <div
          className={`absolute inset-0 bg-gradient-to-b ${
            isDark
              ? 'from-dark-surface-container-lowest/45 via-dark-surface/60 to-dark-surface/85'
              : 'from-white/15 via-white/30 to-[#FAFAFA]/75'
          }`}
        />
      </div>

      <main id="top" className="relative z-10 flex-1">
        {/* Hero Section over Gradient Waves Backdrop */}
        <section className="relative overflow-hidden border-b border-dark-outline-variant bg-transparent">
          <div
            aria-hidden="true"
            className={`absolute inset-0 bg-gradient-to-b pointer-events-none ${
              isDark
                ? 'from-dark-surface-container-lowest/25 via-transparent to-dark-surface/55'
                : 'from-white/15 via-transparent to-[#FAFAFA]/45'
            }`}
          />

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-section-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: EASE_SETTLE }}
              className="lg:col-span-7 flex flex-col items-center text-center gap-gutter-lg pt-gutter-md"
            >
              <h1 className="font-display text-display-lg-mobile md:text-display-lg text-dark-on-surface text-balance">
                Stop cyber fraud before funds leave the network.
              </h1>

              <p className="font-body text-body-lg text-dark-on-surface-variant max-w-prose mx-auto text-pretty">
                An integrated cybercrime intelligence and investigation platform
                connecting victims, police investigators and banking
                institutions to identify fraud networks, coordinate responses and
                accelerate fund recovery.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-gutter-md pt-gutter-xs">
                <button
                  type="button"
                  onClick={onOpenReportModal}
                  className="cs-btn-tactile inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm min-h-10 rounded bg-dark-primary text-dark-on-primary font-label text-label-lg hover:bg-dark-primary-container hover:text-dark-on-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dark-primary whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span
                    className="material-symbols-outlined text-title-md"
                    aria-hidden="true"
                  >
                    shield_lock
                  </span>
                  <span>Report Cyber Fraud</span>
                </button>

                <SpecularButton
                  size="md"
                  radius={8}
                  {...specularHero}
                  intensity={1}
                  idleIntensity={0.35}
                  shineSize={10}
                  shineFade={34}
                  thickness={1.2}
                  glow={1}
                  followMouse
                  proximity={250}
                  onClick={handleTrackFocus}
                  className="min-h-[44px] sm:min-h-10 whitespace-nowrap shrink-0"
                >
                  <span>Track Complaint</span>
                </SpecularButton>

                {firebaseEnabled && (
                  <a
                    href="/intake"
                    className="cs-btn-tactile inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm min-h-[44px] sm:min-h-10 rounded border border-dark-outline-variant bg-dark-surface-container-high/80 text-dark-on-surface font-label text-label-lg hover:border-dark-primary whitespace-nowrap shrink-0"
                  >
                    <span>Firebase Intake</span>
                  </a>
                )}
              </div>
            </motion.div>

            {/* Right Column: Track Complaint Preview Card */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: 0.06, ease: EASE_SETTLE }}
              className="lg:col-span-5"
            >
              <article
                className={`rounded-md backdrop-blur-md p-gutter-lg flex flex-col gap-gutter-md border transition-colors ${
                  isDark
                    ? 'bg-white/[0.06] border-white/15 ring-1 ring-inset ring-white/10 shadow-2xl shadow-black/40'
                    : 'bg-white/65 border-black/12 ring-1 ring-inset ring-white/80 shadow-xl shadow-black/10'
                }`}
              >
                <header className="flex items-start justify-between gap-gutter-md">
                  <div className="flex flex-col gap-gutter-xs">
                    <h2 className="font-title text-title-lg text-dark-on-surface">
                      Track Complaint
                    </h2>
                    <p className="font-body text-body-md text-dark-on-surface-variant">
                      Live case progress and bank coordination timeline.
                    </p>
                  </div>
                  <span
                    className="material-symbols-outlined text-dark-primary"
                    aria-hidden="true"
                  >
                    manage_search
                  </span>
                </header>

                <form
                  className="flex flex-col gap-gutter-md"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (matchedComplaint) {
                      onNavigatePortal('victim', matchedComplaint.id);
                    }
                  }}
                >
                  <label className="w-full flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-lg text-dark-on-surface">
                      Complaint Reference
                    </span>
                    <input
                      ref={trackInputRef}
                      type="text"
                      value={trackQuery}
                      onChange={(e) => setTrackQuery(e.target.value)}
                      placeholder="Enter complaint ID (e.g. GT-2026-...)"
                      aria-describedby="track-hint"
                      className={`w-full rounded border px-gutter-md py-gutter-sm font-mono text-mono-md text-dark-on-surface placeholder:text-dark-outline focus:border-dark-primary focus:ring-1 focus:ring-dark-primary focus:outline-none ${
                        isDark
                          ? 'bg-white/[0.06] border-white/15'
                          : 'bg-white/75 border-black/12'
                      }`}
                    />
                    <span
                      id="track-hint"
                      className="font-label text-label-sm text-dark-on-surface-variant"
                    >
                      {!previewComplaint
                        ? 'No complaints filed yet.'
                        : matchedComplaint
                          ? `Last Updated: ${matchedComplaint.lastUpdated}`
                          : `Showing ${previewComplaint.id}. Live IDs: ${complaints
                              .slice(0, 4)
                              .map((c) => c.id)
                              .join(', ')}`}
                    </span>
                  </label>

                  {previewComplaint ? (
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={previewComplaint.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16, ease: EASE_SETTLE }}
                      className={`rounded border p-gutter-md flex flex-col gap-gutter-sm ${
                        isDark
                          ? 'bg-white/[0.04] border-white/12'
                          : 'bg-white/60 border-black/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <span className="font-mono text-mono-sm text-dark-on-surface tabular-nums">
                          {previewComplaint.id} · {previewComplaint.fraudType}
                        </span>
                        <span
                          role="status"
                          className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${
                            previewComplaint.statusPrimaryBadge
                              ? 'bg-dark-primary text-dark-on-primary'
                              : isDark
                                ? 'bg-white/[0.08] border border-white/15 text-dark-on-surface'
                                : 'bg-white/75 border border-black/12 text-dark-on-surface'
                          }`}
                        >
                          <span>{previewComplaint.statusLabel}</span>
                        </span>
                      </div>

                      <div
                        className={`grid grid-cols-2 gap-gutter-sm pt-gutter-xs border-t ${
                          isDark ? 'border-white/12' : 'border-black/10'
                        }`}
                      >
                        <div>
                          <span className="block font-label text-label-sm text-dark-on-surface-variant">
                            Reported Amount
                          </span>
                          <span className="font-mono text-mono-md text-dark-on-surface tabular-nums">
                            {formatINR(previewComplaint.reportedAmount)}
                          </span>
                        </div>
                        <div>
                          <span className="block font-label text-label-sm text-dark-on-surface-variant">
                            Assigned Station
                          </span>
                          <span className="font-body text-body-md text-dark-on-surface">
                            {previewComplaint.assignedStation}
                          </span>
                        </div>
                      </div>

                      {/* 5-Step Case Timeline */}
                      <ol
                        className={`pt-gutter-sm border-t flex flex-col gap-gutter-xs ${
                          isDark ? 'border-white/12' : 'border-black/10'
                        }`}
                      >
                        {previewComplaint.timeline.map((step) => (
                          <li
                            key={step.stepNumber}
                            className="flex items-center justify-between gap-gutter-sm"
                          >
                            <span
                              className={`font-label text-label-sm ${
                                step.state === 'Awaiting Response'
                                  ? 'text-dark-on-surface-variant'
                                  : 'text-dark-on-surface'
                              }`}
                            >
                              {step.title}
                            </span>
                            <span
                              className={`font-mono text-mono-sm shrink-0 ${
                                step.state === 'Completed'
                                  ? 'text-dark-primary'
                                  : 'text-dark-on-surface-variant'
                              }`}
                            >
                              {step.state}
                            </span>
                          </li>
                        ))}
                      </ol>
                    </motion.div>
                  </AnimatePresence>
                  ) : (
                    <div
                      className={`rounded border p-gutter-md flex flex-col gap-gutter-xs ${
                        isDark
                          ? 'bg-white/[0.04] border-white/12'
                          : 'bg-white/60 border-black/10'
                      }`}
                    >
                      <span className="font-title text-title-sm text-dark-on-surface">
                        Live Case Tracker Ready
                      </span>
                      <span className="font-body text-body-md text-dark-on-surface-variant">
                        Sign in and click Report Cyber Fraud to file a complaint and follow bank coordination progress in real time.
                      </span>
                    </div>
                  )}
                </form>

                <footer
                  className={`pt-gutter-md border-t flex items-center justify-end gap-gutter-md ${
                    isDark ? 'border-white/12' : 'border-black/10'
                  }`}
                >
                  <SpecularButton
                    size="md"
                    radius={8}
                    {...specularCard}
                    intensity={1}
                    idleIntensity={0.35}
                    shineSize={10}
                    shineFade={34}
                    thickness={1.2}
                    glow={1}
                    followMouse
                    proximity={250}
                    onClick={() =>
                      previewComplaint
                        ? onNavigatePortal('victim', previewComplaint.id)
                        : onOpenReportModal()
                    }
                    className="w-full sm:w-auto min-h-[44px] sm:min-h-10 whitespace-nowrap shrink-0"
                  >
                    {previewComplaint ? 'View Case Timeline' : 'File First Complaint'}
                  </SpecularButton>
                </footer>
              </article>
            </motion.div>
          </div>
        </section>

        {/* Live Platform Statistics */}
        <section
          aria-label="Live platform statistics"
          className={`border-b backdrop-blur-md ${
            isDark
              ? 'border-white/12 bg-white/[0.04]'
              : 'border-black/10 bg-white/60'
          }`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-gutter-lg flex flex-col gap-gutter-md">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-dark-on-surface-variant">
                  Total Frozen Funds
                </span>
                <span className="font-headline text-headline-lg text-dark-on-surface tabular-nums">
                  {formatINR(totalFrozenLive)}
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-dark-on-surface-variant">
                  Complaints Analysed
                </span>
                <span className="font-headline text-headline-lg text-dark-on-surface tabular-nums">
                  {totalAnalysed}
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-dark-on-surface-variant">
                  Tracked Fraud Identifiers
                </span>
                <span className="font-headline text-headline-lg text-dark-on-surface tabular-nums">
                  {uniqueIdentifiers}
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-dark-on-surface-variant">
                  Evidence Integrity
                </span>
                <span className="font-headline text-headline-lg text-dark-primary">
                  SHA-256 Verified
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <motion.section
          id="how-it-works"
          {...SECTION_REVEAL}
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-section-lg border-b border-dark-outline-variant"
        >
          <div className="flex flex-col gap-gutter-sm mb-section">
            <h2 className="font-display text-display-md-mobile md:text-display-md text-dark-on-surface text-balance">
              How coordinated response works
            </h2>
            <p className="font-body text-body-lg text-dark-on-surface-variant max-w-prose text-pretty">
              Structured intake, triage, bank coordination, and evidence
              preservation across a single investigative workflow.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch">
            <article
              className={`cs-interactive-card h-full rounded-md ${glassInfoCard} p-gutter-lg flex flex-col gap-gutter-md`}
            >
              <header className="flex items-center justify-between gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-dark-primary"
                  aria-hidden="true"
                >
                  edit_document
                </span>
                <span className="font-mono text-mono-sm text-dark-on-surface-variant">
                  STAGE 1
                </span>
              </header>
              <h3 className="font-title text-title-lg text-dark-on-surface">
                Victim Intake
              </h3>
              <p className="font-body text-body-md text-dark-on-surface-variant text-pretty">
                Victims submit cyber fraud complaints, transaction information
                and supporting evidence through a centralized portal.
              </p>
            </article>

            <article
              className={`cs-interactive-card h-full rounded-md ${glassInfoCard} p-gutter-lg flex flex-col gap-gutter-md`}
            >
              <header className="flex items-center justify-between gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-dark-primary"
                  aria-hidden="true"
                >
                  hub
                </span>
                <span className="font-mono text-mono-sm text-dark-on-surface-variant">
                  STAGE 2
                </span>
              </header>
              <h3 className="font-title text-title-lg text-dark-on-surface">
                Investigator Triage
              </h3>
              <p className="font-body text-body-md text-dark-on-surface-variant text-pretty">
                Investigators assess complaints, identify common identifiers and
                connect potentially related fraud incidents.
              </p>
            </article>

            <article
              className={`cs-interactive-card h-full rounded-md ${glassInfoCard} p-gutter-lg flex flex-col gap-gutter-md`}
            >
              <header className="flex items-center justify-between gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-dark-primary"
                  aria-hidden="true"
                >
                  account_balance
                </span>
                <span className="font-mono text-mono-sm text-dark-on-surface-variant">
                  STAGE 3
                </span>
              </header>
              <h3 className="font-title text-title-lg text-dark-on-surface">
                Bank Fund Freeze
              </h3>
              <p className="font-body text-body-md text-dark-on-surface-variant text-pretty">
                Digital requests are coordinated with banks to obtain
                transaction information and record fund status responses.
              </p>
            </article>

            <article
              className={`cs-interactive-card h-full rounded-md ${glassInfoCard} p-gutter-lg flex flex-col gap-gutter-md`}
            >
              <header className="flex items-center justify-between gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-dark-primary"
                  aria-hidden="true"
                >
                  verified_user
                </span>
                <span className="font-mono text-mono-sm text-dark-on-surface-variant">
                  STAGE 4
                </span>
              </header>
              <h3 className="font-title text-title-lg text-dark-on-surface">
                Court-Ready Recovery
              </h3>
              <p className="font-body text-body-md text-dark-on-surface-variant text-pretty">
                Evidence, investigation records and recovery updates are
                organized for authorized investigation and subsequent legal
                processes.
              </p>
            </article>
          </div>
        </motion.section>

        {/* Four Specialized Portals */}
        <motion.section
          id="portals"
          {...SECTION_REVEAL}
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-section-lg border-b border-dark-outline-variant"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-lg mb-section">
            <div className="flex flex-col gap-gutter-sm">
              <h2 className="font-display text-display-md-mobile md:text-display-md text-dark-on-surface text-balance">
                Four specialized portals
              </h2>
              <p className="font-body text-body-lg text-dark-on-surface-variant max-w-prose text-pretty">
                Role-isolated workspaces tailored to citizens, law enforcement,
                banking officers, and system administrators.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenLogin}
              className={`cs-btn-tactile inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm min-h-10 rounded backdrop-blur-sm border text-dark-on-surface font-label text-label-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dark-primary whitespace-nowrap shrink-0 cursor-pointer ${
                isDark
                  ? 'bg-white/[0.08] border-white/15 hover:bg-white/[0.14]'
                  : 'bg-white/70 border-black/12 hover:bg-white/85'
              }`}
            >
              Sign In to Portal
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
            {/* Role 01: Victim Portal */}
            <button
              type="button"
              onClick={() => onNavigatePortal('victim', previewComplaint.id)}
              className={`group cs-interactive-card text-left h-full rounded-md ${glassInteractiveCard} p-gutter-lg flex flex-col justify-between gap-gutter-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dark-primary cursor-pointer`}
            >
              <div className="flex flex-col gap-gutter-md w-full">
                <header className="flex items-start justify-between gap-gutter-md">
                  <h3 className="font-headline text-headline-md text-dark-on-surface">
                    Victim Portal
                  </h3>
                  <span
                    className="material-symbols-outlined text-dark-on-surface-variant group-hover:text-dark-primary transition-colors"
                    aria-hidden="true"
                  >
                    person_shield
                  </span>
                </header>
                <ul className="flex flex-col gap-gutter-xs font-body text-body-md text-dark-on-surface-variant">
                  <li>• Submit cybercrime complaints.</li>
                  <li>• Upload supporting evidence.</li>
                  <li>• Track investigation progress.</li>
                  <li>• Receive authorized updates.</li>
                  <li>• Submit additional information.</li>
                </ul>
              </div>
              <div
                className={`w-full flex items-center justify-between pt-gutter-md border-t ${glassDivider}`}
              >
                <span className="font-label text-label-sm text-dark-on-surface-variant">
                  Citizen Intake Workspace
                </span>
                <span className="font-label text-label-lg text-dark-primary inline-flex items-center gap-1 transition-transform duration-200 group-hover:translate-x-1">
                  Open Portal →
                </span>
              </div>
            </button>

            {/* Police Investigator Portal */}
            <button
              type="button"
              onClick={() => onNavigatePortal('investigator')}
              className={`group cs-interactive-card text-left h-full rounded-md ${glassInteractiveCard} p-gutter-lg flex flex-col justify-between gap-gutter-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dark-primary cursor-pointer`}
            >
              <div className="flex flex-col gap-gutter-md w-full">
                <header className="flex items-start justify-between gap-gutter-md">
                  <h3 className="font-headline text-headline-md text-dark-on-surface">
                    Police Investigator Portal
                  </h3>
                  <span
                    className="material-symbols-outlined text-dark-on-surface-variant group-hover:text-dark-primary transition-colors"
                    aria-hidden="true"
                  >
                    policy
                  </span>
                </header>
                <ul className="flex flex-col gap-gutter-xs font-body text-body-md text-dark-on-surface-variant">
                  <li>• Centralized case management.</li>
                  <li>• Fraud network detection.</li>
                  <li>• Transaction investigation.</li>
                  <li>• Evidence management.</li>
                  <li>• Bank coordination.</li>
                  <li>• Investigation deadlines.</li>
                </ul>
              </div>
              <div
                className={`w-full flex items-center justify-between pt-gutter-md border-t ${glassDivider}`}
              >
                <span className="font-label text-label-sm text-dark-on-surface-variant">
                  Panaji &amp; District Cyber Cells
                </span>
                <span className="font-label text-label-lg text-dark-primary inline-flex items-center gap-1 transition-transform duration-200 group-hover:translate-x-1">
                  Open Portal →
                </span>
              </div>
            </button>

            {/* Bank Officer Portal */}
            <button
              type="button"
              onClick={() => onNavigatePortal('bank')}
              className={`group cs-interactive-card text-left h-full rounded-md ${glassInteractiveCard} p-gutter-lg flex flex-col justify-between gap-gutter-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dark-primary cursor-pointer`}
            >
              <div className="flex flex-col gap-gutter-md w-full">
                <header className="flex items-start justify-between gap-gutter-md">
                  <h3 className="font-headline text-headline-md text-dark-on-surface">
                    Bank Officer Portal
                  </h3>
                  <span
                    className="material-symbols-outlined text-dark-on-surface-variant group-hover:text-dark-primary transition-colors"
                    aria-hidden="true"
                  >
                    account_balance
                  </span>
                </header>
                <ul className="flex flex-col gap-gutter-xs font-body text-body-md text-dark-on-surface-variant">
                  <li>• Receive investigation requests.</li>
                  <li>• Acknowledge requests.</li>
                  <li>• Submit transaction information.</li>
                  <li>• Update fund freeze status.</li>
                  <li>• Upload response documents.</li>
                  <li>• Track recovery requests.</li>
                </ul>
              </div>
              <div
                className={`w-full flex items-center justify-between pt-gutter-md border-t ${glassDivider}`}
              >
                <span className="font-label text-label-sm text-dark-on-surface-variant">
                  Nodal Banking Desk
                </span>
                <span className="font-label text-label-lg text-dark-primary inline-flex items-center gap-1 transition-transform duration-200 group-hover:translate-x-1">
                  Open Portal →
                </span>
              </div>
            </button>

            {/* Super Administrator Portal */}
            <button
              type="button"
              onClick={() => onNavigatePortal('admin')}
              className={`group cs-interactive-card text-left h-full rounded-md ${glassInteractiveCard} p-gutter-lg flex flex-col justify-between gap-gutter-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dark-primary cursor-pointer`}
            >
              <div className="flex flex-col gap-gutter-md w-full">
                <header className="flex items-start justify-between gap-gutter-md">
                  <h3 className="font-headline text-headline-md text-dark-on-surface">
                    Super Administrator Portal
                  </h3>
                  <span
                    className="material-symbols-outlined text-dark-on-surface-variant group-hover:text-dark-primary transition-colors"
                    aria-hidden="true"
                  >
                    admin_panel_settings
                  </span>
                </header>
                <ul className="flex flex-col gap-gutter-xs font-body text-body-md text-dark-on-surface-variant">
                  <li>• Manage users and permissions.</li>
                  <li>• Manage police stations and districts.</li>
                  <li>• Manage banking institutions.</li>
                  <li>• Monitor investigation performance.</li>
                  <li>• Access system-wide analytics.</li>
                  <li>• Review audit logs.</li>
                </ul>
              </div>
              <div
                className={`w-full flex items-center justify-between pt-gutter-md border-t ${glassDivider}`}
              >
                <span className="font-label text-label-sm text-dark-on-surface-variant">
                  System &amp; Governance Oversight
                </span>
                <span className="font-label text-label-lg text-dark-primary inline-flex items-center gap-1 transition-transform duration-200 group-hover:translate-x-1">
                  Open Portal →
                </span>
              </div>
            </button>
          </div>
        </motion.section>

        {/* Demonstration Case Records (Goa Region) */}
        <motion.section
          id="demonstration-records"
          {...SECTION_REVEAL}
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-section-lg border-b border-dark-outline-variant"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md mb-gutter-xl">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-lg text-dark-on-surface">
                Active Case Records — Goa Region
              </h2>
              <p className="font-body text-body-md text-dark-on-surface-variant max-w-prose">
                Consistent complaint IDs, masked financial identifiers, and
                reported, frozen, and recovered amounts across portals.
              </p>
            </div>
          </div>

          {/* Mobile Card List */}
          <div
            className={`md:hidden rounded-md ${glassSurface} divide-y ${glassDivideY} overflow-hidden mb-gutter-md`}
          >
            {complaints.map((item) => (
              <button
                key={`mob-${item.id}`}
                type="button"
                onClick={() => onNavigatePortal('victim', item.id)}
                className={`w-full text-left p-gutter-md min-h-[64px] flex flex-col gap-gutter-xs transition-colors cursor-pointer ${
                  isDark
                    ? 'hover:bg-white/[0.06] active:bg-white/[0.1]'
                    : 'hover:bg-white/75 active:bg-white/90'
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
                  <span className="font-label text-label-sm text-dark-on-surface-variant shrink-0">
                    Frozen {formatINR(item.frozenAmount)}
                  </span>
                </div>
              </button>
            ))}
          </div>

          <div
            className={`hidden md:block rounded-md ${glassSurface} overflow-x-auto`}
          >
            <table className="w-full text-left border-collapse">
              <thead>
                <tr
                  className={`border-b ${glassDivider} ${
                    isDark ? 'bg-white/[0.04]' : 'bg-white/45'
                  }`}
                >
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-dark-on-surface-variant">
                    Complaint ID
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-dark-on-surface-variant">
                    Victim &amp; Location
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-dark-on-surface-variant">
                    Fraud Type
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-dark-on-surface-variant">
                    Assigned Bank / Masked Account
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-dark-on-surface-variant text-right">
                    Reported
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-dark-on-surface-variant text-right">
                    Frozen
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-dark-on-surface-variant text-right">
                    Recovered
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-dark-on-surface-variant">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className={`divide-y ${glassDivideY}`}>
                {complaints.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => onNavigatePortal('victim', item.id)}
                    className={`transition-colors duration-state-change cursor-pointer ${
                      isDark ? 'hover:bg-white/[0.05]' : 'hover:bg-white/65'
                    }`}
                  >
                    <td className="px-gutter-md py-gutter-md font-mono text-mono-md text-dark-on-surface tabular-nums whitespace-nowrap">
                      {item.id}
                    </td>
                    <td className="px-gutter-md py-gutter-md">
                      <div className="font-body text-body-md text-dark-on-surface">
                        {item.victimName}
                      </div>
                      <div className="font-label text-label-sm text-dark-on-surface-variant">
                        {item.location} · {item.maskedPhone}
                      </div>
                    </td>
                    <td className="px-gutter-md py-gutter-md font-body text-body-md text-dark-on-surface whitespace-nowrap">
                      {item.fraudType}
                    </td>
                    <td className="px-gutter-md py-gutter-md font-mono text-mono-sm text-dark-on-surface-variant whitespace-nowrap">
                      {item.bankName} · {item.maskedAccount}
                    </td>
                    <td className="px-gutter-md py-gutter-md font-mono text-mono-md text-dark-on-surface text-right tabular-nums whitespace-nowrap">
                      {formatINR(item.reportedAmount)}
                    </td>
                    <td className="px-gutter-md py-gutter-md font-mono text-mono-md text-dark-on-surface-variant text-right tabular-nums whitespace-nowrap">
                      {formatINR(item.frozenAmount)}
                    </td>
                    <td
                      className={`px-gutter-md py-gutter-md font-mono text-mono-md text-right tabular-nums whitespace-nowrap ${
                        item.recoveredAmount > 0
                          ? 'text-dark-primary'
                          : 'text-dark-on-surface-variant'
                      }`}
                    >
                      {formatINR(item.recoveredAmount)}
                    </td>
                    <td className="px-gutter-md py-gutter-md whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${
                          item.statusPrimaryBadge
                            ? 'bg-dark-primary text-dark-on-primary'
                            : isDark
                              ? 'bg-white/[0.08] border border-white/15 text-dark-on-surface'
                              : 'bg-white/75 border border-black/12 text-dark-on-surface'
                        }`}
                      >
                        {item.priority === 'High' &&
                        item.statusLabel === 'Under Investigation'
                          ? `${item.statusLabel} · High`
                          : item.statusLabel}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.section>

        {/* Platform Capabilities (6 cards) */}
        <motion.section
          id="capabilities"
          {...SECTION_REVEAL}
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-section-lg border-b border-dark-outline-variant"
        >
          <div className="flex flex-col gap-gutter-sm mb-section">
            <h2 className="font-display text-display-md-mobile md:text-display-md text-dark-on-surface text-balance">
              Platform capabilities
            </h2>
            <p className="font-body text-body-lg text-dark-on-surface-variant max-w-prose text-pretty">
              Built for coordinated cybercrime investigation, inter-bank
              response, and verifiable evidence handling.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
            <article
              className={`cs-interactive-card h-full rounded-md ${glassInfoCard} p-gutter-lg flex flex-col gap-gutter-md`}
            >
              <span
                className="material-symbols-outlined text-dark-primary"
                aria-hidden="true"
              >
                hub
              </span>
              <h3 className="font-title text-title-lg text-dark-on-surface">
                Fraud Network Intelligence
              </h3>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                Identify potentially connected complaints through shared UPI
                IDs, phone numbers, bank accounts and transaction identifiers.
              </p>
            </article>

            <article
              className={`cs-interactive-card h-full rounded-md ${glassInfoCard} p-gutter-lg flex flex-col gap-gutter-md`}
            >
              <span
                className="material-symbols-outlined text-dark-primary"
                aria-hidden="true"
              >
                folder_managed
              </span>
              <h3 className="font-title text-title-lg text-dark-on-surface">
                Centralized Case Management
              </h3>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                Manage complaints, assignments, investigation notes, tasks and
                case histories in one place.
              </p>
            </article>

            <article
              className={`cs-interactive-card h-full rounded-md ${glassInfoCard} p-gutter-lg flex flex-col gap-gutter-md`}
            >
              <span
                className="material-symbols-outlined text-dark-primary"
                aria-hidden="true"
              >
                lock
              </span>
              <h3 className="font-title text-title-lg text-dark-on-surface">
                Digital Evidence Vault
              </h3>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                Organize evidence with SHA-256 integrity verification, access
                records and chain-of-custody tracking.
              </p>
            </article>

            <article
              className={`cs-interactive-card h-full rounded-md ${glassInfoCard} p-gutter-lg flex flex-col gap-gutter-md`}
            >
              <span
                className="material-symbols-outlined text-dark-primary"
                aria-hidden="true"
              >
                account_balance
              </span>
              <h3 className="font-title text-title-lg text-dark-on-surface">
                Bank Coordination
              </h3>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                Coordinate information requests, fund-freezing requests and bank
                responses through one workflow.
              </p>
            </article>

            <article
              className={`cs-interactive-card h-full rounded-md ${glassInfoCard} p-gutter-lg flex flex-col gap-gutter-md`}
            >
              <span
                className="material-symbols-outlined text-dark-primary"
                aria-hidden="true"
              >
                psychology
              </span>
              <h3 className="font-title text-title-lg text-dark-on-surface">
                AI-Assisted Investigation
              </h3>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                Generate complaint summaries, suggest classifications, identify
                missing evidence and recommend potentially related cases.
              </p>
            </article>

            <article
              className={`cs-interactive-card h-full rounded-md ${glassInfoCard} p-gutter-lg flex flex-col gap-gutter-md`}
            >
              <span
                className="material-symbols-outlined text-dark-primary"
                aria-hidden="true"
              >
                payments
              </span>
              <h3 className="font-title text-title-lg text-dark-on-surface">
                Recovery Tracking
              </h3>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                Monitor reported losses, requested freezes, confirmed frozen
                funds, returned amounts and unrecovered balances.
              </p>
            </article>
          </div>
        </motion.section>

        {/* Security & Privacy (4 cards) */}
        <motion.section
          id="security"
          {...SECTION_REVEAL}
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-section-lg"
        >
          <div className="flex flex-col gap-gutter-sm mb-section">
            <h2 className="font-display text-display-md-mobile md:text-display-md text-dark-on-surface text-balance">
              Security and privacy
            </h2>
            <p className="font-body text-body-lg text-dark-on-surface-variant max-w-prose text-pretty">
              Strict role isolation, cryptographic integrity checks, and
              complete audit logging across every action.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch">
            <article
              className={`cs-interactive-card h-full rounded-md ${glassInfoCard} p-gutter-lg flex flex-col gap-gutter-md`}
            >
              <span
                className="material-symbols-outlined text-dark-primary"
                aria-hidden="true"
              >
                admin_panel_settings
              </span>
              <h3 className="font-title text-title-lg text-dark-on-surface">
                Role-Based Access
              </h3>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                Users only access information permitted by their assigned role.
              </p>
            </article>

            <article
              className={`cs-interactive-card h-full rounded-md ${glassInfoCard} p-gutter-lg flex flex-col gap-gutter-md`}
            >
              <span
                className="material-symbols-outlined text-dark-primary"
                aria-hidden="true"
              >
                verified
              </span>
              <h3 className="font-title text-title-lg text-dark-on-surface">
                Evidence Integrity
              </h3>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                SHA-256 hashing helps verify whether stored evidence files have
                changed.
              </p>
            </article>

            <article
              className={`cs-interactive-card h-full rounded-md ${glassInfoCard} p-gutter-lg flex flex-col gap-gutter-md`}
            >
              <span
                className="material-symbols-outlined text-dark-primary"
                aria-hidden="true"
              >
                shield_lock
              </span>
              <h3 className="font-title text-title-lg text-dark-on-surface">
                Secure Information Handling
              </h3>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                Sensitive victim, financial and investigation information is
                protected through access controls.
              </p>
            </article>

            <article
              className={`cs-interactive-card h-full rounded-md ${glassInfoCard} p-gutter-lg flex flex-col gap-gutter-md`}
            >
              <span
                className="material-symbols-outlined text-dark-primary"
                aria-hidden="true"
              >
                history
              </span>
              <h3 className="font-title text-title-lg text-dark-on-surface">
                Complete Audit History
              </h3>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                Important user actions and investigation updates are recorded
                for accountability.
              </p>
            </article>
          </div>
        </motion.section>

        {/* Platform Intelligence & Planned Locality Map */}
        <motion.section
          id="architecture"
          {...SECTION_REVEAL}
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-section-lg border-t border-dark-outline-variant"
        >
          <div className="flex flex-col gap-gutter-sm mb-section">
            <h2 className="font-display text-display-md-mobile md:text-display-md text-dark-on-surface text-balance">
              Built on live graph, document &amp; AI intelligence
            </h2>
            <p className="font-body text-body-lg text-dark-on-surface-variant max-w-prose text-pretty">
              Real-time Firebase orchestration paired with Neo4j mule-network
              mapping, LangChain + Groq evidence RAG, and upcoming Goa locality
              hotspot visualization.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
            <article className={`rounded-md ${glassInfoCard} p-gutter-lg flex flex-col gap-gutter-sm`}>
              <span className="font-mono text-mono-sm text-dark-primary">GRAPH ENGINE</span>
              <h3 className="font-title text-title-lg text-dark-on-surface">
                Neo4j Money-Mule Network
              </h3>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                Links victims, transactions, suspect handles, and onward bank
                hops in Neo4j AuraDB to surface coordinated fraud rings.
              </p>
            </article>

            <article className={`rounded-md ${glassInfoCard} p-gutter-lg flex flex-col gap-gutter-sm`}>
              <span className="font-mono text-mono-sm text-dark-primary">DOCUMENT RAG &amp; OCR</span>
              <h3 className="font-title text-title-lg text-dark-on-surface">
                LangChain + Groq Evidence Search
              </h3>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                Extracts text from uploaded PDFs and screenshots via OCR,
                indexes chunks with LangChain, and answers investigator queries
                with SHA-256 citations via Groq.
              </p>
            </article>

            <article className={`rounded-md ${glassInfoCard} p-gutter-lg flex flex-col gap-gutter-sm`}>
              <span className="font-mono text-mono-sm text-dark-primary">ROADMAP · OPENSTREETMAP</span>
              <h3 className="font-title text-title-lg text-dark-on-surface">
                Goa Locality Fraud Hotspots
              </h3>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                Privacy-preserving OpenStreetMap layer showing anonymized scam
                clusters across Panaji, Calangute, Margao, and Vasco localities
                (planned next phase).
              </p>
            </article>
          </div>
        </motion.section>
      </main>

      {/* Footer */}
      <footer
        className={`relative z-10 border-t backdrop-blur-md ${
          isDark
            ? 'border-white/12 bg-white/[0.04]'
            : 'border-black/10 bg-white/65'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-gutter-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-gutter-lg">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <BrandLogo className="w-8 h-8" />
            <span className="font-label text-label-lg text-dark-on-surface">
              GOATRAIL
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-lg">
            <a
              href="#how-it-works"
              className="font-label text-label-sm text-dark-on-surface-variant hover:text-dark-on-surface"
            >
              How it works
            </a>
            <a
              href="#portals"
              className="font-label text-label-sm text-dark-on-surface-variant hover:text-dark-on-surface"
            >
              Portals
            </a>
            <a
              href="#capabilities"
              className="font-label text-label-sm text-dark-on-surface-variant hover:text-dark-on-surface"
            >
              Capabilities
            </a>
            <a
              href="#security"
              className="font-label text-label-sm text-dark-on-surface-variant hover:text-dark-on-surface"
            >
              Security &amp; privacy
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
});
