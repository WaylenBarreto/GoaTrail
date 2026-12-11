import {
  sendSignInLinkToEmail,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import React, { useEffect, useState } from 'react';
import {
  auth,
  fetchLatestEmulatorLink,
  signInWithGoogleSmart,
  useEmulators,
} from '../firebaseClient';
import { BankComplianceEntry, PortalView } from '../types/cybershield';

function useEscapeClose(onClose: () => void) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);
}

function ModalCloseButton({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }}
      aria-label="Close modal"
      className="relative z-30 shrink-0 min-w-[40px] min-h-[40px] rounded bg-dark-surface-container-high border border-dark-outline-variant flex items-center justify-center text-dark-on-surface hover:border-dark-primary cursor-pointer"
    >
      <svg
        className="w-4 h-4 pointer-events-none"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M18 6 6 18M6 6l12 12" />
      </svg>
    </button>
  );
}

interface PortalLoginModalProps {
  currentPortal: PortalView;
  userEmail?: string;
  onSignOut?: () => void | Promise<void>;
  onSelectPortal: (portal: PortalView) => void;
  onNavigateAuth?: (mode: 'signup' | 'login') => void;
  onClose: () => void;
}

const SEEDED_EMAILS = [
  'victim@example.test',
  'officer@example.test',
  'bank@example.test',
  'supervisor@example.test',
];

