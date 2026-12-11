import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { LandingView } from './components/LandingView';
import { MobilePortalBar } from './components/MobilePortalBar';
import {
  AdditionalInfoModal,
  PortalLoginModal,
  ReportFraudModal,
  RequestHistoryModal,
} from './components/Modals';
import { TopTaskBar } from './components/TopTaskBar';
import { ThemeProvider } from './context/ThemeContext';

const VictimPortalView = lazy(() =>
  import('./components/VictimPortalView').then((m) => ({
    default: m.VictimPortalView,
  }))
);
const InvestigatorPortalView = lazy(() =>
  import('./components/InvestigatorPortalView').then((m) => ({
    default: m.InvestigatorPortalView,
  }))
);
const BankOfficerPortalView = lazy(() =>
  import('./components/BankOfficerPortalView').then((m) => ({
    default: m.BankOfficerPortalView,
  }))
);
const AdminPortalView = lazy(() =>
  import('./components/AdminPortalView').then((m) => ({
    default: m.AdminPortalView,
  }))
);
import { INITIAL_BANK_LOGS, INITIAL_COMPLAINTS } from './data/initialData';
import {
  BankComplianceEntry,
  BankFreezeStatusLabel,
  ComplaintRecord,
  EvidenceItem,
  PortalView,
} from './types/cybershield';
import { currentISTTimestamp, formatINR } from './utils/crypto';
import { VIEW_TRANSITION } from './utils/motion';

const STORAGE_KEY_CASES = 'cybershield_goa_cases_v1';
const STORAGE_KEY_LOGS = 'cybershield_goa_logs_v1';

