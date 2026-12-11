import { motion } from 'motion/react';
import React, { useEffect, useState } from 'react';
import { BankComplianceEntry, PortalView } from '../types/cybershield';
import { EASE_EXIT, EASE_SETTLE } from '../utils/motion';

function useEscapeClose(onClose: () => void) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);
}

const BACKDROP_ANIM = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.18, ease: EASE_SETTLE } },
  exit: { opacity: 0, transition: { duration: 0.14, ease: EASE_EXIT } },
};

const PANEL_ANIM = {
  initial: { opacity: 0, scale: 0.97, y: 8 },
  animate: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: 0.22, ease: EASE_SETTLE },
  },
  exit: {
    opacity: 0,
    scale: 0.98,
    y: 4,
    transition: { duration: 0.14, ease: EASE_EXIT },
  },
};

interface PortalLoginModalProps {
  currentPortal: PortalView;
  onSelectPortal: (portal: PortalView) => void;
  onClose: () => void;
}

export function PortalLoginModal({
  currentPortal,
  onSelectPortal,
  onClose,
}: PortalLoginModalProps) {
  const roles: Array<{
    id: PortalView;
    title: string;
    subtitle: string;
    persona: string;
    icon: string;
  }> = [
    {
      id: 'victim',
      title: 'Victim Portal',
      subtitle: 'Track complaints, seal SHA-256 evidence, view updates',
      persona: 'Citizen Workspace · Aarav Naik',
      icon: 'person_shield',
    },
    {
      id: 'investigator',
      title: 'Police Investigator Portal',
      subtitle: 'Triage cases, detect fraud networks, issue bank holds',
      persona: 'Panaji Cyber Cell · Insp. R. Kulkarni',
      icon: 'policy',
    },
    {
      id: 'bank',
      title: 'Bank Officer Portal',
      subtitle: 'Acknowledge directives, update freeze status, upload liens',
      persona: 'Nodal Desk · S. Deshmukh',
      icon: 'account_balance',
    },
    {
      id: 'admin',
      title: 'Super Administrator Portal',
      subtitle: 'Governance oversight, station SLAs, complete audit logs',
      persona: 'Command Oversight · Goa Region',
      icon: 'admin_panel_settings',
    },
  ];

  useEscapeClose(onClose);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="portal-login-title"
      variants={BACKDROP_ANIM}
      initial="initial"
      animate="animate"
      exit="exit"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-[2px] p-0 sm:p-gutter-md"
    >
      <motion.div
        variants={PANEL_ANIM}
        className="w-full max-w-2xl rounded-t-2xl sm:rounded-md bg-dark-surface-container-low border border-dark-outline-variant p-4 sm:p-gutter-lg flex flex-col gap-gutter-lg max-h-[90vh] overflow-y-auto"
      >
        <header className="flex items-start justify-between gap-gutter-md border-b border-dark-outline-variant pb-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h2
              id="portal-login-title"
              className="font-headline text-headline-md text-dark-on-surface"
            >
              Switch Portal Workspace
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[44px] min-h-[44px] sm:w-9 sm:h-9 sm:min-w-0 sm:min-h-0 rounded bg-dark-surface-container-high border border-dark-outline-variant flex items-center justify-center text-dark-on-surface hover:border-dark-primary cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md">
              close
            </span>
          </button>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          {roles.map((role) => {
            const isCurrent = currentPortal === role.id;
            return (
              <button
                key={role.id}
                type="button"
                onClick={() => {
                  onSelectPortal(role.id);
                  onClose();
                }}
                className={`cs-interactive-card text-left rounded-md p-gutter-md border flex flex-col justify-between gap-gutter-md cursor-pointer ${
                  isCurrent
                    ? 'bg-dark-surface-container-high border-dark-primary'
                    : 'bg-dark-surface-container border-dark-outline-variant hover:border-dark-primary'
                }`}
              >
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-title text-title-md text-dark-on-surface">
                      {role.title}
                    </span>
                    <span
                      className="material-symbols-outlined text-dark-on-surface-variant shrink-0"
                      aria-hidden="true"
                    >
                      {role.icon}
                    </span>
                  </div>
                  <span className="font-body text-body-md text-dark-on-surface-variant">
                    {role.subtitle}
                  </span>
                </div>
                <span className="font-label text-label-sm text-dark-on-surface-variant pt-gutter-sm border-t border-dark-outline-variant">
                  {role.persona}
                </span>
              </button>
            );
          })}
        </div>

        <footer className="flex items-center justify-between gap-gutter-md pt-gutter-sm border-t border-dark-outline-variant">
          <button
            type="button"
            onClick={() => {
              onSelectPortal('landing');
              onClose();
            }}
            className="min-h-[44px] sm:min-h-0 font-label text-label-lg text-dark-on-surface-variant hover:text-dark-on-surface cursor-pointer"
          >
            ← Return to Public Landing
          </button>
        </footer>
      </motion.div>
    </motion.div>
  );
}