export function PortalLoginModal({
  userEmail,
  onSignOut,
  onNavigateAuth,
  onClose,
}: PortalLoginModalProps) {
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [showLinkMode, setShowLinkMode] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authStatus, setAuthStatus] = useState<string | null>(null);
  const [emulatorLink, setEmulatorLink] = useState('');

  const handleGoogleSignIn = async () => {
    if (authBusy) return;
    setAuthBusy(true);
    setAuthStatus(null);
    try {
      const cred = await signInWithGoogleSmart();
      if (!cred) return; // Redirect initiated
      setAuthStatus(`Signed in with Google as ${cred.user.email}.`);
      onClose();
    } catch (err) {
      setAuthStatus(
        err instanceof Error ? err.message : 'Google sign-in failed.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = authEmail.trim();
    if (!target || !authPassword || authBusy) return;
    setAuthBusy(true);
    setAuthStatus(null);
    try {
      await signInWithEmailAndPassword(auth, target, authPassword);
      onClose();
    } catch (err) {
      setAuthStatus(
        err instanceof Error ? err.message : 'Email or password is incorrect.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = authEmail.trim();
    if (!target || authBusy) return;
    setAuthBusy(true);
    setAuthStatus(null);
    setEmulatorLink('');
    try {
      try {
        sessionStorage.setItem('goatrail_pending_email', target);
      } catch {
        // ignore
      }
      await sendSignInLinkToEmail(auth, target, {
        url: location.origin + '/',
        handleCodeInApp: true,
      });
      if (useEmulators) {
        const link = await fetchLatestEmulatorLink(target);
        setEmulatorLink(link);
        setAuthStatus(
          link
            ? 'Sign-in link ready below.'
            : 'Check the Firebase emulator terminal for the sign-in link.'
        );
      } else {
        setAuthStatus('Check your inbox for the sign-in link.');
      }
    } catch (err) {
      setAuthStatus(
        err instanceof Error ? err.message : 'Could not send sign-in link.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  useEscapeClose(onClose);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="portal-login-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-[2px] p-0 sm:p-gutter-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-2xl sm:rounded-md bg-dark-surface-container-low border border-dark-outline-variant p-5 sm:p-gutter-lg flex flex-col gap-gutter-md max-h-[90vh] overflow-y-auto shadow-2xl"
      >
        <header className="flex items-start justify-between gap-gutter-md border-b border-dark-outline-variant pb-gutter-md">
          <div className="flex flex-col gap-1">
            <h2
              id="portal-login-title"
              className="font-headline text-headline-sm sm:text-headline-md text-dark-on-surface"
            >
              {userEmail ? 'Signed In Account' : 'Sign In to GoaTrail'}
            </h2>
            <p className="font-body text-xs text-dark-on-surface-variant">
              Use your Google account or verified email to sync complaints and evidence.
            </p>
          </div>
          <ModalCloseButton onClose={onClose} />
        </header>

        {userEmail ? (
          <div className="rounded-md bg-dark-surface-container border border-dark-outline-variant p-gutter-md flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col">
                <span className="text-xs text-dark-on-surface-variant">
                  Active session
                </span>
                <span className="font-mono text-sm text-dark-primary">
                  {userEmail}
                </span>
              </div>
              {onSignOut && (
                <button
                  type="button"
                  onClick={async () => {
                    await onSignOut();
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded border border-dark-outline-variant text-xs font-label text-dark-on-surface hover:border-dark-primary cursor-pointer"
                >
                  Sign Out
                </button>
              )}
            </div>
            <p className="text-xs text-dark-on-surface-variant">
              Use the top navigation tabs to switch between Home, Victim, Investigator, Bank, and Admin views.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <button
              type="button"
              disabled={authBusy}
              onClick={handleGoogleSignIn}
              className="w-full px-4 py-2.5 min-h-[44px] rounded-md border border-[#dadce0] bg-white hover:bg-[#f8f9fa] text-[#1f1f1f] text-sm font-medium shadow-sm flex items-center justify-center gap-3 cursor-pointer transition-colors disabled:opacity-60"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
              <span>Continue with Google</span>
            </button>

            <div className="flex items-center gap-2 text-xs text-dark-on-surface-variant">
              <div className="h-px flex-1 bg-dark-outline-variant" />
              <span>OR USE EMAIL</span>
              <div className="h-px flex-1 bg-dark-outline-variant" />
            </div>

            {!showLinkMode ? (
              <form onSubmit={handlePasswordSignIn} className="flex flex-col gap-2.5">
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="Email address"
                  className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-3 py-2.5 text-sm text-dark-on-surface focus:border-dark-primary focus:outline-none"
                />
                <input
                  type="password"
                  required
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-3 py-2.5 text-sm text-dark-on-surface focus:border-dark-primary focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full px-4 py-2.5 rounded bg-dark-primary text-dark-on-primary font-label text-label-md disabled:opacity-50 cursor-pointer"
                >
                  {authBusy ? 'Signing In…' : 'Sign In with Email & Password'}
                </button>
                <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setShowLinkMode(true)}
                    className="text-dark-on-surface-variant hover:text-dark-on-surface underline cursor-pointer"
                  >
                    Use passwordless email link
                  </button>
                  {onNavigateAuth && (
                    <button
                      type="button"
                      onClick={() => {
                        onNavigateAuth('signup');
                        onClose();
                      }}
                      className="text-dark-primary font-medium hover:underline cursor-pointer"
                    >
                      Create an account →
                    </button>
                  )}
                </div>
              </form>
            ) : (
              <form onSubmit={handleSendLink} className="flex flex-col gap-2.5">
                {useEmulators && (
                  <div className="flex flex-wrap gap-1.5">
                    {SEEDED_EMAILS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setAuthEmail(em)}
                        className="px-2 py-0.5 rounded border border-dark-outline-variant text-xs font-mono text-dark-on-surface-variant hover:text-dark-on-surface cursor-pointer"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                )}
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="Enter email for instant sign-in link"
                  className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-3 py-2.5 text-sm text-dark-on-surface focus:border-dark-primary focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full px-4 py-2.5 rounded bg-dark-primary text-dark-on-primary font-label text-label-md disabled:opacity-50 cursor-pointer"
                >
                  {authBusy ? 'Sending…' : 'Send Sign-In Link'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowLinkMode(false)}
                  className="text-xs text-dark-on-surface-variant hover:text-dark-on-surface underline self-start cursor-pointer"
                >
                  ← Back to Email & Password
                </button>
              </form>
            )}

            {authStatus && (
              <p className="text-xs font-body text-dark-on-surface-variant" role="status">
                {authStatus}
              </p>
            )}
            {emulatorLink && (
              <a
                href={emulatorLink}
                className="text-xs font-mono text-dark-primary underline break-all"
              >
                Click to verify &amp; sign in as {authEmail}
              </a>
            )}
          </div>
        )}
      </div>
    </div>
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
    suspectIdentifier?: string;
  }) => void | Promise<void>;
  onExtractWithGroq?: (narrative: string) => Promise<Record<string, unknown>>;
  onClose: () => void;
}

export function ReportFraudModal({
  onSubmitReport,
  onExtractWithGroq,
  onClose,
}: ReportFraudModalProps) {
  const [victimName, setVictimName] = useState('');
  const [location, setLocation] = useState('Panaji, Goa');
  const [phone, setPhone] = useState('');
  const [fraudType, setFraudType] = useState('UPI Fraud');
  const [bankName, setBankName] = useState('HDFC Bank');
  const [maskedAccount, setMaskedAccount] = useState('');
  const [utrReference, setUtrReference] = useState('');
  const [suspectIdentifier, setSuspectIdentifier] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [groqLoading, setGroqLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGroqExtract = async () => {
    if (!onExtractWithGroq || !description.trim() || groqLoading) return;
    setGroqLoading(true);
    setError(null);
    try {
      const res = await onExtractWithGroq(description.trim());
      if (typeof res.fraudType === 'string' && res.fraudType) {
        setFraudType(res.fraudType);
      }
      if (typeof res.bankName === 'string' && res.bankName) {
        setBankName(res.bankName);
      }
      if (typeof res.utrReference === 'string' && res.utrReference) {
        setUtrReference(res.utrReference);
      }
      if (typeof res.suspectIdentifier === 'string' && res.suspectIdentifier) {
        setSuspectIdentifier(res.suspectIdentifier);
      }
      if (typeof res.estimatedAmountInr === 'number' && res.estimatedAmountInr > 0) {
        setAmountInput(String(res.estimatedAmountInr));
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Groq AI extraction failed.'
      );
    } finally {
      setGroqLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const numericAmount = parseInt(amountInput.replace(/[^0-9]/g, ''), 10);
    if (!victimName.trim()) {
      setError('Please enter victim name.');
      return;
    }
    if (!numericAmount || numericAmount <= 0) {
      setError('Please enter a valid reported loss amount in INR.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmitReport({
        victimName: victimName.trim(),
        location: location.trim() || 'Panaji, Goa',
        phone: phone.trim() || 'Protected',
        fraudType,
        bankName,
        maskedAccount: maskedAccount.trim() || 'XXXX-0000',
        utrReference: utrReference.trim() || `UTR-${Date.now().toString().slice(-8)}`,
        reportedAmount: numericAmount,
        description:
          description.trim() ||
          `${fraudType} — Unauthorized transfer reported via Citizen Intake`,
        suspectIdentifier: suspectIdentifier.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit complaint.');
    } finally {
      setSubmitting(false);
    }
  };

  useEscapeClose(onClose);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-fraud-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-[2px] p-0 sm:p-gutter-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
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
          <ModalCloseButton onClose={onClose} />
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

          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-lg text-dark-on-surface">
                Incident Summary / SMS / Alert Text
              </span>
              {onExtractWithGroq && (
                <button
                  type="button"
                  disabled={groqLoading || !description.trim()}
                  onClick={handleGroqExtract}
                  className="px-2.5 py-1 rounded bg-dark-surface-container-high border border-dark-outline-variant text-xs font-label text-dark-primary disabled:opacity-50 cursor-pointer"
                >
                  {groqLoading ? 'Extracting…' : 'Auto-Fill from Text'}
                </button>
              )}
            </div>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Paste bank alert SMS or describe how the unauthorized debit occurred"
              className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-dark-on-surface focus:border-dark-primary focus:outline-none"
            />
          </div>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-lg text-dark-on-surface">
              Suspect UPI / Account / Phone (optional)
            </span>
            <input
              type="text"
              value={suspectIdentifier}
              onChange={(e) => setSuspectIdentifier(e.target.value)}
              placeholder="e.g. fraudster@okicici or 98XXXXXXXX"
              className="w-full rounded bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-md py-gutter-sm font-mono text-mono-md text-dark-on-surface focus:border-dark-primary focus:outline-none"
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
              disabled={submitting}
              className="px-gutter-lg py-gutter-sm min-h-10 rounded bg-dark-primary text-dark-on-primary font-label text-label-lg hover:bg-dark-primary-container hover:text-dark-on-primary-container disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Submitting…' : 'Submit Complaint'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface AdditionalInfoModalProps {
  caseId: string;
  onSubmitInfo: (caseId: string, note: string) => void | Promise<void>;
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
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="additional-info-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-[2px] p-0 sm:p-gutter-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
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
          <ModalCloseButton onClose={onClose} />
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
      </div>
    </div>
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
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="request-history-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-[2px] p-0 sm:p-gutter-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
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
          <ModalCloseButton onClose={onClose} />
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
      </div>
    </div>
  );
}