export default function App() {
  const [portal, setPortal] = useState<PortalView>('landing');
  const [activeCaseId, setActiveCaseId] = useState<string>('CS-2026-00142');

  const [complaints, setComplaints] = useState<ComplaintRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CASES);
      if (saved) {
        const parsed = JSON.parse(saved) as ComplaintRecord[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Fallback to initial data
    }
    return INITIAL_COMPLAINTS;
  });

  const [bankLogs, setBankLogs] = useState<BankComplianceEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_LOGS);
      if (saved) {
        const parsed = JSON.parse(saved) as BankComplianceEntry[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Fallback to initial data
    }
    return INITIAL_BANK_LOGS;
  });

  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [additionalInfoCaseId, setAdditionalInfoCaseId] = useState<
    string | null
  >(null);
  const [showRequestHistory, setShowRequestHistory] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CASES, JSON.stringify(complaints));
    } catch {
      // Ignore storage quota errors
    }
  }, [complaints]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(bankLogs));
    } catch {
      // Ignore storage quota errors
    }
  }, [bankLogs]);

  const handleNavigatePortal = (nextPortal: PortalView, caseId?: string) => {
    if (caseId) {
      setActiveCaseId(caseId);
    }
    setPortal(nextPortal);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddEvidence = (caseId: string, evidence: EvidenceItem) => {
    setComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== caseId) return c;
        return {
          ...c,
          lastUpdated: '11 December 2026',
          evidence: [evidence, ...c.evidence],
          updates: [
            {
              id: `upd-${Date.now()}`,
              title: 'Evidence Sealed (SHA-256)',
              timestamp: currentISTTimestamp(),
              message: `Uploaded ${evidence.fileName} (${evidence.category}) with digest ${evidence.sha256}.`,
              isNew: true,
            },
            ...c.updates,
          ],
        };
      })
    );
  };

  const handleMarkUpdatesRead = (caseId: string) => {
    setComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== caseId) return c;
        return {
          ...c,
          updates: c.updates.map((u) => ({ ...u, isNew: false })),
        };
      })
    );
  };

  const handleSubmitAdditionalInfo = (caseId: string, note: string) => {
    const ts = currentISTTimestamp();
    setComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== caseId) return c;
        return {
          ...c,
          lastUpdated: '11 December 2026',
          updates: [
            {
              id: `upd-${Date.now()}`,
              title: 'Supplementary Statement Logged',
              timestamp: ts,
              message: note,
              isNew: true,
            },
            ...c.updates,
          ],
        };
      })
    );
  };

  const handleAcknowledgeRequest = (caseId: string) => {
    const ts = currentISTTimestamp();
    let targetAccount = '';
    let reqId = '';

    setComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== caseId) return c;
        targetAccount = `${c.bankShort} ${c.maskedAccount}`;
        reqId = c.bankRequestId;
        return {
          ...c,
          acknowledged: true,
          freezeStatus:
            c.freezeStatus === 'Pending Ack'
              ? 'Acknowledged — Under Review'
              : c.freezeStatus,
          updates: [
            {
              id: `upd-${Date.now()}`,
              title: 'Bank Request Acknowledged',
              timestamp: ts,
              message: `${c.bankName} nodal desk acknowledged directive ${c.bankRequestId} for account ${c.maskedAccount}.`,
              isNew: true,
            },
            ...c.updates,
          ],
        };
      })
    );

    if (targetAccount) {
      setBankLogs((prev) => [
        {
          id: `log-${Date.now()}`,
          caseId,
          bankAccount: targetAccount,
          timestamp: ts,
          summary: `Nodal officer acknowledged police directive ${reqId} and initiated core banking hold verification.`,
        },
        ...prev,
      ]);
    }
  };

  const handleSubmitBankResponse = (payload: {
    caseId: string;
    freezeOption: string;
    frozenAmount: number;
    lienReference: string;
    attachmentName?: string;
    attachmentHash?: string;
  }) => {
    const ts = currentISTTimestamp();
    const isRecovered = payload.freezeOption === 'Recovery Released';
    const isFull = payload.freezeOption === 'Full Fund Freeze Recorded';
    const isNoBalance = payload.freezeOption === 'No Balance Available';

    const mappedFreezeStatus: BankFreezeStatusLabel = isRecovered
      ? 'Recovery Released'
      : isFull
        ? 'Full Fund Freeze Recorded'
        : isNoBalance
          ? 'No Balance Available'
          : payload.freezeOption === 'Acknowledged — Under Review'
            ? 'Acknowledged — Under Review'
            : 'Partial Hold Recorded';

    let logAccount = '';
    let stationName = '';

    setComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== payload.caseId) return c;
        logAccount = `${c.bankShort} ${c.maskedAccount}`;
        stationName = c.assignedStation;

        const nextRecovered = isRecovered
          ? payload.frozenAmount
          : c.recoveredAmount;
        const nextStatusLabel = isRecovered
          ? 'Partially Recovered'
          : 'Bank Coordination';

        const updatedTimeline = c.timeline.map((step) => {
          if (step.stepNumber <= 3) return { ...step, state: 'Completed' as const };
          if (step.stepNumber === 4) {
            return {
              ...step,
              description: `${c.bankName} nodal desk recorded ${formatINR(payload.frozenAmount)} (${payload.lienReference}) on ${c.maskedAccount}.`,
              state: isRecovered
                ? ('Completed' as const)
                : ('In Progress' as const),
            };
          }
          return {
            ...step,
            description: isRecovered
              ? `${formatINR(nextRecovered)} recovery release confirmed against legal authorization.`
              : step.description,
            state: isRecovered
              ? ('Completed' as const)
              : ('Awaiting Response' as const),
          };
        });

        return {
          ...c,
          acknowledged: true,
          frozenAmount: payload.frozenAmount,
          recoveredAmount: nextRecovered,
          lienReference: payload.lienReference,
          freezeFormOption: payload.freezeOption,
          freezeStatus: mappedFreezeStatus,
          statusLabel: nextStatusLabel,
          statusPrimaryBadge: isRecovered || payload.frozenAmount > 0,
          lastUpdated: '11 December 2026',
          timeline: updatedTimeline,
          updates: [
            {
              id: `upd-${Date.now()}`,
              title: isRecovered
                ? 'Fund Recovery Released'
                : 'Bank Coordination Update',
              timestamp: ts,
              message: `${c.bankName} recorded ${payload.freezeOption} (${formatINR(payload.frozenAmount)}, ${payload.lienReference}) on ${c.maskedAccount}.`,
              isNew: true,
            },
            ...c.updates,
          ],
        };
      })
    );

    setBankLogs((prev) => [
      {
        id: `log-${Date.now()}`,
        caseId: payload.caseId,
        bankAccount: logAccount || 'Bank Desk',
        timestamp: ts,
        summary: `Recorded ${payload.freezeOption} of ${formatINR(payload.frozenAmount)} (${payload.lienReference}) for ${stationName}.`,
        attachmentName: payload.attachmentName,
        attachmentHash: payload.attachmentHash,
      },
      ...prev,
    ]);
  };

  const handleSubmitNewReport = (payload: {
    victimName: string;
    location: string;
    phone: string;
    fraudType: string;
    bankName: string;
    maskedAccount: string;
    utrReference: string;
    reportedAmount: number;
    description: string;
  }) => {
    const nextNum = 143 + Math.max(0, complaints.length - 4);
    const caseId = `CS-2026-00${nextNum}`;
    const reqId = `REQ-BNK-00${nextNum}`;
    const bankShort = payload.bankName.split(' ')[0];
    const stationPrefix = payload.location.split(',')[0];
    const ts = currentISTTimestamp();

    const newCase: ComplaintRecord = {
      id: caseId,
      victimName: payload.victimName,
      location: payload.location,
      maskedPhone: payload.phone,
      fraudType: payload.fraudType,
      title: payload.description,
      assignedStation: `${stationPrefix} Cyber Crime Police Station`,
      stationShort: `${stationPrefix} Cyber Cell · High`,
      investigatorName: `Duty Officer · ${stationPrefix} Cell`,
      priority: 'High',
      bankName: payload.bankName,
      bankShort,
      maskedAccount: payload.maskedAccount,
      utrReference: `${payload.utrReference} · 11 Dec 2026`,
      inboundChannel: `${payload.utrReference} · UPI`,
      suspectIdentifier: `susp***@upi · ${bankShort} ${payload.maskedAccount}`,
      outboundHop: 'Pending trace analysis',
      reportedAmount: payload.reportedAmount,
      frozenAmount: 0,
      recoveredAmount: 0,
      statusLabel: 'Under Investigation',
      statusPrimaryBadge: true,
      lastUpdated: '11 December 2026',
      bankRequestId: reqId,
      bankRequestTimestamp: `11 Dec 2026 · ${ts.split('·')[1]?.trim() ?? '10:30 IST'}`,
      freezeStatus: 'Pending Ack',
      freezeFormOption: 'Acknowledged — Under Review',
      lienReference: `LIEN-${bankShort.toUpperCase()}-${nextNum}01`,
      acknowledged: false,
      timeline: [
        {
          stepNumber: 1,
          title: '1. Complaint Submitted',
          description: `Digital intake logged with ${formatINR(payload.reportedAmount)} reported loss.`,
          state: 'Completed',
        },
        {
          stepNumber: 2,
          title: '2. Initial Review',
          description: `Automated triage routed complaint to ${stationPrefix} Cyber Cell.`,
          state: 'Completed',
        },
        {
          stepNumber: 3,
          title: '3. Investigator Assigned',
          description: `Assigned to ${stationPrefix} Cyber Crime Police Station for bank freeze dispatch.`,
          state: 'In Progress',
        },
        {
          stepNumber: 4,
          title: '4. Bank Coordination',
          description: `Directive ${reqId} queued for ${payload.bankName} nodal desk (${payload.maskedAccount}).`,
          state: 'Awaiting Response',
        },
        {
          stepNumber: 5,
          title: '5. Fund Recovery',
          description: 'Awaiting bank hold confirmation and legal clearance.',
          state: 'Awaiting Response',
        },
      ],
      evidence: [],
      updates: [
        {
          id: `upd-${Date.now()}`,
          title: 'Complaint Logged & Queued',
          timestamp: ts,
          message: `Registered ${caseId} for ${formatINR(payload.reportedAmount)} and generated bank coordination request ${reqId}.`,
          isNew: true,
        },
      ],
    };

    setComplaints((prev) => [newCase, ...prev]);
    setActiveCaseId(caseId);
    setPortal('victim');
  };

  const handleUpdatePriority = (
    caseId: string,
    priority: 'High' | 'Medium' | 'Standard'
  ) => {
    setComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== caseId) return c;
        const baseStation = c.stationShort.split('·')[0].trim();
        return {
          ...c,
          priority,
          stationShort:
            priority === 'High' ? `${baseStation} · High` : baseStation,
        };
      })
    );
  };

  const handleDispatchBankDirective = (caseId: string, note: string) => {
    const ts = currentISTTimestamp();
    let targetAccount = '';
    setComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== caseId) return c;
        targetAccount = `${c.bankShort} ${c.maskedAccount}`;
        return {
          ...c,
          updates: [
            {
              id: `upd-${Date.now()}`,
              title: 'Police Directive Dispatched',
              timestamp: ts,
              message: note,
              isNew: true,
            },
            ...c.updates,
          ],
        };
      })
    );
    setBankLogs((prev) => [
      {
        id: `log-${Date.now()}`,
        caseId,
        bankAccount: targetAccount || 'Bank Nodal Desk',
        timestamp: ts,
        summary: `Investigator escalation: ${note}`,
      },
      ...prev,
    ]);
  };

  const handleResetDemo = () => {
    setComplaints(INITIAL_COMPLAINTS);
    setBankLogs(INITIAL_BANK_LOGS);
    setActiveCaseId('CS-2026-00142');
  };

  const activeComplaint =
    complaints.find((c) => c.id === activeCaseId) ?? complaints[0];

  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
      <TopTaskBar
        activePortal={portal}
        activeComplaint={activeComplaint}
        onNavigatePortal={(p) => handleNavigatePortal(p)}
        onOpenLogin={() => setShowLoginModal(true)}
        onOpenReportModal={() => setShowReportModal(true)}
      />

      <AnimatePresence mode="wait">
        <motion.div
          key={portal}
          variants={VIEW_TRANSITION}
          initial="initial"
          animate="animate"
          exit="exit"
          className="min-h-screen pb-14 lg:pb-0"
        >
          {portal === 'landing' && (
            <LandingView
              complaints={complaints}
              onNavigatePortal={handleNavigatePortal}
              onOpenLogin={() => setShowLoginModal(true)}
              onOpenReportModal={() => setShowReportModal(true)}
            />
          )}

          {portal !== 'landing' && (
            <Suspense fallback={null}>
              {portal === 'victim' && (
                <VictimPortalView
                  complaints={complaints}
                  activeCaseId={activeCaseId}
                  onSelectCase={setActiveCaseId}
                  onNavigatePortal={(p) => handleNavigatePortal(p)}
                  onOpenAdditionalInfo={(id) => setAdditionalInfoCaseId(id)}
                  onAddEvidence={handleAddEvidence}
                  onMarkUpdatesRead={handleMarkUpdatesRead}
                />
              )}

              {portal === 'investigator' && (
                <InvestigatorPortalView
                  complaints={complaints}
                  onNavigatePortal={handleNavigatePortal}
                  onUpdatePriority={handleUpdatePriority}
                  onDispatchBankDirective={handleDispatchBankDirective}
                />
              )}

              {portal === 'bank' && (
                <BankOfficerPortalView
                  complaints={complaints}
                  bankLogs={bankLogs}
                  onNavigatePortal={(p) => handleNavigatePortal(p)}
                  onOpenRequestHistory={() => setShowRequestHistory(true)}
                  onAcknowledgeRequest={handleAcknowledgeRequest}
                  onSubmitBankResponse={handleSubmitBankResponse}
                />
              )}

              {portal === 'admin' && (
                <AdminPortalView
                  complaints={complaints}
                  bankLogs={bankLogs}
                  onNavigatePortal={handleNavigatePortal}
                  onResetDemo={handleResetDemo}
                />
              )}
            </Suspense>
          )}
        </motion.div>
      </AnimatePresence>

      <MobilePortalBar
        activePortal={portal}
        onNavigatePortal={(p) => handleNavigatePortal(p)}
      />

      <AnimatePresence>
        {showLoginModal && (
          <PortalLoginModal
            key="login-modal"
            currentPortal={portal}
            onSelectPortal={(p) => handleNavigatePortal(p)}
            onClose={() => setShowLoginModal(false)}
          />
        )}

        {showReportModal && (
          <ReportFraudModal
            key="report-modal"
            onSubmitReport={handleSubmitNewReport}
            onClose={() => setShowReportModal(false)}
          />
        )}

        {additionalInfoCaseId && (
          <AdditionalInfoModal
            key="additional-info-modal"
            caseId={additionalInfoCaseId}
            onSubmitInfo={handleSubmitAdditionalInfo}
            onClose={() => setAdditionalInfoCaseId(null)}
          />
        )}

        {showRequestHistory && (
          <RequestHistoryModal
            key="request-history-modal"
            bankLogs={bankLogs}
            onClose={() => setShowRequestHistory(false)}
          />
        )}
      </AnimatePresence>
      </MotionConfig>
    </ThemeProvider>
  );
}
