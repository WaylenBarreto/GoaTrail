import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import {
  BankComplianceEntry,
  ComplaintRecord,
  PortalView,
} from '../types/cybershield';
import { formatINR } from '../utils/crypto';
import { LIST_ITEM_ANIMATE, SPRING_INDICATOR } from '../utils/motion';
import { SilkShaderCanvas } from './SilkShaderCanvas';
import { SpecularButton } from './SpecularButton';

interface AdminPortalViewProps {
  complaints: ComplaintRecord[];
  bankLogs: BankComplianceEntry[];
  onNavigatePortal: (portal: PortalView, caseId?: string) => void;
  onOpenLogin: () => void;
  onResetDemo: () => void;
}

interface InstitutionUnit {
  id: string;
  name: string;
  lead: string;
  protocol: string;
  status: 'Active' | 'Maintenance';
}

const INITIAL_INSTITUTIONS: InstitutionUnit[] = [
  {
    id: 'inst-panaji',
    name: 'Panaji Cyber Crime Police Station',
    lead: 'North Goa District Lead · Insp. R. Kulkarni',
    protocol: 'RBAC Enforced',
    status: 'Active',
  },
  {
    id: 'inst-margao',
    name: 'Margao Cyber Crime Police Station',
    lead: 'South Goa District Lead · Insp. P. Sawant',
    protocol: 'RBAC Enforced',
    status: 'Active',
  },
  {
    id: 'inst-cells',
    name: 'Mapusa & Vasco Rapid Response Cells',
    lead: 'Sub-Divisional Cyber Units · Duty Officers',
    protocol: 'TLS 1.3 Verified',
    status: 'Active',
  },
  {
    id: 'inst-banks',
    name: 'HDFC, SBI, ICICI & Axis Nodal Desks',
    lead: 'Goa Regional Lien & Recovery Desk · S. Deshmukh',
    protocol: 'Core Banking Sync',
    status: 'Active',
  },
];