interface ReportFraudModalProps {
  onSubmitReport: (payload: {
    victimName: string;
    location: string;
    phone: string;
    fraudType: string;
    bankName: string;
    maskedAccount: string;
    utrReference: string;
    reportedAmount: number;
    description: string;
  }) => void;
  onClose: () => void;
}

export function ReportFraudModal({
  onSubmitReport,
  onClose,
}: ReportFraudModalProps) {
  const [victimName, setVictimName] = useState('');
  const [location, setLocation] = useState('Panaji, Goa');
  const [phone, setPhone] = useState('+91 98230-XXXXX');
  const [fraudType, setFraudType] = useState('UPI Fraud');
  const [bankName, setBankName] = useState('HDFC Bank');
  const [maskedAccount, setMaskedAccount] = useState('XXXX-6192');
  const [utrReference, setUtrReference] = useState('UTR 6349904412XX');
  const [amountInput, setAmountInput] = useState('25000');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseInt(amountInput.replace(/[^0-9]/g, ''), 10);
    if (!victimName.trim()) {
      setError('Please enter victim name.');
      return;
    }
    if (!numericAmount || numericAmount <= 0) {
      setError('Please enter a valid reported loss amount in INR.');
      return;
    }
    onSubmitReport({
      victimName: victimName.trim(),
      location: location.trim() || 'Panaji, Goa',
      phone: phone.trim() || '+91 98230-XXXXX',
      fraudType,
      bankName,
      maskedAccount: maskedAccount.trim() || 'XXXX-0000',
      utrReference: utrReference.trim() || 'UTR 6349904412XX',
      reportedAmount: numericAmount,
      description:
        description.trim() ||
        `${fraudType} — Unauthorized transfer reported via Citizen Intake`,
    });
    onClose();
  };

  useEscapeClose(onClose);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-fraud-title"
      variants={BACKDROP_ANIM}
      initial="initial"
      animate="animate"
      exit="exit"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-[2px] p-0 sm:p-gutter-md"
    >
      <motion.div
        variants={PANEL_ANIM}
        className="w-full max-w-xl rounded-t-2xl sm:rounded-md bg-dark-surface-container-low border border-dark-outline-variant p-4 sm:p-gutter-lg flex flex-col gap-gutter-md max-h-[90vh] overflow-y-auto"
      >
        <header className="flex items-start justify-between gap-gutter-md border-b border-dark-outline-variant pb-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h2
              id="report-fraud-title"
              className="font-headline text-headline-md text-dark-on-surface"
            >
              Report Cyber Fraud Complaint
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[44px] min-h-[44px] sm:w-9 sm:h-9 sm:min-w-0 sm:min-h-0 rounded bg-dark-surface-container-high border border-dark-outline-variant flex items-center justify-center text-dark-on-surface hover:border-dark-primary cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md">
              close
            </span>
          </button>
        </header>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-dark-on-surface">
                Complainant Name
              </span>
              <input
                type="text"
                value={victimName}
                onChange={(e) => setVictimName(e.target.value)}
                placeholder="e.g. Rohan Prabhu"
                className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-dark-on-surface focus:border-dark-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-dark-on-surface">
                Location (Goa District)
              </span>
              <select
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-dark-on-surface focus:border-dark-primary focus:outline-none"
              >
                <option>Panaji, Goa</option>
                <option>Margao, Goa</option>
                <option>Mapusa, Goa</option>
                <option>Vasco, Goa</option>
                <option>Ponda, Goa</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-dark-on-surface">
                Fraud Category
              </span>
              <select
                value={fraudType}
                onChange={(e) => setFraudType(e.target.value)}
                className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-dark-on-surface focus:border-dark-primary focus:outline-none"
              >
                <option>UPI Fraud</option>
                <option>Investment Scam</option>
                <option>Phishing</option>
                <option>Card / NetBanking Fraud</option>
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-dark-on-surface">
                Reported Amount (INR)
              </span>
              <input
                type="text"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-md py-gutter-sm font-mono text-mono-md text-dark-on-surface focus:border-dark-primary focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-dark-on-surface">
                Beneficiary Bank
              </span>
              <select
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-dark-on-surface focus:border-dark-primary focus:outline-none"
              >
                <option>HDFC Bank</option>
                <option>SBI</option>
                <option>ICICI Bank</option>
                <option>Axis Bank</option>
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-dark-on-surface">
                Masked Account
              </span>
              <input
                type="text"
                value={maskedAccount}
                onChange={(e) => setMaskedAccount(e.target.value)}
                className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-md py-gutter-sm font-mono text-mono-md text-dark-on-surface focus:border-dark-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-dark-on-surface">
                Contact Phone
              </span>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-md py-gutter-sm font-mono text-mono-md text-dark-on-surface focus:border-dark-primary focus:outline-none"
              />
            </label>
          </div>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-lg text-dark-on-surface">
              UTR / Transaction Reference &amp; Summary
            </span>
            <input
              type="text"
              value={utrReference}
              onChange={(e) => setUtrReference(e.target.value)}
              placeholder="UTR 6349904412XX"
              className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-md py-gutter-sm font-mono text-mono-md text-dark-on-surface focus:border-dark-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-lg text-dark-on-surface">
              Incident Summary
            </span>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe how the unauthorized debit or collect request occurred"
              className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-dark-on-surface focus:border-dark-primary focus:outline-none"
            />
          </label>

          {error && (
            <p className="font-label text-label-sm text-danger">{error}</p>
          )}

          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-dark-outline-variant">
            <button
              type="button"
              onClick={onClose}
              className="px-gutter-md py-gutter-sm min-h-10 rounded bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-gutter-lg py-gutter-sm min-h-10 rounded bg-dark-primary text-dark-on-primary font-label text-label-lg hover:bg-dark-primary-container hover:text-dark-on-primary-container cursor-pointer"
            >
              Submit Complaint
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

