import { httpsCallable } from "firebase/functions";
import { lazy, Suspense, useEffect, useState, type FormEvent } from "react";
import {
  isSignInWithEmailLink,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  onAuthStateChanged,
  signOut,
  type User,
} from "firebase/auth";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import {
  auth,
  db,
  functions as metricsFunctions,
  useEmulators as local,
  fetchLatestEmulatorLink,
} from "./firebaseClient";

const PENDING_EMAIL_KEY = "goatrail_pending_email";
const SEEDED_ACCOUNTS = [
  { label: "Victim", email: "victim@example.test" },
  { label: "Tourist", email: "tourist@example.test" },
  { label: "Investigator", email: "officer@example.test" },
  { label: "Supervisor", email: "supervisor@example.test" },
  { label: "Bank 1", email: "bank@example.test" },
  { label: "Bank 2", email: "second-bank@example.test" },
];

const CaseWorkspace = lazy(() => import("./CaseWorkspace"));

export default function FirebaseIntake() {
  const [user, setUser] = useState<User | null>(null);
  const [emailInput, setEmailInput] = useState(() => {
    try {
      return sessionStorage.getItem(PENDING_EMAIL_KEY) || "";
    } catch {
      return "";
    }
  });
  const [emulatorLink, setEmulatorLink] = useState("");
  const [message, setMessage] = useState("");
  const [metrics, setMetrics] = useState("");
  const [busy, setBusy] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const [summaryBank, setSummaryBank] = useState("");
  const [summaryRef, setSummaryRef] = useState("");
  const [summaryRail, setSummaryRail] = useState("UPI");
  const [summaryAmount, setSummaryAmount] = useState("");
  const [summaryTime, setSummaryTime] = useState("");
  const [reports, setReports] = useState<
    { id: string; description: string; status: string }[]
  >([]);

  useEffect(
    () =>
      onAuthStateChanged(auth, (current) => {
        setReports([]);
        setUser(current);
      }),
    [],
  );

  const completing = isSignInWithEmailLink(auth, location.href);

  // Auto-complete email-link sign-in when returning in the same browser session.
  useEffect(() => {
    if (!completing) return;
    let savedEmail = "";
    try {
      savedEmail = sessionStorage.getItem(PENDING_EMAIL_KEY) || "";
    } catch {
      savedEmail = "";
    }
    if (!savedEmail) return;
    setBusy(true);
    signInWithEmailLink(auth, savedEmail, location.href)
      .then(() => {
        try {
          sessionStorage.removeItem(PENDING_EMAIL_KEY);
        } catch {
          // ignore
        }
        history.replaceState(null, "", "/intake");
        setEmulatorLink("");
        setMessage("Signed in as " + savedEmail);
      })
      .catch((err) => {
        setMessage(
          err instanceof Error
            ? `Verification failed: ${err.message}`
            : "Verification failed. Enter your email and click Verify and sign in.",
        );
      })
      .finally(() => setBusy(false));
  }, [completing]);

  useEffect(() => {
    if (!user?.emailVerified) return;
    return onSnapshot(
      query(
        collection(db, "victims", user.uid, "reports"),
        orderBy("createdAt", "desc"),
      ),
      (snapshot) =>
        setReports(
          snapshot.docs.map((doc) => ({
            id: doc.id,
            description: doc.get("description"),
            status: doc.get("status"),
          })),
        ),
      () => setMessage("Unable to load your reports."),
    );
  }, [user]);

  async function copyReportingSummary() {
    const summaryText = [
      "Immediate Fraud Report Summary",
      `Bank: ${summaryBank || "(enter bank name)"}`,
      `Transaction Reference / UTR: ${summaryRef || "(enter reference)"}`,
      `Payment Rail: ${summaryRail}`,
      `Amount (INR): ${summaryAmount || "(enter amount)"}`,
      `Time (IST): ${summaryTime || "(enter date & time)"}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopyStatus("Reporting summary copied for 1930 / NCRP / Bank.");
    } catch {
      setCopyStatus(summaryText);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    setMessage("");
    setEmulatorLink("");
    try {
      if (!user || completing) {
        const email = String(fields.get("email") || emailInput).trim();
        if (completing) {
          await signInWithEmailLink(auth, email, location.href);
          try {
            sessionStorage.removeItem(PENDING_EMAIL_KEY);
          } catch {
            // ignore
          }
          history.replaceState(null, "", "/intake");
          setMessage("Signed in as " + email);
        } else {
          try {
            sessionStorage.setItem(PENDING_EMAIL_KEY, email);
          } catch {
            // ignore
          }
          await sendSignInLinkToEmail(auth, email, {
            url: location.origin + "/intake",
            handleCodeInApp: true,
          });
          if (local) {
            const link = await fetchLatestEmulatorLink(email);
            setEmulatorLink(link);
            setMessage(
              link
                ? "Local Auth Emulator generated a sign-in link (emulators do not send real emails). Click the verification link below to continue."
                : "Open the verification link printed in the emulator terminal to continue.",
            );
          } else {
            setMessage("Open the verification link in your email to continue.");
          }
        }
      }
    } catch (err) {
      const code =
        err && typeof err === "object" && "code" in err
          ? String((err as { code?: unknown }).code)
          : "";
      if (local && code === "auth/network-request-failed") {
        setMessage(
          "Could not reach the Firebase Auth emulator on 127.0.0.1:9099. Start the demo with `npm run demo` and retry.",
        );
      } else {
        setMessage(
          err instanceof Error
            ? `Sign-in request failed (${code || err.message}). Check your details and retry.`
            : "Request failed. Check your details and connection, then retry.",
        );
      }
    } finally {
      setBusy(false);
    }
  }

  const login = !user || completing;

  return (
    <main className="max-w-2xl mx-auto p-6 space-y-5">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">GoaTrail complaint intake</h1>
        <a href="/" className="underline text-sm font-medium shrink-0">
          ← Back to Dashboard
        </a>
      </div>

      <section
        aria-label="Immediate reporting channels"
        className="border p-4 rounded space-y-2"
      >
        <h2 className="font-semibold text-lg">
          Report immediately before signing in
        </h2>
        <p>
          Synthetic demo. For an actual financial fraud,{" "}
          <a className="underline font-medium" href="tel:1930">
            call 1930
          </a>
          , open{" "}
          <a
            className="underline font-medium"
            href="https://cybercrime.gov.in"
            target="_blank"
            rel="noreferrer"
          >
            NCRP
          </a>
          , and contact your bank&apos;s official fraud channel right away. A
          GoaTrail tracking receipt never marks an official NCRP report or FIR
          as filed.
        </p>
        <p className="text-sm">
          About to pay a new recipient?{" "}
          <a
            className="underline"
            href="https://cybercrime.gov.in/webform/suspect_search_repository.aspx"
            target="_blank"
            rel="noreferrer"
          >
            Check I4C Suspect Search (advisory only)
          </a>
        </p>

        <details>
          <summary className="cursor-pointer font-medium">
            Prepare copyable summary for 1930, NCRP &amp; Bank
          </summary>
          <div className="grid gap-2 mt-2">
            <label>
              Bank name
              <input
                className="block border p-1.5 w-full"
                value={summaryBank}
                onChange={(e) => setSummaryBank(e.target.value)}
                placeholder="e.g. Goa State Bank"
              />
            </label>
            <label>
              Transaction reference / UTR
              <input
                className="block border p-1.5 w-full"
                value={summaryRef}
                onChange={(e) => setSummaryRef(e.target.value)}
                placeholder="e.g. UTR4029182736"
              />
            </label>
            <label>
              Payment rail
              <select
                className="block border p-1.5 w-full"
                value={summaryRail}
                onChange={(e) => setSummaryRail(e.target.value)}
              >
                {["UPI", "IMPS", "NEFT", "RTGS", "Card", "ATM"].map((rail) => (
                  <option key={rail} value={rail}>
                    {rail}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Amount (INR)
              <input
                className="block border p-1.5 w-full"
                value={summaryAmount}
                onChange={(e) => setSummaryAmount(e.target.value)}
                placeholder="e.g. 25000"
              />
            </label>
            <label>
              Transaction time
              <input
                className="block border p-1.5 w-full"
                value={summaryTime}
                onChange={(e) => setSummaryTime(e.target.value)}
                placeholder="e.g. 2026-12-11 18:30 IST"
              />
            </label>
            <button
              type="button"
              onClick={copyReportingSummary}
              className="border p-2 font-medium"
            >
              Copy summary for 1930 / NCRP / Bank
            </button>
            {copyStatus && (
              <pre className="text-sm whitespace-pre-wrap" role="status">
                {copyStatus}
              </pre>
            )}
          </div>
        </details>
      </section>

      <details>
        <summary>Public demo figures</summary>
        <button
          onClick={async () => {
            try {
              setMetrics(
                JSON.stringify(
                  (await httpsCallable(metricsFunctions, "transparency")({}))
                    .data,
                  null,
                  2,
                ),
              );
            } catch {
              setMetrics("Figures unavailable.");
            }
          }}
        >
          Load daily statistics
        </button>
        <pre className="whitespace-pre-wrap">{metrics}</pre>
      </details>

      {login && (
        <form onSubmit={submit} className="grid gap-4 border p-4 rounded">
          {local && !completing && (
            <div className="space-y-2 text-sm">
              <p className="font-medium">
                Local emulator mode: emails are not sent over SMTP. Quick-fill a
                seeded test account or enter any email to generate an emulator
                sign-in link:
              </p>
              <div className="flex flex-wrap gap-2">
                {SEEDED_ACCOUNTS.map((acct) => (
                  <button
                    key={acct.email}
                    type="button"
                    onClick={() => setEmailInput(acct.email)}
                    className="border px-2 py-1 text-xs"
                  >
                    {acct.label}: {acct.email}
                  </button>
                ))}
              </div>
            </div>
          )}
          <label>
            Email address
            <input
              className="block border p-2 w-full"
              name="email"
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              required
            />
          </label>
          <button disabled={busy} className="border p-2 font-medium">
            {completing ? "Verify and sign in" : "Email me a sign-in link"}
          </button>
          {emulatorLink && (
            <div className="border p-3 rounded space-y-1 text-sm">
              <p className="font-medium">
                Emulator verification link ready:
              </p>
              <a
                href={emulatorLink}
                className="underline break-all font-medium block"
              >
                Click here to verify &amp; sign in as {emailInput}
              </a>
            </div>
          )}
        </form>
      )}
      <p role="status">{message}</p>
      {user && !completing && (
        <>
          <div className="flex items-center justify-between text-sm border p-2 rounded">
            <span>Signed in as {user.email}</span>
            <button
              className="border px-2 py-1"
              onClick={() =>
                signOut(auth)
                  .then(() => {
                    setEmulatorLink("");
                    setMessage("Signed out.");
                  })
                  .catch(() => setMessage("Sign-out failed."))
              }
            >
              Sign out
            </button>
          </div>
          <Suspense fallback={<p>Loading cases…</p>}>
            <CaseWorkspace key={user.uid} />
          </Suspense>
          {reports.length > 0 && <h2>Earlier intake records</h2>}
          {reports.map((report) => (
            <p key={report.id}>
              {report.description} · {report.status} · {report.id}
            </p>
          ))}
        </>
      )}
    </main>
  );
}