export function AdminPortalView({
  complaints,
  bankLogs,
  onNavigatePortal,
  onOpenLogin,
  onResetDemo,
}: AdminPortalViewProps) {
  const [activeNav, setActiveNav] = useState<
    'command' | 'institutions' | 'logs'
  >('command');
  const [institutions, setInstitutions] =
    useState<InstitutionUnit[]>(INITIAL_INSTITUTIONS);
  const [searchQuery, setSearchQuery] = useState('');
  const [caseFilter, setCaseFilter] = useState<string>('ALL');
  const [adminStatusMsg, setAdminStatusMsg] = useState<string | null>(null);

  const totalReported = complaints.reduce((s, c) => s + c.reportedAmount, 0);
  const totalFrozen = complaints.reduce((s, c) => s + c.frozenAmount, 0);
  const totalRecovered = complaints.reduce((s, c) => s + c.recoveredAmount, 0);
  const freezeRate =
    totalReported > 0 ? Math.round((totalFrozen / totalReported) * 100) : 0;

  const caseFilterOptions = useMemo(() => {
    const ids = new Set<string>();
    complaints.forEach((c) => ids.add(c.id));
    bankLogs.forEach((l) => ids.add(l.caseId));
    return Array.from(ids);
  }, [complaints, bankLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bankLogs.filter((entry) => {
      if (caseFilter !== 'ALL' && entry.caseId !== caseFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.caseId.toLowerCase().includes(q) ||
        entry.bankAccount.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        (entry.attachmentName?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [bankLogs, caseFilter, searchQuery]);

  const scrollToSection = (
    tab: 'command' | 'institutions' | 'logs',
    elementId: string
  ) => {
    setActiveNav(tab);
    const el = document.getElementById(elementId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleToggleInstitution = (id: string) => {
    setInstitutions((prev) =>
      prev.map((unit) => {
        if (unit.id !== id) return unit;
        const nextStatus = unit.status === 'Active' ? 'Maintenance' : 'Active';
        setAdminStatusMsg(
          `${unit.name} state changed to ${nextStatus} window.`
        );
        return { ...unit, status: nextStatus };
      })
    );
  };

  const handleReset = () => {
    onResetDemo();
    setInstitutions(INITIAL_INSTITUTIONS);
    setSearchQuery('');
    setCaseFilter('ALL');
    setAdminStatusMsg('Workspace records and compliance logs reset.');
  };

  const handleExportCsv = () => {
    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const header = ['Entry ID', 'Case ID', 'Bank Account', 'Timestamp', 'Summary', 'Attachment', 'SHA-256'].join(',');
    const rows = filteredLogs.map((log) =>
      [
        escapeCsv(log.id),
        escapeCsv(log.caseId),
        escapeCsv(log.bankAccount),
        escapeCsv(log.timestamp),
        escapeCsv(log.summary),
        escapeCsv(log.attachmentName ?? ''),
        escapeCsv(log.attachmentHash ?? ''),
      ].join(',')
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'goatrail-audit-logs.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setAdminStatusMsg(`Exported ${filteredLogs.length} audit log records to CSV.`);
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
            aria-label="Administrator portal navigation"
            className="hidden lg:flex items-center gap-3 xl:gap-5 shrink-0"
          >
            <button
              type="button"
              onClick={() => scrollToSection('command', 'admin-command')}
              className={`relative font-label text-label-lg py-5 transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
                activeNav === 'command'
                  ? 'text-dark-primary'
                  : 'text-dark-on-surface-variant hover:text-dark-on-surface'
              }`}
            >
              Command
              {activeNav === 'command' && (
                <motion.span
                  layoutId="admin-active-tab"
                  transition={SPRING_INDICATOR}
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-dark-primary rounded-full"
                />
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                scrollToSection('institutions', 'admin-institutions')
              }
              className={`relative font-label text-label-lg py-5 transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
                activeNav === 'institutions'
                  ? 'text-dark-primary'
                  : 'text-dark-on-surface-variant hover:text-dark-on-surface'
              }`}
            >
              Institutions
              {activeNav === 'institutions' && (
                <motion.span
                  layoutId="admin-active-tab"
                  transition={SPRING_INDICATOR}
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-dark-primary rounded-full"
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('logs', 'admin-audit-logs')}
              className={`relative font-label text-label-lg py-5 transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
                activeNav === 'logs'
                  ? 'text-dark-primary'
                  : 'text-dark-on-surface-variant hover:text-dark-on-surface'
              }`}
            >
              Audit Logs
              {activeNav === 'logs' && (
                <motion.span
                  layoutId="admin-active-tab"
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
              onClick={() => onNavigatePortal('bank')}
              className="font-label text-label-lg py-5 text-dark-on-surface-variant hover:text-dark-on-surface transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              Bank Portal
            </button>
          </nav>

          <div className="flex items-center gap-2 sm:gap-gutter-sm shrink-0">
            <div className="hidden xl:flex flex-col items-end mr-gutter-xs max-w-[160px] shrink-0">
              <span className="font-label text-label-lg text-dark-on-surface whitespace-nowrap truncate w-full text-right">
                A. Naik
              </span>
              <span className="font-label text-label-sm text-dark-on-surface-variant whitespace-nowrap truncate w-full text-right">
                Super Admin · Goa State Cell
              </span>
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="cs-btn-tactile inline-flex items-center justify-center gap-1.5 px-3 sm:px-gutter-md py-2 min-h-[44px] sm:min-h-10 rounded bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant font-label text-label-lg hover:bg-dark-surface-container-highest whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span
                className="material-symbols-outlined text-title-md"
                aria-hidden="true"
              >
                restart_alt
              </span>
              <span className="sm:hidden">Reset</span>
              <span className="hidden sm:inline">Reset Data</span>
            </button>

            <SpecularButton
              size="sm"
              radius={8}
              tint="#ffffff"
              tintOpacity={0.07}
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
              className="px-3 sm:px-gutter-md py-2 min-h-[44px] sm:min-h-10 whitespace-nowrap shrink-0"
            >
              <span
                className="material-symbols-outlined text-title-md"
                aria-hidden="true"
              >
                swap_horiz
              </span>
              <span className="sm:hidden">Switch</span>
              <span className="hidden sm:inline">Switch Portal</span>
            </SpecularButton>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-gutter-lg sm:py-gutter-xl flex flex-col gap-gutter-lg sm:gap-gutter-xl">
        {/* Page Header */}
        <section
          id="admin-command"
          className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md border-b border-dark-outline-variant pb-gutter-lg"
        >
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-mono text-mono-sm text-dark-on-surface-variant">
              SUPER ADMINISTRATOR COMMAND
            </span>
            <h1 className="font-headline text-headline-md sm:text-headline-lg text-dark-on-surface">
              System Command, Institutions &amp; Audit Logs
            </h1>
            <p className="font-body text-body-md text-dark-on-surface-variant max-w-prose">
              Monitor Goa police station response SLAs, govern banking nodal
              desks, audit cross-portal recovery progress, and export system
              compliance trails.
            </p>
          </div>
        </section>

        <AnimatePresence>
          {adminStatusMsg && (
            <motion.p
              key={adminStatusMsg}
              role="status"
              {...LIST_ITEM_ANIMATE}
              className="font-mono text-mono-sm text-dark-primary bg-dark-surface-container border border-dark-outline-variant rounded px-4 py-2.5 flex items-center justify-between gap-gutter-md"
            >
              <span>{adminStatusMsg}</span>
              <button
                type="button"
                onClick={() => setAdminStatusMsg(null)}
                className="font-label text-label-sm text-dark-on-surface-variant hover:text-dark-on-surface cursor-pointer min-h-[32px] px-2"
              >
                Dismiss
              </button>
            </motion.p>
          )}
        </AnimatePresence>

        {/* KPI Telemetry Strip */}
        <section
          aria-label="System analytics summary"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-gutter-md"
        >
          <article className="cs-interactive-card rounded-md bg-dark-surface-container-low/90 border border-dark-outline-variant hover:border-dark-outline p-3.5 sm:p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              Total Goa Exposure
            </span>
            <span className="font-headline text-title-lg sm:text-headline-md text-dark-on-surface tabular-nums">
              {formatINR(totalReported)}
            </span>
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              {complaints.length} active case files
            </span>
          </article>

          <article className="cs-interactive-card rounded-md bg-dark-surface-container-low/90 border border-dark-outline-variant hover:border-dark-outline p-3.5 sm:p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              Freeze Preservation Rate
            </span>
            <span className="font-headline text-title-lg sm:text-headline-md text-dark-primary tabular-nums">
              {freezeRate}%
            </span>
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              {formatINR(totalFrozen)} secured in liens
            </span>
          </article>

          <article className="cs-interactive-card rounded-md bg-dark-surface-container-low/90 border border-dark-outline-variant hover:border-dark-outline p-3.5 sm:p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              Recovered to Victims
            </span>
            <span className="font-headline text-title-lg sm:text-headline-md text-dark-on-surface tabular-nums">
              {formatINR(totalRecovered)}
            </span>
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              Court-authorized releases
            </span>
          </article>

          <article className="cs-interactive-card rounded-md bg-dark-surface-container-low/90 border border-dark-outline-variant hover:border-dark-outline p-3.5 sm:p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              Audit Log Entries
            </span>
            <span className="font-headline text-title-lg sm:text-headline-md text-dark-on-surface tabular-nums">
              {bankLogs.length}
            </span>
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              SHA-256 compliance trail
            </span>
          </article>
        </section>

        {/* Institution Governance & Cross-Portal Case Oversight */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          {/* Connected Goa Cyber Cells & Banking Desks */}
          <section
            id="admin-institutions"
            className="lg:col-span-5 rounded-md bg-dark-surface-container-low/90 border border-dark-outline-variant p-4 sm:p-gutter-lg flex flex-col gap-gutter-md"
          >
            <header className="flex items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-title text-title-lg text-dark-on-surface">
                  Connected Cells &amp; Banking Desks
                </h2>
                <span className="font-label text-label-sm text-dark-on-surface-variant">
                  Toggle operational status for RBAC endpoints
                </span>
              </div>
              <span className="font-mono text-mono-sm text-dark-on-surface-variant shrink-0">
                {institutions.filter((i) => i.status === 'Active').length}/
                {institutions.length} ONLINE
              </span>
            </header>

            <ul className="flex flex-col gap-gutter-sm">
              {institutions.map((org) => {
                const isActive = org.status === 'Active';
                return (
                  <li
                    key={org.id}
                    className="cs-interactive-card rounded bg-dark-surface-container border border-dark-outline-variant hover:border-dark-outline p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex flex-col gap-gutter-xs min-w-0">
                      <span className="font-label text-label-lg text-dark-on-surface">
                        {org.name}
                      </span>
                      <span className="font-body text-body-md text-dark-on-surface-variant">
                        {org.lead}
                      </span>
                      <span className="font-mono text-mono-sm text-dark-on-surface-variant">
                        {org.protocol}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleInstitution(org.id)}
                      className={`cs-btn-tactile px-3 py-2 min-h-[44px] sm:min-h-9 rounded font-mono text-mono-sm border shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-dark-surface-container-high border-dark-primary/50 text-dark-primary hover:border-dark-primary'
                          : 'bg-dark-surface-container-lowest border-dark-outline text-dark-on-surface-variant hover:text-dark-on-surface'
                      }`}
                    >
                      {org.status}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Cross-Portal Case Oversight */}
          <section className="lg:col-span-7 rounded-md bg-dark-surface-container-low/90 border border-dark-outline-variant overflow-hidden">
            <div className="px-4 sm:px-gutter-lg py-gutter-md border-b border-dark-outline-variant flex items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-title text-title-lg text-dark-on-surface">
                  Cross-Portal Case Oversight
                </h2>
                <span className="font-label text-label-sm text-dark-on-surface-variant">
                  Inspect live complaint states across Victim, Investigator, and
                  Bank views
                </span>
              </div>
              <span className="font-mono text-mono-sm text-dark-on-surface-variant shrink-0">
                {complaints.length} FILES
              </span>
            </div>

            {/* Mobile Tap Cards */}
            <div className="md:hidden divide-y divide-dark-outline-variant">
              {complaints.map((item) => (
                <div
                  key={`mob-admin-${item.id}`}
                  className="p-4 flex flex-col gap-2.5"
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
                      {item.assignedStation}
                    </span>
                    <span className="font-mono text-mono-sm text-dark-on-surface-variant shrink-0">
                      Frozen {formatINR(item.frozenAmount)}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onNavigatePortal('victim', item.id)}
                      className="cs-btn-tactile min-h-[44px] rounded bg-dark-surface-container border border-dark-outline-variant font-label text-label-sm text-dark-on-surface hover:border-dark-primary cursor-pointer"
                    >
                      Victim
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigatePortal('investigator', item.id)}
                      className="cs-btn-tactile min-h-[44px] rounded bg-dark-surface-container border border-dark-outline-variant font-label text-label-sm text-dark-on-surface hover:border-dark-primary cursor-pointer"
                    >
                      Investigate
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigatePortal('bank', item.id)}
                      className="cs-btn-tactile min-h-[44px] rounded bg-dark-surface-container border border-dark-outline-variant font-label text-label-sm text-dark-on-surface hover:border-dark-primary cursor-pointer"
                    >
                      Bank
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-dark-outline-variant bg-dark-surface-container">
                    <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-dark-on-surface-variant">
                      Case &amp; Station
                    </th>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-dark-on-surface-variant text-right">
                      Reported
                    </th>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-dark-on-surface-variant text-right">
                      Frozen
                    </th>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-dark-on-surface-variant text-right">
                      Open In
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dark-outline-variant">
                  {complaints.map((item) => (
                    <tr
                      key={`desk-admin-${item.id}`}
                      className="hover:bg-dark-surface-container/60 transition-colors duration-state-change"
                    >
                      <td className="px-gutter-md py-gutter-md">
                        <div className="font-mono text-mono-md text-dark-primary tabular-nums">
                          {item.id}
                        </div>
                        <div className="font-label text-label-sm text-dark-on-surface-variant">
                          {item.stationShort} · {item.statusLabel}
                        </div>
                      </td>
                      <td className="px-gutter-md py-gutter-md font-mono text-mono-md text-dark-on-surface text-right tabular-nums whitespace-nowrap">
                        {formatINR(item.reportedAmount)}
                      </td>
                      <td className="px-gutter-md py-gutter-md font-mono text-mono-md text-dark-primary text-right tabular-nums whitespace-nowrap">
                        {formatINR(item.frozenAmount)}
                      </td>
                      <td className="px-gutter-md py-gutter-md text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onNavigatePortal('victim', item.id)}
                            className="cs-btn-tactile px-2.5 py-1.5 rounded bg-dark-surface-container border border-dark-outline-variant font-label text-label-sm text-dark-on-surface hover:border-dark-primary cursor-pointer"
                          >
                            Victim
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onNavigatePortal('investigator', item.id)
                            }
                            className="cs-btn-tactile px-2.5 py-1.5 rounded bg-dark-surface-container border border-dark-outline-variant font-label text-label-sm text-dark-on-surface hover:border-dark-primary cursor-pointer"
                          >
                            Investigate
                          </button>
                          <button
                            type="button"
                            onClick={() => onNavigatePortal('bank', item.id)}
                            className="cs-btn-tactile px-2.5 py-1.5 rounded bg-dark-surface-container border border-dark-outline-variant font-label text-label-sm text-dark-on-surface hover:border-dark-primary cursor-pointer"
                          >
                            Bank
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Interactive Audit Logs Explorer */}
        <section
          id="admin-audit-logs"
          className="rounded-md bg-dark-surface-container-low/90 border border-dark-outline-variant p-4 sm:p-gutter-lg flex flex-col gap-gutter-md"
        >
          <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-title text-title-lg text-dark-on-surface">
                System &amp; Bank Compliance Audit Logs
              </h2>
              <span className="font-label text-label-sm text-dark-on-surface-variant">
                Showing {filteredLogs.length} of {bankLogs.length} immutable
                coordination records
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
              onClick={handleExportCsv}
              className="w-full sm:w-auto px-gutter-md py-2 min-h-[44px] sm:min-h-10 whitespace-nowrap shrink-0"
            >
              <span
                className="material-symbols-outlined text-title-md"
                aria-hidden="true"
              >
                download
              </span>
              <span>Export CSV</span>
            </SpecularButton>
          </header>

          {/* Search & Case Filter */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-gutter-sm">
            <label className="sm:col-span-7 flex flex-col gap-gutter-xs">
              <span className="sr-only">Search audit logs</span>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter logs by case ID, bank account, lien reference, or summary..."
                className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-md py-2.5 min-h-[44px] font-body text-body-md text-dark-on-surface placeholder:text-dark-outline focus:border-dark-primary focus:ring-1 focus:ring-dark-primary focus:outline-none"
              />
            </label>

            <label className="sm:col-span-5 flex flex-col gap-gutter-xs">
              <span className="sr-only">Filter audit logs by case</span>
              <select
                aria-label="Filter audit logs by case"
                value={caseFilter}
                onChange={(e) => setCaseFilter(e.target.value)}
                className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-md py-2.5 min-h-[44px] font-mono text-mono-md text-dark-on-surface focus:border-dark-primary focus:ring-1 focus:ring-dark-primary focus:outline-none"
              >
                <option value="ALL">All Cases ({bankLogs.length})</option>
                {caseFilterOptions.map((cid) => (
                  <option key={cid} value={cid}>
                    {cid}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {filteredLogs.length === 0 ? (
            <div className="rounded bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col items-center gap-gutter-sm text-center">
              <p className="font-body text-body-md text-dark-on-surface-variant">
                No audit log records match your current search or case filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCaseFilter('ALL');
                }}
                className="cs-btn-tactile px-gutter-md py-2 min-h-[44px] sm:min-h-10 rounded bg-dark-surface-container-high border border-dark-outline-variant font-label text-label-lg text-dark-on-surface hover:border-dark-primary cursor-pointer"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <ul className="flex flex-col gap-gutter-sm">
              <AnimatePresence initial={false}>
                {filteredLogs.map((entry) => (
                  <motion.li
                    key={entry.id}
                    {...LIST_ITEM_ANIMATE}
                    className="rounded bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                      <span className="font-mono text-mono-sm text-dark-primary">
                        {entry.caseId} · {entry.bankAccount}
                      </span>
                      <span className="font-mono text-mono-sm text-dark-on-surface-variant">
                        {entry.timestamp}
                      </span>
                    </div>
                    <p className="font-body text-body-md text-dark-on-surface-variant">
                      {entry.summary}
                    </p>
                    {entry.attachmentName && (
                      <div className="font-mono text-mono-sm text-dark-on-surface-variant pt-1">
                        Attachment: {entry.attachmentName}
                        {entry.attachmentHash ? ` · ${entry.attachmentHash}` : ''}
                      </div>
                    )}
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </section>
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
              onClick={() => onNavigatePortal('bank')}
              className="font-label text-label-sm text-dark-on-surface-variant hover:text-dark-on-surface cursor-pointer"
            >
              Bank Portal
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