interface AdditionalInfoModalProps {
  caseId: string;
  onSubmitInfo: (caseId: string, note: string) => void;
  onClose: () => void;
}

export function AdditionalInfoModal({
  caseId,
  onSubmitInfo,
  onClose,
}: AdditionalInfoModalProps) {
  const [note, setNote] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    onSubmitInfo(caseId, note.trim());
    onClose();
  };

  useEscapeClose(onClose);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="additional-info-title"
      variants={BACKDROP_ANIM}
      initial="initial"
      animate="animate"
      exit="exit"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-[2px] p-0 sm:p-gutter-md"
    >
      <motion.div
        variants={PANEL_ANIM}
        className="w-full max-w-lg rounded-t-2xl sm:rounded-md bg-dark-surface-container-low border border-dark-outline-variant p-4 sm:p-gutter-lg flex flex-col gap-gutter-md max-h-[90vh] overflow-y-auto"
      >
        <header className="flex items-start justify-between gap-gutter-md border-b border-dark-outline-variant pb-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-mono text-mono-sm text-dark-primary">
              {caseId} · SUPPLEMENTARY STATEMENT
            </span>
            <h2
              id="additional-info-title"
              className="font-headline text-headline-md text-dark-on-surface"
            >
              Submit Additional Information
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[44px] min-h-[44px] sm:w-9 sm:h-9 sm:min-w-0 sm:min-h-0 rounded bg-dark-surface-container-high border border-dark-outline-variant flex items-center justify-center text-dark-on-surface cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md">
              close
            </span>
          </button>
        </header>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-lg text-dark-on-surface">
              Supplementary Details for Investigator
            </span>
            <textarea
              rows={4}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Provide any additional suspect phone numbers, UPI handles, or transaction timestamps..."
              className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-dark-on-surface focus:border-dark-primary focus:outline-none"
            />
          </label>
          <div className="flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] sm:min-h-10 px-gutter-md py-gutter-sm rounded bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] sm:min-h-10 px-gutter-lg py-gutter-sm rounded bg-dark-primary text-dark-on-primary font-label text-label-lg cursor-pointer"
            >
              Append to Case File
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

interface RequestHistoryModalProps {
  bankLogs: BankComplianceEntry[];
  onClose: () => void;
}

export function RequestHistoryModal({
  bankLogs,
  onClose,
}: RequestHistoryModalProps) {
  useEscapeClose(onClose);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="request-history-title"
      variants={BACKDROP_ANIM}
      initial="initial"
      animate="animate"
      exit="exit"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-[2px] p-0 sm:p-gutter-md"
    >
      <motion.div
        variants={PANEL_ANIM}
        className="w-full max-w-2xl rounded-t-2xl sm:rounded-md bg-dark-surface-container-low border border-dark-outline-variant p-4 sm:p-gutter-lg flex flex-col gap-gutter-md max-h-[88vh]"
      >
        <header className="flex items-start justify-between gap-gutter-md border-b border-dark-outline-variant pb-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h2
              id="request-history-title"
              className="font-headline text-headline-md text-dark-on-surface"
            >
              Complete Request &amp; Compliance History
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[44px] min-h-[44px] sm:w-9 sm:h-9 sm:min-w-0 sm:min-h-0 rounded bg-dark-surface-container-high border border-dark-outline-variant flex items-center justify-center text-dark-on-surface cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md">
              close
            </span>
          </button>
        </header>

        <ul className="overflow-y-auto flex flex-col gap-gutter-sm pr-gutter-xs">
          {bankLogs.map((entry) => (
            <li
              key={entry.id}
              className="rounded bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs"
            >
              <div className="flex items-center justify-between gap-gutter-sm">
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
                <span className="font-mono text-mono-sm text-dark-on-surface-variant">
                  Attachment: {entry.attachmentName} ({entry.attachmentHash})
                </span>
              )}
            </li>
          ))}
        </ul>
      </motion.div>
    </motion.div>
  );
}
