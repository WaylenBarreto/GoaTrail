import {
  getRedirectResult,
  isSignInWithEmailLink,
  onIdTokenChanged,
  signInWithEmailLink,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { AuthView } from './components/AuthView';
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
import { auth, db, functions } from './firebaseClient';
import {
  BankComplianceEntry,
  CampaignLinkerResponse,
  CaseNotification,
  ComplaintRecord,
  EvidenceItem,
  InstitutionUnit,
  Neo4jGraphData,
  PortalView,
  RagQueryResult,
  RegisteredUserRecord,
  RepeatOffenderAlert,
  UrlAnalysisResult,
} from './types/cybershield';
import { VIEW_TRANSITION } from './utils/motion';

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

const callPortalAction = httpsCallable<Record<string, unknown>, unknown>(
  functions,
  'portalAction'
);
const callGroqAnalyze = httpsCallable<
  { narrative: string; caseId?: string },
  Record<string, unknown>
>(functions, 'analyzeFraudWithGroq');
const callQueryRag = httpsCallable<
  { question: string; caseId?: string },
  RagQueryResult
>(functions, 'queryEvidenceRag');
const callGetNeo4jGraph = httpsCallable<
  { caseId?: string; syncFirst?: boolean },
  Neo4jGraphData
>(functions, 'getNeo4jFraudGraph');
const callLinkFraudCampaigns = httpsCallable<
  { syncFirst?: boolean; withAiBrief?: boolean },
  CampaignLinkerResponse
>(functions, 'linkFraudCampaigns');
const callAnalyzeSuspectUrl = httpsCallable<
  { url: string; caseId?: string },
  UrlAnalysisResult
>(functions, 'analyzeSuspectUrl');
const callRegisterUserProfile = httpsCallable<
  { displayName?: string; email?: string; photoURL?: string; provider?: string },
  Record<string, unknown>
>(functions, 'registerUserProfile');

const PENDING_EMAIL_KEY = 'goatrail_pending_email';

function readAuthRoute(): 'signup' | 'login' | null {
  if (location.pathname === '/signup') return 'signup';
  if (location.pathname === '/login') return 'login';
  return null;
}

export default function App() {
  const [authRoute, setAuthRoute] = useState<'signup' | 'login' | null>(() =>
    readAuthRoute()
  );
  const [portal, setPortal] = useState<PortalView>('landing');
  const [activeCaseId, setActiveCaseId] = useState<string>('');
  const [user, setUser] = useState<User | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [bankLogs, setBankLogs] = useState<BankComplianceEntry[]>([]);
  const [institutions, setInstitutions] = useState<InstitutionUnit[]>([]);
  const [registeredUsers, setRegisteredUsers] = useState<RegisteredUserRecord[]>([]);
  const [alerts, setAlerts] = useState<RepeatOffenderAlert[]>([]);
  const [notifications, setNotifications] = useState<CaseNotification[]>([]);

  const navigateAuth = (mode: 'signup' | 'login' | null) => {
    const nextPath = mode === 'signup' ? '/signup' : mode === 'login' ? '/login' : '/';
    if (location.pathname !== nextPath) {
      history.pushState(null, '', nextPath);
    }
    setAuthRoute(mode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const onPop = () => setAuthRoute(readAuthRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [additionalInfoCaseId, setAdditionalInfoCaseId] = useState<
    string | null
  >(null);
  const [showRequestHistory, setShowRequestHistory] = useState(false);

  // Purge any legacy browser-persisted case records so case data is never stored in localStorage.
  useEffect(() => {
    try {
      localStorage.removeItem('cybershield_goa_cases_v1');
      localStorage.removeItem('cybershield_goa_logs_v1');
    } catch {
      // Ignore storage access errors
    }
  }, []);

  // Complete OAuth redirect sign-in if popup fell back to redirect
  useEffect(() => {
    void getRedirectResult(auth)
      .then((res) => {
        if (res?.user) {
          setAuthRoute(null);
          if (location.pathname === '/signup' || location.pathname === '/login') {
            history.replaceState(null, '', '/');
          }
          setSyncError(null);
        }
      })
      .catch(() => null);
  }, []);

  // Firebase Auth state & email-link callback completion on /
  useEffect(() => {
    let active = true;
    const unsub = onIdTokenChanged(auth, async (current) => {
      if (!active) return;
      setUser(current);
      if (!current) {
        setEmailVerified(false);
        setAuthReady(true);
        setComplaints([]);
        setBankLogs([]);
        setInstitutions([]);
        setRegisteredUsers([]);
        return;
      }
      let tokenVerified = Boolean(current.emailVerified);
      try {
        const res = await current.getIdTokenResult();
        tokenVerified = Boolean(current.emailVerified && res.claims?.email_verified);
      } catch {
        // Fallback to current.emailVerified
      }
      if (!active) return;
      setEmailVerified(tokenVerified);
      setAuthReady(true);
      if (tokenVerified && current.email) {
        void callRegisterUserProfile({
          displayName: current.displayName || undefined,
          email: current.email,
          photoURL: current.photoURL || undefined,
          provider: current.providerData[0]?.providerId || 'password',
        }).catch(() => null);
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    if (!isSignInWithEmailLink(auth, location.href)) return;
    let savedEmail = '';
    try {
      savedEmail = sessionStorage.getItem(PENDING_EMAIL_KEY) || '';
    } catch {
      savedEmail = '';
    }
    if (!savedEmail) {
      setShowLoginModal(true);
      return;
    }
    signInWithEmailLink(auth, savedEmail, location.href)
      .then(() => {
        try {
          sessionStorage.removeItem(PENDING_EMAIL_KEY);
        } catch {
          // ignore
        }
        history.replaceState(null, '', '/');
        setSyncError(null);
      })
      .catch(() => {
        setShowLoginModal(true);
      });
  }, []);

  // Real-time Firestore listeners (live updates across all 4 portals)
  useEffect(() => {
    if (!user || !emailVerified) return;
    setSyncError(null);

    void callPortalAction({ action: 'ensureInstitutions' }).catch(() => {
      // Non-fatal if already initialized
    });

    const unsubComplaints = onSnapshot(
      query(collection(db, 'portalComplaints'), orderBy('createdAtMs', 'desc')),
      (snap) => {
        const docs = snap.docs.map((d) => d.data() as ComplaintRecord);
        setComplaints(docs);
        setActiveCaseId((prev) =>
          docs.some((c) => c.id === prev) ? prev : docs[0]?.id || ''
        );
      },
      (err) => {
        setSyncError(`Firestore sync error: ${err.message}`);
      }
    );

    const unsubLogs = onSnapshot(
      query(collection(db, 'portalBankLogs'), orderBy('createdAtMs', 'desc')),
      (snap) => {
        setBankLogs(snap.docs.map((d) => d.data() as BankComplianceEntry));
      },
      (err) => {
        setSyncError(`Audit log sync error: ${err.message}`);
      }
    );

    const unsubInst = onSnapshot(
      collection(db, 'portalInstitutions'),
      (snap) => {
        setInstitutions(snap.docs.map((d) => d.data() as InstitutionUnit));
      }
    );

    const unsubUsers = onSnapshot(
      query(collection(db, 'users'), orderBy('lastLoginAtMs', 'desc')),
      (snap) => {
        setRegisteredUsers(snap.docs.map((d) => d.data() as RegisteredUserRecord));
      }
    );

    const unsubAlerts = onSnapshot(
      query(collection(db, 'portalAlerts'), orderBy('createdAtMs', 'desc')),
      (snap) => {
        setAlerts(snap.docs.map((d) => d.data() as RepeatOffenderAlert));
      }
    );

    const unsubNotifs = onSnapshot(
      query(collection(db, 'portalNotifications'), orderBy('createdAtMs', 'desc')),
      (snap) => {
        setNotifications(snap.docs.map((d) => d.data() as CaseNotification));
      }
    );

    return () => {
      unsubComplaints();
      unsubLogs();
      unsubInst();
      unsubUsers();
      unsubAlerts();
      unsubNotifs();
    };
  }, [user?.uid, emailVerified]);

  const requireSignedIn = (): boolean => {
    if (emailVerified) return true;
    setShowLoginModal(true);
    return false;
  };

  const openReport = () => {
    if (!requireSignedIn()) return;
    setShowReportModal(true);
  };

  const handleNavigatePortal = (nextPortal: PortalView, caseId?: string) => {
    if (caseId) {
      setActiveCaseId(caseId);
    }
    setPortal(nextPortal);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddEvidence = async (
    caseId: string,
    evidence: EvidenceItem,
    fileBase64?: string
  ) => {
    if (!requireSignedIn()) return;
    await callPortalAction({ action: 'addEvidence', caseId, evidence, fileBase64 });
  };

  const handleQueryRag = async (
    question: string,
    caseId?: string
  ): Promise<RagQueryResult> => {
    if (!requireSignedIn()) {
      throw new Error('Sign in with Firebase Auth first.');
    }
    const res = await callQueryRag({ question, caseId });
    return res.data;
  };

  const handleFetchNeo4jGraph = async (
    caseId?: string,
    syncFirst = false
  ): Promise<Neo4jGraphData> => {
    if (!requireSignedIn()) {
      throw new Error('Sign in with Firebase Auth first.');
    }
    const res = await callGetNeo4jGraph({ caseId, syncFirst });
    return res.data;
  };

  const handleRunCampaignLinker = async (
    withAiBrief = true
  ): Promise<CampaignLinkerResponse> => {
    if (!requireSignedIn()) {
      throw new Error('Sign in with Firebase Auth first.');
    }
    const res = await callLinkFraudCampaigns({ syncFirst: true, withAiBrief });
    return res.data;
  };

  const handleAnalyzeSuspectUrl = async (
    url: string,
    caseId?: string
  ): Promise<UrlAnalysisResult> => {
    if (!requireSignedIn()) {
      throw new Error('Sign in with Firebase Auth first.');
    }
    const res = await callAnalyzeSuspectUrl({ url, caseId });
    return res.data;
  };

  const handleEscalateSla = async (caseId: string) => {
    if (!requireSignedIn()) return;
    await callPortalAction({ action: 'escalateSla', caseId });
  };

  const handleMarkUpdatesRead = async (caseId: string) => {
    if (!user?.emailVerified) return;
    await callPortalAction({ action: 'markUpdatesRead', caseId });
  };

  const handleSubmitAdditionalInfo = async (caseId: string, note: string) => {
    if (!requireSignedIn()) return;
    await callPortalAction({ action: 'addInfo', caseId, note });
  };

  const handleAcknowledgeRequest = async (caseId: string) => {
    if (!requireSignedIn()) return;
    await callPortalAction({ action: 'acknowledgeRequest', caseId });
  };

  const handleSubmitBankResponse = async (payload: {
    caseId: string;
    freezeOption: string;
    frozenAmount: number;
    lienReference: string;
    attachmentName?: string;
    attachmentHash?: string;
  }) => {
    if (!requireSignedIn()) return;
    await callPortalAction({ action: 'submitBankResponse', ...payload });
  };

  const handleSubmitNewReport = async (payload: {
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
  }) => {
    if (!requireSignedIn()) return;
    const created = (
      await callPortalAction({
        action: 'submitReport',
        victimName: payload.victimName,
        location: payload.location,
        maskedPhone: payload.phone,
        fraudType: payload.fraudType,
        title: payload.description,
        bankName: payload.bankName,
        utrReference: payload.utrReference,
        suspectIdentifier:
          payload.suspectIdentifier ||
          payload.description.match(/[\w.-]+@[\w.-]+|\b[6-9]\d{9}\b/)?.[0] ||
          `${payload.bankName.split(' ')[0].toLowerCase()} · ${payload.maskedAccount}`,
        reportedAmount: payload.reportedAmount,
      })
    ).data as ComplaintRecord;
    if (created?.id) {
      setActiveCaseId(created.id);
    }
    setPortal('victim');
  };

  const handleUpdatePriority = async (
    caseId: string,
    priority: 'High' | 'Medium' | 'Standard'
  ) => {
    if (!requireSignedIn()) return;
    await callPortalAction({ action: 'updatePriority', caseId, priority });
  };

  const handleDispatchBankDirective = async (caseId: string, note: string) => {
    if (!requireSignedIn()) return;
    await callPortalAction({ action: 'dispatchDirective', caseId, note });
  };

  const handleToggleInstitution = async (id: string) => {
    if (!requireSignedIn()) return;
    await callPortalAction({ action: 'toggleInstitution', id });
  };

  const handleAnalyzeWithGroq = async (narrative: string, caseId?: string) => {
    if (!requireSignedIn()) {
      throw new Error('Sign in with Firebase Auth first.');
    }
    const res = await callGroqAnalyze({ narrative, caseId });
    return res.data;
  };

  const activeComplaint =
    complaints.find((c) => c.id === activeCaseId) ?? complaints[0];

  if (authRoute) {
    return (
      <ThemeProvider>
        <MotionConfig reducedMotion="user">
          <AuthView
            initialMode={authRoute}
            currentUser={user}
            onSwitchMode={(m) => navigateAuth(m)}
            onSuccessRedirect={() => {
              setEmailVerified(Boolean(auth.currentUser?.emailVerified));
              navigateAuth(null);
            }}
            onSignOut={() => signOut(auth)}
          />
        </MotionConfig>
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        <TopTaskBar
          activePortal={portal}
          activeComplaint={activeComplaint}
          onNavigatePortal={(p) => handleNavigatePortal(p)}
          onOpenLogin={() => setShowLoginModal(true)}
          onOpenReportModal={openReport}
        />

        {authReady && !emailVerified && (
          <div className="bg-dark-surface-container-high border-b border-dark-outline-variant px-4 py-2 text-center text-sm flex flex-wrap items-center justify-center gap-3">
            <span className="text-dark-on-surface-variant">
              Sign in with Google or email to file complaints, seal evidence, and track case progress.
            </span>
            <button
              type="button"
              onClick={() => navigateAuth('signup')}
              className="px-3 py-1 rounded bg-dark-primary text-dark-on-primary font-label text-label-sm cursor-pointer"
            >
              Sign Up
            </button>
            <button
              type="button"
              onClick={() => navigateAuth('login')}
              className="px-3 py-1 rounded border border-dark-outline-variant text-dark-on-surface font-label text-label-sm cursor-pointer"
            >
              Sign In
            </button>
          </div>
        )}

        {emailVerified && syncError && (
          <div
            role="alert"
            className="bg-red-950/80 border-b border-red-500/40 px-4 py-2 text-center text-sm text-red-100"
          >
            {syncError}
          </div>
        )}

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
                onOpenReportModal={openReport}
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
                    onOpenReportModal={openReport}
                    onQueryRag={handleQueryRag}
                    notifications={notifications}
                  />
                )}

                {portal === 'investigator' && (
                  <InvestigatorPortalView
                    complaints={complaints}
                    onNavigatePortal={handleNavigatePortal}
                    onUpdatePriority={handleUpdatePriority}
                    onDispatchBankDirective={handleDispatchBankDirective}
                    onAnalyzeWithGroq={handleAnalyzeWithGroq}
                    onQueryRag={handleQueryRag}
                    onFetchNeo4jGraph={handleFetchNeo4jGraph}
                    onRunCampaignLinker={handleRunCampaignLinker}
                    alerts={alerts}
                    onAnalyzeSuspectUrl={handleAnalyzeSuspectUrl}
                    onEscalateSla={handleEscalateSla}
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
                    onEscalateSla={handleEscalateSla}
                  />
                )}

                {portal === 'admin' && (
                  <AdminPortalView
                    complaints={complaints}
                    bankLogs={bankLogs}
                    institutions={institutions}
                    registeredUsers={registeredUsers}
                    onToggleInstitution={handleToggleInstitution}
                    onNavigatePortal={handleNavigatePortal}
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

        {showLoginModal && (
          <PortalLoginModal
            currentPortal={portal}
            userEmail={user?.emailVerified ? user.email || '' : ''}
            onSignOut={() => signOut(auth)}
            onSelectPortal={(p) => handleNavigatePortal(p)}
            onNavigateAuth={(m) => navigateAuth(m)}
            onClose={() => setShowLoginModal(false)}
          />
        )}

        {showReportModal && (
          <ReportFraudModal
            onSubmitReport={handleSubmitNewReport}
            onExtractWithGroq={(narrative) => handleAnalyzeWithGroq(narrative)}
            onClose={() => setShowReportModal(false)}
          />
        )}

        {additionalInfoCaseId && (
          <AdditionalInfoModal
            caseId={additionalInfoCaseId}
            onSubmitInfo={handleSubmitAdditionalInfo}
            onClose={() => setAdditionalInfoCaseId(null)}
          />
        )}

        {showRequestHistory && (
          <RequestHistoryModal
            bankLogs={bankLogs}
            onClose={() => setShowRequestHistory(false)}
          />
        )}
      </MotionConfig>
    </ThemeProvider>
  );
}
